from __future__ import annotations

import json
import math
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .agronomy import CROPS, CROP_NAMES, CROP_TO_ID, compute_pest_pressure, days_since

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
WEIGHTS_PATH = MODELS_DIR / "forest_weights.json"
META_PATH = MODELS_DIR / "metadata.json"

CPU_WATTS = 15.0  # Asumsi daya aktif CPU laptop/edge
ID_GRID_CO2_KG_PER_KWH = 0.72  # Faktor emisi listrik Indonesia (0,72 kg CO2e/kWh = 0,72 mg/mWh)

SOIL_LABELS = ["Baik", "Perlu perhatian", "Kritis"]
PEST_LABELS = ["Rendah", "Sedang", "Tinggi"]

SOIL_FEATURES = ["ph", "ec", "n", "p", "k", "soil_moisture", "soil_temp"]
PEST_FEATURES = ["crop_id", "air_temp", "air_humidity", "leaf_wetness_h", "rain_7d", "soil_moisture"]
YIELD_FEATURES = ["crop_id", "n", "soil_moisture", "ph", "air_temp"]
ANOMALY_FEATURES = ["soil_moisture", "soil_temp", "air_temp", "air_humidity", "ph", "ec", "n", "p", "k"]

_EULER_GAMMA = 0.5772156649015329


def compute_energy_co2(latency_ms: float) -> Tuple[float, float]:
    safe_ms = max(latency_ms, 0.05)
    energy_mwh = (CPU_WATTS * (safe_ms / 1000.0) / 3600.0) * 1000.0
    co2_mg = energy_mwh * ID_GRID_CO2_KG_PER_KWH
    return round(energy_mwh, 5), round(co2_mg, 5)


def _check_sensor_faults(reading: Dict[str, Any], prev: Optional[Dict[str, Any]]) -> List[str]:
    faults: List[str] = []
    moisture = float(reading["soil_moisture"])
    ph = float(reading["ph"])
    soil_temp = float(reading["soil_temp"])

    if moisture >= 98 or moisture <= 2:
        faults.append(f"kelembapan {moisture:.0f}% (ekstrem)")
    if ph < 3.5 or ph > 9.5:
        faults.append(f"pH {ph:.1f} (di luar rentang wajar)")
    if soil_temp < 5 or soil_temp > 45:
        faults.append(f"suhu tanah {soil_temp:.1f} °C (di luar rentang wajar)")

    if prev is not None:
        dm = abs(moisture - float(prev["soil_moisture"]))
        dp = abs(ph - float(prev["ph"]))
        if dm > 30:
            faults.append(f"lonjakan kelembapan {dm:.0f}% dari pembacaan sebelumnya")
        if dp > 1.5:
            faults.append(f"lonjakan pH {dp:.1f} dari pembacaan sebelumnya")

    return faults


# -------- Pure-Python tree traversal (zero numpy/scipy at runtime) --------

def _avg_path_length_scalar(n_samples: float) -> float:
    if n_samples <= 1.0:
        return 0.0
    if n_samples == 2.0:
        return 1.0
    return 2.0 * (math.log(n_samples - 1.0) + _EULER_GAMMA) - 2.0 * (n_samples - 1.0) / n_samples


def _traverse_leaf(tree: Dict[str, Any], x: List[float]) -> int:
    node = 0
    left = tree["left"]
    right = tree["right"]
    feat = tree["feature"]
    thr = tree["threshold"]
    while left[node] != -1:
        f_idx = feat[node]
        if x[f_idx] <= thr[node]:
            node = left[node]
        else:
            node = right[node]
    return node


def _predict_clf_proba(forest: Dict[str, Any], x: List[float]) -> List[float]:
    n_classes = forest["n_classes"]
    trees = forest["trees"]
    accum = [0.0] * n_classes
    for tree in trees:
        leaf = _traverse_leaf(tree, x)
        probs = tree["values"][leaf]
        for i in range(n_classes):
            accum[i] += probs[i]
    inv = 1.0 / len(trees)
    return [v * inv for v in accum]


