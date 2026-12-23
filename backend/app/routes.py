from __future__ import annotations

import csv
import gzip
import io
import json
import random
import sqlite3
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse

from .agronomy import (
    FARM,
    build_tasks,
    check_compliance,
    compost_stage,
    compost_tasks,
    days_since,
    fertilizer_recs,
    irrigation_rec,
    months_since,
    pest_recs,
    sustainability,
)
from .auth import authenticate_user, create_token, require_user
from .database import fetch_blocks, fetch_piles, get_conn, log_inference, utc_now_iso
from .ml import CPU_WATTS, ID_GRID_CO2_KG_PER_KWH, compute_energy_co2, ml_engine
from .schemas import (
    AiPredictRequest,
    BlockCreate,
    BlockUpdate,
    CompostReadingCreate,
    LogCreate,
    LogUpdate,
    LoginRequest,
    PileCreate,
    PileUpdate,
    ReadingCreate,
)

router = APIRouter(prefix="/api")

_cache: Dict[str, Any] = {
    "db_version": 1,
    "overview_version": -1,
    "overview_payload": None,
}


def _bump_version() -> None:
    _cache["db_version"] += 1


def _enrich_pile(pile: Dict[str, Any]) -> Dict[str, Any]:
    p = dict(pile)
    age = days_since(p["started_on"])
    stage = compost_stage(age, float(p["core_temp"]), float(p["cn_ratio"]))
    p["age_days"] = age
    p["days_since_turn"] = days_since(p["last_turned_on"])
    p["stage"] = stage
    p["tasks"] = compost_tasks(p, stage)
    return p


def _enrich_block(block: Dict[str, Any], ready_compost_code: Optional[str]) -> Dict[str, Any]:
    b = dict(block)
    b["age_days"] = days_since(b.get("planted_on"))
    b["conversion_month"] = (
        months_since(b.get("conversion_started_on"))
        if b.get("organic_status") == "Masa konversi" and b.get("conversion_started_on")
        else None
    )
    irr = irrigation_rec(b)
    b["recommendations"] = {
        "fertilizer": fertilizer_recs(b, ready_compost_code),
        "irrigation": [irr] if irr else [],
        "pest": pest_recs(
            str(b.get("pest_kind") or "fungal"),
            str(b.get("pest_risk") or "Rendah"),
            str(b.get("pest_threat") or ""),
        ),
    }
    return b


def _compute_overview() -> Dict[str, Any]:
    piles = [_enrich_pile(p) for p in fetch_piles()]
    ready_piles = [p for p in piles if p["stage"] == "Siap pakai"]
    ready_code = ready_piles[0]["code"] if ready_piles else None
    ready_volume = round(sum(float(p["volume_m3"]) for p in ready_piles), 2)

    blocks = [_enrich_block(b, ready_code) for b in fetch_blocks()]
    tasks = build_tasks(blocks, piles)

    need_action_codes = {t["block_code"] for t in tasks if t["block_code"] and t["priority"] in ("Tinggi", "Sedang")}
    pest_rank = {"Tinggi": 3, "Sedang": 2, "Rendah": 1}
    highest_pest = max(
        blocks,
        key=lambda b: (pest_rank.get(b["pest_risk"], 0), float(b["pest_conf"])),
        default=None,
    )
    harvest_14d_kg = round(sum(float(b["predicted_yield_kg"]) for b in blocks if int(b["harvest_in_days"]) <= 14), 1)
    last_reading = max((b["reading_at"] for b in blocks), default="")

    return {
        "farm": FARM,
        "summary": {
            "total_blocks": len(blocks),
            "need_action_count": len(need_action_codes),
            "highest_pest_block": f"{highest_pest['code']} {highest_pest['crop']}" if highest_pest else "-",
            "highest_pest_risk": highest_pest["pest_risk"] if highest_pest else "Rendah",
            "ready_compost_code": ready_code or "-",
            "ready_compost_volume_m3": ready_volume,
            "harvest_14d_kg": harvest_14d_kg,
            "last_reading_at": last_reading,
        },
        "blocks": blocks,
        "piles": piles,
        "tasks": tasks,
    }