def _predict_reg(forest: Dict[str, Any], x: List[float]) -> float:
    trees = forest["trees"]
    total = 0.0
    for tree in trees:
        leaf = _traverse_leaf(tree, x)
        total += float(tree["values"][leaf])
    return total / len(trees)


def _predict_isolation_forest(iso: Dict[str, Any], x: List[float]) -> int:
    """Return -1 for anomaly, 1 for normal — matches scikit-learn IsolationForest."""
    trees = iso["trees"]
    max_samples = float(iso["max_samples"])
    offset = float(iso["offset"])
    total_depth = 0.0

    for tree in trees:
        feat_subset = tree.get("features")
        tx = [x[i] for i in feat_subset] if feat_subset is not None else x
        node = 0
        depth = 0
        left = tree["left"]
        right = tree["right"]
        feat = tree["feature"]
        thr = tree["threshold"]
        while left[node] != -1:
            if tx[feat[node]] <= thr[node]:
                node = left[node]
            else:
                node = right[node]
            depth += 1
        n_leaf_samples = float(tree["n_node_samples"][node])
        total_depth += depth + _avg_path_length_scalar(n_leaf_samples)

    avg_h = total_depth / len(trees)
    c_max = _avg_path_length_scalar(max_samples)
    if c_max == 0.0:
        return 1
    score = -(2.0 ** (-avg_h / c_max))
    decision = score - offset
    return -1 if decision < 0.0 else 1


def _export_clf(clf: Any) -> Dict[str, Any]:
    trees = []
    for est in clf.estimators_:
        tr = est.tree_
        raw_vals = tr.value[:, 0, :]
        values = []
        for row in raw_vals:
            s = float(row.sum())
            if s > 0:
                values.append([round(float(v) / s, 4) for v in row])
            else:
                values.append([0.0 for _ in row])
        trees.append({
            "left": [int(v) for v in tr.children_left],
            "right": [int(v) for v in tr.children_right],
            "feature": [int(v) for v in tr.feature],
            "threshold": [round(float(v), 5) for v in tr.threshold],
            "values": values,
        })
    return {"n_classes": int(clf.n_classes_), "trees": trees}


def _export_reg(reg: Any) -> Dict[str, Any]:
    trees = []
    for est in reg.estimators_:
        tr = est.tree_
        values = [round(float(row[0]), 4) for row in tr.value[:, :, 0]]
        trees.append({
            "left": [int(v) for v in tr.children_left],
            "right": [int(v) for v in tr.children_right],
            "feature": [int(v) for v in tr.feature],
            "threshold": [round(float(v), 5) for v in tr.threshold],
            "values": values,
        })
    return {"trees": trees}


def _export_iso(iso: Any) -> Dict[str, Any]:
    trees = []
    for est, feat_idx in zip(iso.estimators_, iso.estimators_features_):
        tr = est.tree_
        trees.append({
            "features": [int(i) for i in feat_idx],
            "left": [int(v) for v in tr.children_left],
            "right": [int(v) for v in tr.children_right],
            "feature": [int(v) for v in tr.feature],
            "threshold": [round(float(v), 5) for v in tr.threshold],
            "n_node_samples": [int(v) for v in tr.n_node_samples],
        })
    return {
        "max_samples": int(iso.max_samples_),
        "offset": float(iso.offset_),
        "trees": trees,
    }


class OrganicMLEngine:
    def __init__(self) -> None:
        self.weights: Optional[Dict[str, Any]] = None
        self.metadata: Dict[str, Any] = {}
        self.loaded: bool = False

    def ensure_loaded(self) -> None:
        if self.loaded and self.weights is not None:
            return
        if WEIGHTS_PATH.exists() and META_PATH.exists():
            self.weights = json.loads(WEIGHTS_PATH.read_text(encoding="utf-8"))
            self.metadata = json.loads(META_PATH.read_text(encoding="utf-8"))
            self.loaded = True
        else:
            self.train_and_save()

    def train_and_save(self) -> None:
        """Train 4 real scikit-learn models locally and export pure-JSON weights for zero-dependency runtime."""
        import numpy as np
        from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
        from sklearn.metrics import accuracy_score, f1_score, mean_absolute_error, r2_score
        from sklearn.model_selection import train_test_split

        MODELS_DIR.mkdir(parents=True, exist_ok=True)
        rng = np.random.default_rng(42)
        n = 800

        ph = np.clip(rng.normal(6.4, 0.6, size=n), 4.5, 8.5)
        n_val = np.clip(rng.lognormal(mean=np.log(70.0), sigma=0.48, size=n), 10.0, 200.0)
        p_val = np.clip(rng.normal(35.0, 15.0, size=n), 5.0, 100.0)
        k_val = np.clip(rng.normal(140.0, 45.0, size=n), 30.0, 300.0)
        ec = np.clip(rng.normal(1.0, 0.5, size=n), 0.05, 3.5)
        moisture = np.clip(rng.normal(60.0, 15.0, size=n), 15.0, 98.0)
        soil_temp = np.clip(rng.normal(21.0, 3.0, size=n), 12.0, 32.0)

        crop_id = rng.integers(0, len(CROP_NAMES), size=n)
        air_temp = np.clip(rng.normal(23.0, 3.5, size=n), 14.0, 34.0)
        air_humidity = np.clip(rng.normal(78.0, 10.0, size=n), 40.0, 99.0)
        leaf_wetness_h = np.clip((air_humidity - 60.0) * 0.35 + rng.normal(0.0, 2.0, size=n), 0.0, 20.0)
        rain_7d = np.clip(rng.gamma(shape=2.2, scale=18.0, size=n), 0.0, 150.0)

        soil_y = np.zeros(n, dtype=int)
        for i in range(n):
            score = 0.0
            if ph[i] < 5.5 or ph[i] > 7.8:
                score += 2.0
            elif ph[i] < 6.0 or ph[i] > 7.0:
                score += 1.0
            if n_val[i] < 30:
                score += 2.0
            elif n_val[i] < 60:
                score += 1.0
            if p_val[i] < 15:
                score += 1.5
            elif p_val[i] < 30:
                score += 0.5
            if k_val[i] < 80:
                score += 1.5
            elif k_val[i] < 120:
                score += 0.5
            if ec[i] < 0.2 or ec[i] > 2.5:
                score += 1.0
            if moisture[i] < 35 or moisture[i] > 85:
                score += 1.5
            elif moisture[i] < 50 or moisture[i] > 75:
                score += 0.5
            score += float(rng.normal(0.0, 0.3))
            if score >= 3.5:
                soil_y[i] = 2
            elif score >= 1.5:
                soil_y[i] = 1
            else:
                soil_y[i] = 0

        pest_y = np.zeros(n, dtype=int)
        for i in range(n):
            crop = CROP_NAMES[int(crop_id[i])]
            fungal, insect, _, _, _ = compute_pest_pressure(
                crop, float(air_temp[i]), float(air_humidity[i]), float(leaf_wetness_h[i]), float(rain_7d[i])
            )
            risk = max(fungal, insect) + float(rng.normal(0.0, 0.3))
            if risk >= 3.0:
                pest_y[i] = 2
            elif risk >= 1.6:
                pest_y[i] = 1
            else:
                pest_y[i] = 0

        yield_y = np.zeros(n, dtype=float)
        for i in range(n):
            base = float(CROPS[CROP_NAMES[int(crop_id[i])]]["yield_kg_m2"])
            pen = 0.0
            if n_val[i] < 60:
                pen += (60.0 - n_val[i]) / 60.0 * 0.28
            if moisture[i] < 50:
                pen += (50.0 - moisture[i]) / 50.0 * 0.28
            elif moisture[i] > 75:
                pen += (moisture[i] - 75.0) / 25.0 * 0.16
            if ph[i] < 6.0:
                pen += (6.0 - ph[i]) * 0.12
            elif ph[i] > 7.0:
                pen += (ph[i] - 7.0) * 0.10
            if air_temp[i] < 16:
                pen += (16.0 - air_temp[i]) * 0.04
            elif air_temp[i] > 26:
                pen += (air_temp[i] - 26.0) * 0.04
            val = base * (1.0 - min(0.65, pen)) + float(rng.normal(0.0, base * 0.06))
            yield_y[i] = max(0.3, val)

        t_all = time.perf_counter()

        # 1. Soil Classifier
        t0 = time.perf_counter()
        X_soil = np.column_stack([ph, ec, n_val, p_val, k_val, moisture, soil_temp])
        Xs_tr, Xs_te, ys_tr, ys_te = train_test_split(X_soil, soil_y, test_size=0.2, random_state=42, stratify=soil_y)
        soil_model = RandomForestClassifier(n_estimators=30, max_depth=6, random_state=42, n_jobs=1)
        soil_model.fit(Xs_tr, ys_tr)
        soil_pred = soil_model.predict(Xs_te)
        soil_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        soil_acc = round(float(accuracy_score(ys_te, soil_pred)), 4)
        soil_f1 = round(float(f1_score(ys_te, soil_pred, average="macro")), 4)

        # 2. Pest Risk Classifier
        t0 = time.perf_counter()
        X_pest = np.column_stack([crop_id, air_temp, air_humidity, leaf_wetness_h, rain_7d, moisture])
        Xp_tr, Xp_te, yp_tr, yp_te = train_test_split(X_pest, pest_y, test_size=0.2, random_state=42, stratify=pest_y)
        pest_model = RandomForestClassifier(n_estimators=30, max_depth=6, random_state=42, n_jobs=1)
        pest_model.fit(Xp_tr, yp_tr)
        pest_pred = pest_model.predict(Xp_te)
        pest_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        pest_acc = round(float(accuracy_score(yp_te, pest_pred)), 4)
        pest_f1 = round(float(f1_score(yp_te, pest_pred, average="macro")), 4)

        # 3. Yield Regressor
        t0 = time.perf_counter()
        X_yield = np.column_stack([crop_id, n_val, moisture, ph, air_temp])
        Xy_tr, Xy_te, yy_tr, yy_te = train_test_split(X_yield, yield_y, test_size=0.2, random_state=42)
        yield_model = RandomForestRegressor(n_estimators=30, max_depth=6, random_state=42, n_jobs=1)
        yield_model.fit(Xy_tr, yy_tr)
        yy_pred = yield_model.predict(Xy_te)
        yield_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        yield_r2 = round(float(r2_score(yy_te, yy_pred)), 4)
        yield_mae = round(float(mean_absolute_error(yy_te, yy_pred)), 3)

        # 4. Sensor Anomaly Detector
        t0 = time.perf_counter()
        X_anom = np.column_stack([moisture, soil_temp, air_temp, air_humidity, ph, ec, n_val, p_val, k_val])
        anomaly_model = IsolationForest(n_estimators=50, contamination=0.05, random_state=42, n_jobs=1)
        anomaly_model.fit(X_anom)
        anom_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        total_train_ms = round((time.perf_counter() - t_all) * 1000.0, 1)

        soil_exp = _export_clf(soil_model)
        pest_exp = _export_clf(pest_model)
        yield_exp = _export_reg(yield_model)
        anom_exp = _export_iso(anomaly_model)

        self.weights = {
            "soil": soil_exp,
            "pest": pest_exp,
            "yield": yield_exp,
            "anomaly": anom_exp,
        }
        WEIGHTS_PATH.write_text(json.dumps(self.weights, separators=(",", ":")), encoding="utf-8")

        sz_soil = round(len(json.dumps(soil_exp, separators=(",", ":")).encode("utf-8")) / 1024.0, 1)
        sz_pest = round(len(json.dumps(pest_exp, separators=(",", ":")).encode("utf-8")) / 1024.0, 1)
        sz_yield = round(len(json.dumps(yield_exp, separators=(",", ":")).encode("utf-8")) / 1024.0, 1)
        sz_anom = round(len(json.dumps(anom_exp, separators=(",", ":")).encode("utf-8")) / 1024.0, 1)
        total_kb = round(os.path.getsize(WEIGHTS_PATH) / 1024.0, 1)

        self.metadata = {
            "dataset_samples": n,
            "seed": 42,
            "train_time_ms": total_train_ms,
            "total_model_size_kb": total_kb,
            "compression": "JSON compact (pure-Python runtime)",
            "runtime_engine": "Pure-Python tree traversal (tanpa numpy/scipy saat inferensi)",
            "cpu_watts": CPU_WATTS,
            "grid_co2_kg_per_kwh": ID_GRID_CO2_KG_PER_KWH,
            "models": [
                {
                    "key": "soil_status",
                    "name": "Status kesehatan tanah",
                    "algorithm": "RandomForestClassifier (30 pohon, depth 6)",
                    "size_kb": sz_soil,
                    "train_time_ms": soil_ms,
                    "metric_label": f"Akurasi {soil_acc * 100:.1f}% · F1 {soil_f1 * 100:.1f}%",
                    "accuracy": soil_acc,
                    "f1_macro": soil_f1,
                },
                {
                    "key": "pest_risk",
                    "name": "Risiko hama & penyakit",
                    "algorithm": "RandomForestClassifier (30 pohon, depth 6)",
                    "size_kb": sz_pest,
                    "train_time_ms": pest_ms,
                    "metric_label": f"Akurasi {pest_acc * 100:.1f}% · F1 {pest_f1 * 100:.1f}%",
                    "accuracy": pest_acc,
                    "f1_macro": pest_f1,
                },
                {
                    "key": "yield",
                    "name": "Perkiraan hasil panen",
                    "algorithm": "RandomForestRegressor (30 pohon, depth 6)",
                    "size_kb": sz_yield,
                    "train_time_ms": yield_ms,
                    "metric_label": f"R² {yield_r2:.3f} · MAE {yield_mae:.2f} kg/m²",
                    "r2_score": yield_r2,
                    "mae": yield_mae,
                },
                {
                    "key": "anomaly",
                    "name": "Anomali / kesalahan sensor",
                    "algorithm": "IsolationForest (50 pohon, contamination 0,05)",
                    "size_kb": sz_anom,
                    "train_time_ms": anom_ms,
                    "metric_label": "Unsupervised + aturan lonjakan probe",
                },
            ],
            "soil_importances": [
                {"feature": f, "importance": round(float(imp) * 100.0, 1)}
                for f, imp in sorted(zip(SOIL_FEATURES, soil_model.feature_importances_), key=lambda x: x[1], reverse=True)
            ],
            "pest_importances": [
                {"feature": f, "importance": round(float(imp) * 100.0, 1)}
                for f, imp in sorted(zip(PEST_FEATURES, pest_model.feature_importances_), key=lambda x: x[1], reverse=True)
            ],
        }
        META_PATH.write_text(json.dumps(self.metadata, indent=2), encoding="utf-8")
        self.loaded = True

    def analyze(
        self,
        block: Dict[str, Any],
        reading: Dict[str, Any],
        prev_reading: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if not self.loaded or self.weights is None:
            self.ensure_loaded()
        assert self.weights is not None

        t0 = time.perf_counter()

        crop = str(block["crop"])
        cid = float(CROP_TO_ID.get(crop, 0))
        area = float(block["area_m2"])
        cycle_days = int(CROPS.get(crop, CROPS["Selada"])["cycle_days"])
        age = days_since(block.get("planted_on"))

        moisture = float(reading["soil_moisture"])
        soil_temp = float(reading["soil_temp"])
        air_temp = float(reading["air_temp"])
        air_humidity = float(reading["air_humidity"])
        ph = float(reading["ph"])
        ec = float(reading["ec"])
        n_val = float(reading["n"])
        p_val = float(reading["p"])
        k_val = float(reading["k"])
        leaf_wet = float(reading["leaf_wetness_h"])
        rain_7d = float(reading["rain_7d"])

        # 1. Soil status
        s_probs = _predict_clf_proba(
            self.weights["soil"], [ph, ec, n_val, p_val, k_val, moisture, soil_temp]
        )
        s_idx = max(range(len(s_probs)), key=lambda i: s_probs[i])
        soil_status = SOIL_LABELS[s_idx]
        soil_conf = round(s_probs[s_idx] * 100.0, 1)

        # 2. Pest risk
        p_probs = _predict_clf_proba(
            self.weights["pest"], [cid, air_temp, air_humidity, leaf_wet, rain_7d, moisture]
        )
        p_idx = max(range(len(p_probs)), key=lambda i: p_probs[i])
        pest_risk = PEST_LABELS[p_idx]
        pest_conf = round(p_probs[p_idx] * 100.0, 1)
        _, _, _, threat_name, rec_kind = compute_pest_pressure(crop, air_temp, air_humidity, leaf_wet, rain_7d)

        # 3. Yield estimate
        kg_m2 = max(0.2, _predict_reg(self.weights["yield"], [cid, n_val, moisture, ph, air_temp]))
        pred_yield_kg = round(kg_m2 * area, 1)
        harvest_in_days = max(0, cycle_days - age)

        # 4. Sensor fault rules + IsolationForest
        faults = _check_sensor_faults(reading, prev_reading)
        iso_pred = _predict_isolation_forest(
            self.weights["anomaly"],
            [moisture, soil_temp, air_temp, air_humidity, ph, ec, n_val, p_val, k_val],
        )

        if faults:
            is_anomaly = True
            anomaly_kind = "sensor"
            anomaly_note = f"Angka sensor terlihat tidak wajar ({', '.join(faults)}). Cek alat di bedeng."
        elif iso_pred == -1:
            is_anomaly = True
            anomaly_kind = "kondisi"
            anomaly_note = "Pola data terlihat tidak biasa, sebaiknya dicek langsung di bedeng."
        else:
            is_anomaly = False
            anomaly_kind = ""
            anomaly_note = ""

        latency_ms = round((time.perf_counter() - t0) * 1000.0, 3)
        energy_mwh, co2_mg = compute_energy_co2(latency_ms)

        return {
            "soil_status": soil_status,
            "soil_conf": soil_conf,
            "soil_probs": {SOIL_LABELS[i]: round(s_probs[i] * 100.0, 1) for i in range(len(SOIL_LABELS))},
            "pest_risk": pest_risk,
            "pest_conf": pest_conf,
            "pest_probs": {PEST_LABELS[i]: round(p_probs[i] * 100.0, 1) for i in range(len(PEST_LABELS))},
            "pest_kind": rec_kind,
            "pest_threat": threat_name,
            "predicted_yield_kg": pred_yield_kg,
            "harvest_in_days": harvest_in_days,
            "is_anomaly": is_anomaly,
            "anomaly_kind": anomaly_kind,
            "anomaly_note": anomaly_note,
            "latency_ms": latency_ms,
            "energy_mwh": energy_mwh,
            "co2_mg": co2_mg,
        }


ml_engine = OrganicMLEngine()

if __name__ == "__main__":
    ml_engine.train_and_save()
    print(f"Exported {WEIGHTS_PATH} ({ml_engine.metadata['total_model_size_kb']} KB)")