def _apply_reading_and_analyze(
    conn: sqlite3.Connection,
    block_id: int,
    reading: Dict[str, Any],
    recorded_at: str,
) -> Dict[str, Any]:
    block_row = dict(conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone())
    prev_row = conn.execute(
        "SELECT * FROM sensor_readings WHERE block_id = ? ORDER BY recorded_at DESC, id DESC LIMIT 1",
        (block_id,),
    ).fetchone()
    prev_dict = dict(prev_row) if prev_row else None

    conn.execute(
        """
        INSERT INTO sensor_readings (
            block_id, recorded_at, soil_moisture, soil_temp, air_temp, air_humidity,
            ph, ec, n, p, k, leaf_wetness_h, rain_7d
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            block_id, recorded_at, reading["soil_moisture"], reading["soil_temp"],
            reading["air_temp"], reading["air_humidity"], reading["ph"], reading["ec"],
            reading["n"], reading["p"], reading["k"], reading["leaf_wetness_h"], reading["rain_7d"],
        ),
    )

    ai = ml_engine.analyze(block_row, reading, prev_dict)
    now_iso = utc_now_iso()
    conn.execute(
        """
        UPDATE blocks SET
            soil_moisture = ?, soil_temp = ?, air_temp = ?, air_humidity = ?,
            ph = ?, ec = ?, n = ?, p = ?, k = ?, leaf_wetness_h = ?, rain_7d = ?,
            reading_at = ?, soil_status = ?, soil_conf = ?, pest_risk = ?, pest_conf = ?,
            pest_kind = ?, pest_threat = ?, predicted_yield_kg = ?, harvest_in_days = ?,
            is_anomaly = ?, anomaly_kind = ?, anomaly_note = ?, analyzed_at = ?
        WHERE id = ?
        """,
        (
            reading["soil_moisture"], reading["soil_temp"], reading["air_temp"], reading["air_humidity"],
            reading["ph"], reading["ec"], reading["n"], reading["p"], reading["k"],
            reading["leaf_wetness_h"], reading["rain_7d"], recorded_at,
            ai["soil_status"], ai["soil_conf"], ai["pest_risk"], ai["pest_conf"],
            ai["pest_kind"], ai["pest_threat"], ai["predicted_yield_kg"], ai["harvest_in_days"],
            int(ai["is_anomaly"]), ai["anomaly_kind"], ai["anomaly_note"], now_iso, block_id,
        ),
    )
    return ai


def _fetch_logs_filtered(month: Optional[str] = None, block_id: Optional[int] = None, activity_type: Optional[str] = None) -> List[Dict[str, Any]]:
    conn = get_conn()
    try:
        clauses: List[str] = []
        params: List[Any] = []
        if month:
            clauses.append("l.date LIKE ?")
            params.append(f"{month}%")
        if block_id is not None:
            clauses.append("l.block_id = ?")
            params.append(block_id)
        if activity_type and activity_type != "Semua":
            clauses.append("l.activity_type = ?")
            params.append(activity_type)

        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = conn.execute(
            f"""
            SELECT l.*, b.code AS block_code, b.crop AS block_crop
            FROM activity_logs l
            LEFT JOIN blocks b ON l.block_id = b.id
            {where}
            ORDER BY l.date DESC, l.id DESC
            """,
            params,
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def _build_efficiency_data() -> Dict[str, Any]:
    conn = get_conn()
    try:
        rows = conn.execute("SELECT latency_ms, energy_mwh, co2_mg, cache_hit FROM inference_logs").fetchall()
    finally:
        conn.close()

    total_calls = len(rows)
    cache_hits = sum(1 for r in rows if int(r["cache_hit"]) == 1)
    inferences = [r for r in rows if int(r["cache_hit"]) == 0]
    avg_latency = round(sum(float(r["latency_ms"]) for r in inferences) / max(len(inferences), 1), 2)
    avg_energy, avg_co2 = compute_energy_co2(avg_latency)
    total_energy = round(sum(float(r["energy_mwh"]) for r in rows), 4)
    total_co2 = round(sum(float(r["co2_mg"]) for r in rows), 4)
    cache_hit_rate = round((cache_hits / max(total_calls, 1)) * 100.0, 1)

    overview = _cache["overview_payload"] if _cache["overview_version"] == _cache["db_version"] and _cache["overview_payload"] else _compute_overview()
    raw_bytes = json.dumps(overview, ensure_ascii=False).encode("utf-8")
    raw_size = len(raw_bytes)
    gzip_size = len(gzip.compress(raw_bytes, compresslevel=6))
    saving_pct = round((1.0 - gzip_size / max(raw_size, 1)) * 100.0, 1)

    baseline_latency_ms = 120.0
    baseline_watts = 250.0
    baseline_energy_mwh = round((baseline_watts * (baseline_latency_ms / 1000.0) / 3600.0) * 1000.0, 4)
    baseline_co2_mg = round(baseline_energy_mwh * ID_GRID_CO2_KG_PER_KWH, 4)

    return {
        "models": ml_engine.metadata.get("models", []),
        "total_model_size_kb": ml_engine.metadata.get("total_model_size_kb", 0.0),
        "total_train_time_ms": ml_engine.metadata.get("train_time_ms", 0.0),
        "dataset_samples": ml_engine.metadata.get("dataset_samples", 800),
        "compression": ml_engine.metadata.get("compression", "JSON compact"),
        "inference": {
            "total_inferences": len(inferences),
            "avg_latency_ms": avg_latency,
            "avg_energy_mwh": avg_energy,
            "avg_co2_mg": avg_co2,
            "total_energy_mwh": total_energy,
            "total_co2_mg": total_co2,
            "cpu_watts": CPU_WATTS,
            "grid_co2_kg_per_kwh": ID_GRID_CO2_KG_PER_KWH,
            "assumption_note": f"Daya aktif CPU {CPU_WATTS:.0f} W dan faktor emisi listrik Indonesia {ID_GRID_CO2_KG_PER_KWH:.2f} kg CO₂e/kWh (asumsi).",
        },
        "transfer": {
            "endpoint": "/api/overview",
            "raw_bytes": raw_size,
            "gzip_bytes": gzip_size,
            "reduction_pct": saving_pct,
        },
        "cache": {
            "total_requests": total_calls,
            "cache_hits": cache_hits,
            "hit_rate_pct": cache_hit_rate,
        },
        "comparison_illustrative": [
            {
                "label": "OrganiQ Vita (4 model pure-Python CPU)",
                "device": "CPU 15 W",
                "latency_ms": avg_latency,
                "model_size": f"{ml_engine.metadata.get('total_model_size_kb', 0.0):.1f} KB",
                "energy_mwh": avg_energy,
                "co2_mg": avg_co2,
                "note": "Terukur di sesi ini",
            },
            {
                "label": "Baseline cloud vision / LLM (ilustratif)",
                "device": "GPU 250 W",
                "latency_ms": baseline_latency_ms,
                "model_size": "±450 MB",
                "energy_mwh": baseline_energy_mwh,
                "co2_mg": baseline_co2_mg,
                "note": "Asumsi ilustratif: GPU 250 W, 120 ms/panggilan",
            },
        ],
        "design_decisions": [
            "Bobot 4 model scikit-learn diekspor ke JSON ringkas dan dijalankan dengan pure-Python (tanpa numpy/scipy saat produksi).",
            "Inferensi berbasis event: model hanya dijalankan saat ada data masuk, bukan polling berkala.",
            "Hasil prediksi disimpan di tabel blocks dan dipakai ulang oleh seluruh endpoint baca.",
            "Cache in-memory untuk /api/overview yang diinvalidasi hanya ketika data berubah.",
            "Kompresi HTTP GZip untuk respons JSON ≥500 byte.",
            "Basis data SQLite embedded tanpa proses daemon terpisah.",
            "Font di-host lokal (@fontsource) dan bundle frontend dipecah per halaman (code splitting).",
        ],
    }


# ---------------- Public & Auth Endpoints ----------------

@router.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "OrganiQ Vita — Smart Organic Farming API",
        "model_loaded": ml_engine.loaded,
        "total_model_size_kb": ml_engine.metadata.get("total_model_size_kb", 0.0),
        "runtime_engine": ml_engine.metadata.get("runtime_engine", "pure-python"),
        "db_version": _cache["db_version"],
    }


@router.post("/auth/login")
def login(body: LoginRequest) -> Dict[str, Any]:
    user = authenticate_user(body.email, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Email atau kata sandi salah.")
    return {"token": create_token(user), "user": user}


@router.get("/auth/me")
def get_me(user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    return {"user": user}


@router.post("/auth/logout")
def logout() -> Dict[str, bool]:
    return {"ok": True}


# ---------------- Protected Endpoints ----------------

@router.get("/overview")
def get_overview(_user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    if _cache["overview_version"] == _cache["db_version"] and _cache["overview_payload"] is not None:
        e, c = compute_energy_co2(0.1)
        log_inference("overview_cache", 0.1, e, c, cache_hit=True)
        out = dict(_cache["overview_payload"])
        out["cache_status"] = "HIT"
        return out

    payload = _compute_overview()
    _cache["overview_version"] = _cache["db_version"]
    _cache["overview_payload"] = payload
    out = dict(payload)
    out["cache_status"] = "MISS"
    return out


# ---------------- Blocks & Readings ----------------

@router.get("/blocks")
def list_blocks(_user: Dict[str, str] = Depends(require_user)) -> List[Dict[str, Any]]:
    piles = [_enrich_pile(p) for p in fetch_piles()]
    ready_code = next((p["code"] for p in piles if p["stage"] == "Siap pakai"), None)
    return [_enrich_block(b, ready_code) for b in fetch_blocks()]


@router.post("/blocks", status_code=201)
def create_block(body: BlockCreate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    data = body.model_dump()
    now_iso = utc_now_iso()
    conn = get_conn()
    try:
        dup = conn.execute("SELECT id FROM blocks WHERE code = ?", (data["code"],)).fetchone()
        if dup:
            raise HTTPException(status_code=400, detail=f"Kode blok '{data['code']}' sudah ada.")
        cur = conn.execute(
            """
            INSERT INTO blocks (
                code, crop, area_m2, planted_on, organic_status, conversion_started_on,
                map_x, map_y, map_w, map_h, reading_at, analyzed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                data["code"], data["crop"], data["area_m2"], data["planted_on"],
                data["organic_status"], data["conversion_started_on"],
                data["map_x"], data["map_y"], data["map_w"], data["map_h"],
                now_iso, now_iso,
            ),
        )
        block_id = int(cur.lastrowid)
        default_reading = {
            "soil_moisture": 60.0, "soil_temp": 21.0, "air_temp": 23.0, "air_humidity": 78.0,
            "ph": 6.4, "ec": 1.0, "n": 65.0, "p": 32.0, "k": 140.0, "leaf_wetness_h": 5.0, "rain_7d": 35.0,
        }
        ai = _apply_reading_and_analyze(conn, block_id, default_reading, now_iso)
        conn.commit()
        row = dict(conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone())
        row["is_anomaly"] = bool(row["is_anomaly"])
    finally:
        conn.close()

    log_inference("create_block", ai["latency_ms"], ai["energy_mwh"], ai["co2_mg"], False)
    _bump_version()
    return _enrich_block(row, None)


@router.put("/blocks/{block_id}")
def update_block(block_id: int, body: BlockUpdate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        existing = conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Blok tidak ditemukan.")
        merged = dict(existing)
        updates = body.model_dump(exclude_unset=True)
        merged.update(updates)
        if "code" in updates and updates["code"] != existing["code"]:
            dup = conn.execute("SELECT id FROM blocks WHERE code = ? AND id != ?", (updates["code"], block_id)).fetchone()
            if dup:
                raise HTTPException(status_code=400, detail=f"Kode blok '{updates['code']}' sudah digunakan.")

        conn.execute(
            """
            UPDATE blocks SET
                code = ?, crop = ?, area_m2 = ?, planted_on = ?, organic_status = ?,
                conversion_started_on = ?, map_x = ?, map_y = ?, map_w = ?, map_h = ?
            WHERE id = ?
            """,
            (
                merged["code"], merged["crop"], merged["area_m2"], merged["planted_on"],
                merged["organic_status"], merged["conversion_started_on"],
                merged["map_x"], merged["map_y"], merged["map_w"], merged["map_h"], block_id,
            ),
        )
        ai = ml_engine.analyze(merged, merged, None)
        conn.execute(
            """
            UPDATE blocks SET
                soil_status = ?, soil_conf = ?, pest_risk = ?, pest_conf = ?,
                pest_kind = ?, pest_threat = ?, predicted_yield_kg = ?, harvest_in_days = ?,
                is_anomaly = ?, anomaly_kind = ?, anomaly_note = ?, analyzed_at = ?
            WHERE id = ?
            """,
            (
                ai["soil_status"], ai["soil_conf"], ai["pest_risk"], ai["pest_conf"],
                ai["pest_kind"], ai["pest_threat"], ai["predicted_yield_kg"], ai["harvest_in_days"],
                int(ai["is_anomaly"]), ai["anomaly_kind"], ai["anomaly_note"], utc_now_iso(), block_id,
            ),
        )
        conn.commit()
        row = dict(conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone())
        row["is_anomaly"] = bool(row["is_anomaly"])
    finally:
        conn.close()

    log_inference("update_block", ai["latency_ms"], ai["energy_mwh"], ai["co2_mg"], False)
    _bump_version()
    return _enrich_block(row, None)


@router.delete("/blocks/{block_id}")
def delete_block(block_id: int, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        row = conn.execute("SELECT id, code FROM blocks WHERE id = ?", (block_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Blok tidak ditemukan.")
        conn.execute("DELETE FROM blocks WHERE id = ?", (block_id,))
        conn.commit()
    finally:
        conn.close()
    _bump_version()
    return {"deleted": True, "id": block_id, "code": row["code"]}


@router.get("/blocks/{block_id}/readings")
def get_block_readings(block_id: int, days: int = Query(14, ge=1, le=90), _user: Dict[str, str] = Depends(require_user)) -> List[Dict[str, Any]]:
    conn = get_conn()
    try:
        if not conn.execute("SELECT id FROM blocks WHERE id = ?", (block_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Blok tidak ditemukan.")
        rows = conn.execute(
            "SELECT * FROM sensor_readings WHERE block_id = ? ORDER BY recorded_at DESC, id DESC LIMIT ?",
            (block_id, days),
        ).fetchall()
        out = [dict(r) for r in rows]
        out.reverse()
        return out
    finally:
        conn.close()


@router.post("/blocks/{block_id}/readings", status_code=201)
def add_block_reading(block_id: int, body: ReadingCreate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    reading = body.model_dump()
    recorded_at = reading.pop("recorded_at") or datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_conn()
    try:
        if not conn.execute("SELECT id FROM blocks WHERE id = ?", (block_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Blok tidak ditemukan.")
        ai = _apply_reading_and_analyze(conn, block_id, reading, recorded_at)
        conn.commit()
        row = dict(conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone())
        row["is_anomaly"] = bool(row["is_anomaly"])
    finally:
        conn.close()

    log_inference("add_reading", ai["latency_ms"], ai["energy_mwh"], ai["co2_mg"], False)
    _bump_version()
    piles = [_enrich_pile(p) for p in fetch_piles()]
    ready_code = next((p["code"] for p in piles if p["stage"] == "Siap pakai"), None)
    return _enrich_block(row, ready_code)


@router.post("/sensors/simulate")
def simulate_sensors(_user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    rng = random.Random()
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    total_ms = 0.0
    total_e = 0.0
    total_c = 0.0
    count = 0

    conn = get_conn()
    try:
        blocks = [dict(r) for r in conn.execute("SELECT * FROM blocks ORDER BY code ASC").fetchall()]
        for b in blocks:
            if b["code"] == "A3" and float(b["soil_moisture"]) >= 90:
                new_moist = round(rng.uniform(57.0, 63.0), 1)
            else:
                new_moist = round(max(20.0, min(88.0, float(b["soil_moisture"]) + rng.uniform(-3.0, 3.0))), 1)

            reading = {
                "soil_moisture": new_moist,
                "soil_temp": round(max(15.0, min(28.0, float(b["soil_temp"]) + rng.uniform(-0.6, 0.6))), 1),
                "air_temp": round(max(16.0, min(32.0, float(b["air_temp"]) + rng.uniform(-0.8, 0.8))), 1),
                "air_humidity": round(max(48.0, min(96.0, float(b["air_humidity"]) + rng.uniform(-3.0, 3.0))), 1),
                "ph": round(max(4.8, min(8.0, float(b["ph"]) + rng.uniform(-0.08, 0.08))), 2),
                "ec": round(max(0.15, min(2.8, float(b["ec"]) + rng.uniform(-0.06, 0.06))), 2),
                "n": round(max(12.0, min(140.0, float(b["n"]) + rng.uniform(-2.0, 2.0))), 1),
                "p": round(max(6.0, min(80.0, float(b["p"]) + rng.uniform(-1.0, 1.0))), 1),
                "k": round(max(40.0, min(240.0, float(b["k"]) + rng.uniform(-3.0, 3.0))), 1),
                "leaf_wetness_h": round(max(0.0, min(18.0, float(b["leaf_wetness_h"]) + rng.uniform(-1.0, 1.0))), 1),
                "rain_7d": round(max(0.0, min(140.0, float(b["rain_7d"]) + rng.uniform(-5.0, 5.0))), 1),
            }
            ai = _apply_reading_and_analyze(conn, int(b["id"]), reading, now_str)
            total_ms += ai["latency_ms"]
            total_e += ai["energy_mwh"]
            total_c += ai["co2_mg"]
            count += 1
        conn.commit()
    finally:
        conn.close()

    log_inference("sensor_simulate_batch", round(total_ms, 3), round(total_e, 5), round(total_c, 5), False)
    _bump_version()
    return {
        "updated_blocks": count,
        "recorded_at": now_str,
        "batch_latency_ms": round(total_ms, 2),
        "batch_energy_mwh": round(total_e, 4),
        "batch_co2_mg": round(total_c, 4),
    }


@router.get("/readings/csv-template")
def readings_csv_template(_user: Dict[str, str] = Depends(require_user)) -> StreamingResponse:
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow([
        "block_code", "recorded_at", "soil_moisture", "soil_temp", "air_temp",
        "air_humidity", "ph", "ec", "n", "p", "k", "leaf_wetness_h", "rain_7d",
    ])
    today = date.today().isoformat()
    w.writerow(["A1", f"{today} 08:00:00", 63, 20.4, 22.5, 79, 6.5, 1.1, 76, 37, 158, 6, 40])
    w.writerow(["B2", f"{today} 08:00:00", 58, 22.0, 26.2, 68, 6.2, 1.4, 58, 29, 122, 4, 18])
    out.seek(0)
    return StreamingResponse(
        iter([out.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=template_pembacaan_sensor.csv"},
    )


@router.post("/readings/import-csv")
async def import_readings_csv(file: UploadFile = File(...), _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="File harus berformat .csv")
    raw = await file.read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("latin-1")

    reader = csv.DictReader(io.StringIO(text))
    processed = 0
    errors: List[str] = []
    total_ms = 0.0
    total_e = 0.0
    total_c = 0.0

    conn = get_conn()
    try:
        code_map = {r["code"]: int(r["id"]) for r in conn.execute("SELECT id, code FROM blocks").fetchall()}
        for idx, row in enumerate(reader, start=2):
            try:
                code = (row.get("block_code") or "").strip()
                if code not in code_map:
                    raise ValueError(f"Blok '{code}' tidak ditemukan")
                recorded_at = (row.get("recorded_at") or datetime.now().strftime("%Y-%m-%d %H:%M:%S")).strip()
                reading = {
                    "soil_moisture": float(row["soil_moisture"]),
                    "soil_temp": float(row["soil_temp"]),
                    "air_temp": float(row["air_temp"]),
                    "air_humidity": float(row["air_humidity"]),
                    "ph": float(row["ph"]),
                    "ec": float(row["ec"]),
                    "n": float(row["n"]),
                    "p": float(row["p"]),
                    "k": float(row["k"]),
                    "leaf_wetness_h": float(row.get("leaf_wetness_h") or 4.0),
                    "rain_7d": float(row.get("rain_7d") or 20.0),
                }
                ai = _apply_reading_and_analyze(conn, code_map[code], reading, recorded_at)
                total_ms += ai["latency_ms"]
                total_e += ai["energy_mwh"]
                total_c += ai["co2_mg"]
                processed += 1
            except Exception as exc:
                errors.append(f"Baris {idx}: {exc}")
        conn.commit()
    finally:
        conn.close()

    if processed > 0:
        log_inference("csv_import_readings", round(total_ms, 3), round(total_e, 5), round(total_c, 5), False)
        _bump_version()

    return {"processed": processed, "errors": errors}


# ---------------- Compost ----------------

@router.get("/compost")
def list_compost(_user: Dict[str, str] = Depends(require_user)) -> List[Dict[str, Any]]:
    return [_enrich_pile(p) for p in fetch_piles()]


@router.post("/compost", status_code=201)
def create_compost(body: PileCreate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    d = body.model_dump()
    conn = get_conn()
    try:
        if conn.execute("SELECT id FROM compost_piles WHERE code = ?", (d["code"],)).fetchone():
            raise HTTPException(status_code=400, detail=f"Kode tumpukan '{d['code']}' sudah ada.")
        cur = conn.execute(
            """
            INSERT INTO compost_piles (code, materials, started_on, volume_m3, last_turned_on, core_temp, moisture, cn_ratio)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (d["code"], d["materials"], d["started_on"], d["volume_m3"], d["started_on"], d["core_temp"], d["moisture"], d["cn_ratio"]),
        )
        pile_id = int(cur.lastrowid)
        conn.execute(
            "INSERT INTO compost_readings (pile_id, recorded_on, core_temp, moisture, turned) VALUES (?, ?, ?, ?, 0)",
            (pile_id, d["started_on"], d["core_temp"], d["moisture"]),
        )
        conn.commit()
        row = dict(conn.execute("SELECT * FROM compost_piles WHERE id = ?", (pile_id,)).fetchone())
    finally:
        conn.close()
    _bump_version()
    return _enrich_pile(row)


@router.put("/compost/{pile_id}")
def update_compost(pile_id: int, body: PileUpdate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        existing = conn.execute("SELECT * FROM compost_piles WHERE id = ?", (pile_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Tumpukan kompos tidak ditemukan.")
        merged = dict(existing)
        merged.update(body.model_dump(exclude_unset=True))
        conn.execute(
            """
            UPDATE compost_piles SET code = ?, materials = ?, started_on = ?, volume_m3 = ?,
                last_turned_on = ?, core_temp = ?, moisture = ?, cn_ratio = ?
            WHERE id = ?
            """,
            (
                merged["code"], merged["materials"], merged["started_on"], merged["volume_m3"],
                merged["last_turned_on"], merged["core_temp"], merged["moisture"], merged["cn_ratio"], pile_id,
            ),
        )
        conn.commit()
        row = dict(conn.execute("SELECT * FROM compost_piles WHERE id = ?", (pile_id,)).fetchone())
    finally:
        conn.close()
    _bump_version()
    return _enrich_pile(row)


@router.delete("/compost/{pile_id}")
def delete_compost(pile_id: int, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        row = conn.execute("SELECT id, code FROM compost_piles WHERE id = ?", (pile_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Tumpukan kompos tidak ditemukan.")
        conn.execute("DELETE FROM compost_piles WHERE id = ?", (pile_id,))
        conn.commit()
    finally:
        conn.close()
    _bump_version()
    return {"deleted": True, "id": pile_id, "code": row["code"]}


@router.get("/compost/{pile_id}/readings")
def get_compost_readings(pile_id: int, _user: Dict[str, str] = Depends(require_user)) -> List[Dict[str, Any]]:
    conn = get_conn()
    try:
        if not conn.execute("SELECT id FROM compost_piles WHERE id = ?", (pile_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Tumpukan kompos tidak ditemukan.")
        rows = conn.execute(
            "SELECT * FROM compost_readings WHERE pile_id = ? ORDER BY recorded_on ASC, id ASC",
            (pile_id,),
        ).fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["turned"] = bool(d["turned"])
            out.append(d)
        return out
    finally:
        conn.close()


@router.post("/compost/{pile_id}/readings", status_code=201)
def add_compost_reading(pile_id: int, body: CompostReadingCreate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    rec_on = body.recorded_on or date.today().isoformat()
    conn = get_conn()
    try:
        existing = conn.execute("SELECT * FROM compost_piles WHERE id = ?", (pile_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Tumpukan kompos tidak ditemukan.")
        conn.execute(
            "INSERT INTO compost_readings (pile_id, recorded_on, core_temp, moisture, turned) VALUES (?, ?, ?, ?, ?)",
            (pile_id, rec_on, body.core_temp, body.moisture, int(body.turned)),
        )
        new_last_turn = rec_on if body.turned else existing["last_turned_on"]
        conn.execute(
            "UPDATE compost_piles SET core_temp = ?, moisture = ?, last_turned_on = ? WHERE id = ?",
            (body.core_temp, body.moisture, new_last_turn, pile_id),
        )
        conn.commit()
        row = dict(conn.execute("SELECT * FROM compost_piles WHERE id = ?", (pile_id,)).fetchone())
    finally:
        conn.close()
    _bump_version()
    return _enrich_pile(row)


# ---------------- Activity Logs ----------------

@router.get("/logs/check")
def check_log_compliance(type: str = Query("Pemupukan"), name: str = Query(""), _user: Dict[str, str] = Depends(require_user)) -> Dict[str, str]:
    return check_compliance(type, name)


@router.get("/logs/export-csv")
def export_logs_csv(_user: Dict[str, str] = Depends(require_user)) -> StreamingResponse:
    logs = _fetch_logs_filtered()
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["Tanggal", "Blok", "Tanaman", "Kegiatan", "Bahan/Input", "Jumlah", "Satuan", "Kepatuhan SNI 6729", "Keterangan Kepatuhan", "Catatan"])
    for lg in logs:
        w.writerow([
            lg["date"], lg["block_code"] or "-", lg["block_crop"] or "-",
            lg["activity_type"], lg["input_name"], lg["quantity"], lg["unit"],
            lg["compliance"], lg["compliance_reason"], lg["notes"],
        ])
    out.seek(0)
    return StreamingResponse(
        iter([out.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=jejak_audit_sni6729_organiq_vita.csv"},
    )


@router.get("/logs")
def list_logs(
    month: Optional[str] = Query(None),
    block_id: Optional[int] = Query(None),
    type: Optional[str] = Query(None),
    _user: Dict[str, str] = Depends(require_user),
) -> List[Dict[str, Any]]:
    return _fetch_logs_filtered(month=month, block_id=block_id, activity_type=type)


@router.post("/logs", status_code=201)
def create_log(body: LogCreate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    comp = check_compliance(body.activity_type, body.input_name)
    conn = get_conn()
    try:
        cur = conn.execute(
            """
            INSERT INTO activity_logs (date, block_id, activity_type, input_name, quantity, unit, notes, compliance, compliance_reason)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (body.date, body.block_id, body.activity_type, body.input_name, body.quantity, body.unit, body.notes, comp["status"], comp["reason"]),
        )
        log_id = int(cur.lastrowid)
        conn.commit()
        row = dict(
            conn.execute(
                """
                SELECT l.*, b.code AS block_code, b.crop AS block_crop
                FROM activity_logs l LEFT JOIN blocks b ON l.block_id = b.id
                WHERE l.id = ?
                """,
                (log_id,),
            ).fetchone()
        )
    finally:
        conn.close()
    _bump_version()
    return row


@router.put("/logs/{log_id}")
def update_log(log_id: int, body: LogUpdate, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        existing = conn.execute("SELECT * FROM activity_logs WHERE id = ?", (log_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Catatan tidak ditemukan.")
        merged = dict(existing)
        merged.update(body.model_dump(exclude_unset=True))
        comp = check_compliance(merged["activity_type"], merged["input_name"])
        conn.execute(
            """
            UPDATE activity_logs SET date = ?, block_id = ?, activity_type = ?, input_name = ?,
                quantity = ?, unit = ?, notes = ?, compliance = ?, compliance_reason = ?
            WHERE id = ?
            """,
            (
                merged["date"], merged["block_id"], merged["activity_type"], merged["input_name"],
                merged["quantity"], merged["unit"], merged["notes"], comp["status"], comp["reason"], log_id,
            ),
        )
        conn.commit()
        row = dict(
            conn.execute(
                """
                SELECT l.*, b.code AS block_code, b.crop AS block_crop
                FROM activity_logs l LEFT JOIN blocks b ON l.block_id = b.id
                WHERE l.id = ?
                """,
                (log_id,),
            ).fetchone()
        )
    finally:
        conn.close()
    _bump_version()
    return row


@router.delete("/logs/{log_id}")
def delete_log(log_id: int, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    conn = get_conn()
    try:
        if not conn.execute("SELECT id FROM activity_logs WHERE id = ?", (log_id,)).fetchone():
            raise HTTPException(status_code=404, detail="Catatan tidak ditemukan.")
        conn.execute("DELETE FROM activity_logs WHERE id = ?", (log_id,))
        conn.commit()
    finally:
        conn.close()
    _bump_version()
    return {"deleted": True, "id": log_id}


# ---------------- Report & Efficiency ----------------

@router.get("/report")
def get_report(month: Optional[str] = Query(None), _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    target_month = month or date.today().strftime("%Y-%m")
    overview = _compute_overview()
    logs_month = _fetch_logs_filtered(month=target_month)
    all_logs = _fetch_logs_filtered()

    harvest_map: Dict[str, float] = {}
    for lg in logs_month:
        if lg["activity_type"] == "Panen" and str(lg.get("unit") or "").lower() == "kg":
            crop = str(lg.get("input_name") or lg.get("block_crop") or "Lainnya")
            harvest_map[crop] = round(harvest_map.get(crop, 0.0) + float(lg["quantity"]), 1)
    harvest_by_crop = [{"crop": k, "kg": v} for k, v in sorted(harvest_map.items(), key=lambda x: x[1], reverse=True)]
    total_harvest_kg = round(sum(harvest_map.values()), 1)

    comp_counts = {"Sesuai": 0, "Perlu cek": 0, "Tidak sesuai": 0}
    flagged_logs: List[Dict[str, Any]] = []
    for lg in logs_month:
        status = lg.get("compliance", "Perlu cek")
        comp_counts[status] = comp_counts.get(status, 0) + 1
        if status != "Sesuai":
            flagged_logs.append(lg)

    months = sorted({lg["date"][:7] for lg in all_logs}, reverse=True)
    if target_month not in months:
        months.insert(0, target_month)

    eff = _build_efficiency_data()
    env = sustainability(overview["blocks"], overview["piles"], logs_month)

    return {
        "farm": FARM,
        "month": target_month,
        "available_months": months,
        "generated_at": utc_now_iso(),
        "summary": overview["summary"],
        "harvest_by_crop": harvest_by_crop,
        "total_harvest_kg": total_harvest_kg,
        "compliance_counts": comp_counts,
        "flagged_logs": flagged_logs,
        "blocks": overview["blocks"],
        "open_tasks": overview["tasks"],
        "sustainability": env,
        "efficiency_summary": {
            "total_model_size_kb": eff["total_model_size_kb"],
            "avg_latency_ms": eff["inference"]["avg_latency_ms"],
            "avg_energy_mwh": eff["inference"]["avg_energy_mwh"],
            "avg_co2_mg": eff["inference"]["avg_co2_mg"],
            "gzip_reduction_pct": eff["transfer"]["reduction_pct"],
            "cache_hit_rate_pct": eff["cache"]["hit_rate_pct"],
        },
        "verification_note": "Hasil model perlu diverifikasi di lapangan.",
    }


@router.get("/efficiency")
def get_efficiency(_user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    return _build_efficiency_data()


# ---------------- GIS & Live AI Prediction ----------------

@router.post("/ai/predict")
def predict_ai(body: AiPredictRequest, _user: Dict[str, str] = Depends(require_user)) -> Dict[str, Any]:
    planted_on = (date.today() - timedelta(days=25)).isoformat()
    reading = {
        "soil_moisture": float(body.soil_moisture),
        "soil_temp": float(body.soil_temp),
        "air_temp": float(body.air_temp),
        "air_humidity": float(body.air_humidity),
        "ph": float(body.ph),
        "ec": float(body.ec),
        "n": float(body.n),
        "p": float(body.p),
        "k": float(body.k),
        "leaf_wetness_h": float(body.leaf_wetness_h),
        "rain_7d": float(body.rain_7d),
    }
    virtual_block: Dict[str, Any] = {
        "code": "GIS",
        "crop": body.crop,
        "area_m2": float(body.area_m2),
        "planted_on": planted_on,
        **reading,
    }
    ai = ml_engine.analyze(virtual_block, reading, None)
    log_inference("gis_ai_predict", ai["latency_ms"], ai["energy_mwh"], ai["co2_mg"], False)

    enriched_virtual = {**virtual_block, **ai}
    piles = [_enrich_pile(p) for p in fetch_piles()]
    ready_code = next((p["code"] for p in piles if p["stage"] == "Siap pakai"), None)
    fert = fertilizer_recs(enriched_virtual, ready_code)
    irr = irrigation_rec(enriched_virtual)
    pest = pest_recs(ai["pest_kind"], ai["pest_risk"], ai["pest_threat"])

    # Natural Indonesian summary
    summary_parts = [
        f"Di {body.location_name} (hujan 7 hari {body.rain_7d:.0f} mm, suhu udara {body.air_temp:.1f} °C, kelembapan {body.air_humidity:.0f}%), "
        f"kesehatan tanah untuk {body.crop} dinilai {ai['soil_status']} ({ai['soil_conf']:.0f}%)."
    ]
    if ai["pest_risk"] == "Tinggi":
        summary_parts.append(
            f"Risiko hama/penyakit Tinggi — waspadai {ai['pest_threat']} ({ai['pest_conf']:.0f}%)."
        )
    elif ai["pest_risk"] == "Sedang":
        summary_parts.append(
            f"Risiko hama/penyakit Sedang ({ai['pest_threat']}, {ai['pest_conf']:.0f}%), pantau daun secara berkala."
        )
    else:
        summary_parts.append("Risiko hama/penyakit tergolong Rendah untuk kondisi cuaca saat ini.")

    if ai["is_anomaly"]:
        summary_parts.append(ai["anomaly_note"])
    else:
        summary_parts.append(
            f"Estimasi panen sekitar {ai['predicted_yield_kg']:.0f} kg untuk luas {body.area_m2:.0f} m²."
        )

    factors: List[str] = [
        f"Curah hujan 7 hari {body.rain_7d:.0f} mm ({'tinggi, rawan jamur' if body.rain_7d > 60 else 'cukup moderat' if body.rain_7d >= 15 else 'rendah, perlu jaga air'}).",
        f"Kelembapan udara {body.air_humidity:.0f}% & estimasi daun basah {body.leaf_wetness_h:.0f} jam/hari.",
        f"Kelembapan tanah {body.soil_moisture:.0f}% ({'kering' if body.soil_moisture < 45 else 'terlalu basah' if body.soil_moisture > 80 else 'rentang ideal 50–75%'}).",
        f"pH tanah {body.ph:.1f} & Nitrogen {body.n:.0f} mg/kg ({'cukup subur' if 6.0 <= body.ph <= 7.0 and body.n >= 60 else 'perlu perbaikan organik'}).",
    ]

    return {
        "location_name": body.location_name,
        "crop": body.crop,
        "area_m2": float(body.area_m2),
        "soil_status": ai["soil_status"],
        "soil_conf": ai["soil_conf"],
        "soil_probs": ai["soil_probs"],
        "pest_risk": ai["pest_risk"],
        "pest_conf": ai["pest_conf"],
        "pest_probs": ai["pest_probs"],
        "pest_threat": ai["pest_threat"],
        "predicted_yield_kg": ai["predicted_yield_kg"],
        "is_anomaly": ai["is_anomaly"],
        "anomaly_kind": ai["anomaly_kind"],
        "anomaly_note": ai["anomaly_note"],
        "latency_ms": ai["latency_ms"],
        "energy_mwh": ai["energy_mwh"],
        "co2_mg": ai["co2_mg"],
        "summary_text": " ".join(summary_parts),
        "factors": factors,
        "recommendations": {
            "fertilizer": fert,
            "irrigation": [irr] if irr else [],
            "pest": pest,
        },
    }
