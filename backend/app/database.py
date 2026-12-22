from __future__ import annotations

import math
import os
import random
import sqlite3
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List

from .agronomy import check_compliance
from .ml import OrganicMLEngine

if os.environ.get("VERCEL"):
    DATA_DIR = Path("/tmp/organiq_vita_data")
else:
    DATA_DIR = Path(__file__).resolve().parent.parent / "data"

DB_PATH = DATA_DIR / "organic_farm.db"


def _clip(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def get_conn() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    conn = get_conn()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS blocks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                code TEXT UNIQUE NOT NULL,
                crop TEXT NOT NULL,
                area_m2 REAL NOT NULL,
                planted_on TEXT NOT NULL,
                organic_status TEXT NOT NULL DEFAULT 'Organik',
                conversion_started_on TEXT,
                map_x REAL,
                map_y REAL,
                map_w REAL,
                map_h REAL,
                soil_moisture REAL NOT NULL DEFAULT 60,
                soil_temp REAL NOT NULL DEFAULT 21,
                air_temp REAL NOT NULL DEFAULT 23,
                air_humidity REAL NOT NULL DEFAULT 78,
                ph REAL NOT NULL DEFAULT 6.4,
                ec REAL NOT NULL DEFAULT 1.0,
                n REAL NOT NULL DEFAULT 65,
                p REAL NOT NULL DEFAULT 32,
                k REAL NOT NULL DEFAULT 140,
                leaf_wetness_h REAL NOT NULL DEFAULT 5,
                rain_7d REAL NOT NULL DEFAULT 35,
                reading_at TEXT NOT NULL,
                soil_status TEXT NOT NULL DEFAULT 'Baik',
                soil_conf REAL NOT NULL DEFAULT 0,
                pest_risk TEXT NOT NULL DEFAULT 'Rendah',
                pest_conf REAL NOT NULL DEFAULT 0,
                pest_kind TEXT NOT NULL DEFAULT 'fungal',
                pest_threat TEXT NOT NULL DEFAULT '',
                predicted_yield_kg REAL NOT NULL DEFAULT 0,
                harvest_in_days INTEGER NOT NULL DEFAULT 0,
                is_anomaly INTEGER NOT NULL DEFAULT 0,
                anomaly_kind TEXT NOT NULL DEFAULT '',
                anomaly_note TEXT NOT NULL DEFAULT '',
                analyzed_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sensor_readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                block_id INTEGER NOT NULL,
                recorded_at TEXT NOT NULL,
                soil_moisture REAL NOT NULL,
                soil_temp REAL NOT NULL,
                air_temp REAL NOT NULL,
                air_humidity REAL NOT NULL,
                ph REAL NOT NULL,
                ec REAL NOT NULL,
                n REAL NOT NULL,
                p REAL NOT NULL,
                k REAL NOT NULL,
                leaf_wetness_h REAL NOT NULL,
                rain_7d REAL NOT NULL,
                FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS compost_piles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                code TEXT UNIQUE NOT NULL,
                materials TEXT NOT NULL,
                started_on TEXT NOT NULL,
                volume_m3 REAL NOT NULL,
                last_turned_on TEXT NOT NULL,
                core_temp REAL NOT NULL,
                moisture REAL NOT NULL,
                cn_ratio REAL NOT NULL
            );

            CREATE TABLE IF NOT EXISTS compost_readings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pile_id INTEGER NOT NULL,
                recorded_on TEXT NOT NULL,
                core_temp REAL NOT NULL,
                moisture REAL NOT NULL,
                turned INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (pile_id) REFERENCES compost_piles(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS activity_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                date TEXT NOT NULL,
                block_id INTEGER,
                activity_type TEXT NOT NULL,
                input_name TEXT NOT NULL DEFAULT '',
                quantity REAL NOT NULL DEFAULT 0,
                unit TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                compliance TEXT NOT NULL,
                compliance_reason TEXT NOT NULL,
                FOREIGN KEY (block_id) REFERENCES blocks(id) ON DELETE SET NULL
            );

            CREATE TABLE IF NOT EXISTS inference_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                operation TEXT NOT NULL,
                latency_ms REAL NOT NULL,
                energy_mwh REAL NOT NULL,
                co2_mg REAL NOT NULL,
                cache_hit INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );
            """
        )
        conn.commit()
    finally:
        conn.close()


def _seed_blocks_spec(today: date) -> List[Dict[str, Any]]:
    return [
        {
            "code": "A1", "crop": "Selada", "area_m2": 120,
            "planted_on": (today - timedelta(days=18)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 6, "map_y": 8, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 62, "soil_temp": 20.5, "air_temp": 22.8, "air_humidity": 80, "ph": 6.5, "ec": 1.1, "n": 78, "p": 38, "k": 160, "leaf_wetness_h": 7, "rain_7d": 42},
            "start_moisture": 60,
        },
        {
            "code": "A2", "crop": "Pakcoy", "area_m2": 100,
            "planted_on": (today - timedelta(days=21)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 32, "map_y": 8, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 58, "soil_temp": 21.0, "air_temp": 26.5, "air_humidity": 66, "ph": 6.3, "ec": 1.0, "n": 64, "p": 33, "k": 140, "leaf_wetness_h": 3, "rain_7d": 12},
            "start_moisture": 61,
        },
        {
            "code": "A3", "crop": "Bayam", "area_m2": 90,
            "planted_on": (today - timedelta(days=14)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 58, "map_y": 8, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 99, "soil_temp": 20.0, "air_temp": 23.0, "air_humidity": 78, "ph": 6.6, "ec": 0.9, "n": 70, "p": 36, "k": 150, "leaf_wetness_h": 6, "rain_7d": 40},
            "prev_override": {"soil_moisture": 57},
            "start_moisture": 58,
        },
        {
            "code": "A4", "crop": "Kangkung", "area_m2": 80,
            "planted_on": (today - timedelta(days=12)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 84, "map_y": 8, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 78, "soil_temp": 22.0, "air_temp": 24.0, "air_humidity": 82, "ph": 6.8, "ec": 1.2, "n": 85, "p": 40, "k": 170, "leaf_wetness_h": 8, "rain_7d": 55},
            "start_moisture": 72,
        },
        {
            "code": "B1", "crop": "Tomat", "area_m2": 150,
            "planted_on": (today - timedelta(days=52)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 6, "map_y": 38, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 72, "soil_temp": 19.5, "air_temp": 21.0, "air_humidity": 92, "ph": 6.2, "ec": 1.3, "n": 66, "p": 31, "k": 125, "leaf_wetness_h": 14, "rain_7d": 95},
            "start_moisture": 66,
        },
        {
            "code": "B2", "crop": "Cabai Rawit", "area_m2": 140,
            "planted_on": (today - timedelta(days=70)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 32, "map_y": 38, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 33, "soil_temp": 23.5, "air_temp": 27.8, "air_humidity": 63, "ph": 6.1, "ec": 1.6, "n": 52, "p": 27, "k": 118, "leaf_wetness_h": 2, "rain_7d": 8},
            "start_moisture": 55,
        },
        {
            "code": "B3", "crop": "Wortel", "area_m2": 130,
            "planted_on": (today - timedelta(days=45)).isoformat(),
            "organic_status": "Masa konversi",
            "conversion_started_on": (today - timedelta(days=487)).isoformat(),
            "map_x": 58, "map_y": 38, "map_w": 24, "map_h": 22,
            # Soil critical: pH 5.0, EC 0.2, N 18, P 9, K 55, dry 44%
            "latest": {"soil_moisture": 44, "soil_temp": 20.0, "air_temp": 22.0, "air_humidity": 79, "ph": 5.0, "ec": 0.2, "n": 18, "p": 9, "k": 55, "leaf_wetness_h": 6, "rain_7d": 38},
            "start_moisture": 52,
        },
        {
            "code": "B4", "crop": "Brokoli", "area_m2": 110,
            "planted_on": (today - timedelta(days=30)).isoformat(),
            "organic_status": "Organik", "conversion_started_on": None,
            "map_x": 84, "map_y": 38, "map_w": 24, "map_h": 22,
            "latest": {"soil_moisture": 64, "soil_temp": 19.0, "air_temp": 21.5, "air_humidity": 84, "ph": 6.7, "ec": 1.1, "n": 72, "p": 35, "k": 155, "leaf_wetness_h": 9, "rain_7d": 60},
            "start_moisture": 62,
        },
    ]


def _compost_temp_curve(day_idx: int, turn_days: set[int]) -> float:
    if day_idx <= 4:
        base = 24.0 + (50.0 - 24.0) * (day_idx / 4.0)
    elif day_idx <= 7:
        base = 50.0 + (62.0 - 50.0) * ((day_idx - 4) / 3.0)
    elif day_idx <= 20:
        base = 60.5 + 2.0 * math.sin(day_idx * 0.6)
    elif day_idx <= 30:
        base = 61.0 - (61.0 - 45.0) * ((day_idx - 20) / 10.0)
    elif day_idx <= 40:
        base = 45.0 - (45.0 - 34.0) * ((day_idx - 30) / 10.0)
    else:
        base = max(28.0, 34.0 - (34.0 - 29.0) * ((day_idx - 40) / 10.0))

    if (day_idx - 1) in turn_days:
        base -= 8.0
    elif (day_idx - 2) in turn_days:
        base -= 3.5
    return float(base)


def seed_if_empty(engine: OrganicMLEngine) -> None:
    init_db()
    conn = get_conn()
    rng = random.Random(123)
    today = date.today()
    now_iso = utc_now_iso()

    try:
        if conn.execute("SELECT COUNT(*) FROM blocks").fetchone()[0] == 0:
            for spec in _seed_blocks_spec(today):
                latest = spec["latest"]
                start_m = float(spec["start_moisture"])
                prev_override = spec.get("prev_override", {})
                reading_time = f"{today.isoformat()} 07:30:00"

                cur = conn.execute(
                    """
                    INSERT INTO blocks (
                        code, crop, area_m2, planted_on, organic_status, conversion_started_on,
                        map_x, map_y, map_w, map_h,
                        soil_moisture, soil_temp, air_temp, air_humidity, ph, ec, n, p, k,
                        leaf_wetness_h, rain_7d, reading_at, analyzed_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        spec["code"], spec["crop"], spec["area_m2"], spec["planted_on"],
                        spec["organic_status"], spec["conversion_started_on"],
                        spec["map_x"], spec["map_y"], spec["map_w"], spec["map_h"],
                        latest["soil_moisture"], latest["soil_temp"], latest["air_temp"],
                        latest["air_humidity"], latest["ph"], latest["ec"], latest["n"],
                        latest["p"], latest["k"], latest["leaf_wetness_h"], latest["rain_7d"],
                        reading_time, now_iso,
                    ),
                )
                block_id = int(cur.lastrowid)

                readings: List[Dict[str, Any]] = []
                for step in range(14):
                    d = today - timedelta(days=13 - step)
                    frac = step / 13.0
                    if step == 13:
                        r = dict(latest)
                    elif step == 12 and prev_override:
                        r = {
                            "soil_moisture": round(float(prev_override.get("soil_moisture", latest["soil_moisture"])), 1),
                            "soil_temp": round(latest["soil_temp"] + rng.gauss(0, 0.3), 1),
                            "air_temp": round(latest["air_temp"] + rng.gauss(0, 0.4), 1),
                            "air_humidity": round(_clip(latest["air_humidity"] + rng.gauss(0, 2), 45, 97), 1),
                            "ph": round(latest["ph"] + rng.gauss(0, 0.05), 2),
                            "ec": round(max(0.1, latest["ec"] + rng.gauss(0, 0.04)), 2),
                            "n": round(max(8, latest["n"] + rng.gauss(0, 1.5)), 1),
                            "p": round(max(5, latest["p"] + rng.gauss(0, 1.0)), 1),
                            "k": round(max(20, latest["k"] + rng.gauss(0, 2.5)), 1),
                            "leaf_wetness_h": round(max(0, latest["leaf_wetness_h"] + rng.gauss(0, 0.8)), 1),
                            "rain_7d": round(max(0, latest["rain_7d"] + rng.gauss(0, 4)), 1),
                        }
                    else:
                        target_m = float(prev_override.get("soil_moisture", latest["soil_moisture"]))
                        r = {
                            "soil_moisture": round(_clip(start_m + (target_m - start_m) * frac + rng.gauss(0, 1.4), 18, 92), 1),
                            "soil_temp": round(latest["soil_temp"] + rng.gauss(0, 0.5), 1),
                            "air_temp": round(latest["air_temp"] + rng.gauss(0, 0.8), 1),
                            "air_humidity": round(_clip(latest["air_humidity"] + rng.gauss(0, 3.0), 45, 96), 1),
                            "ph": round(_clip(latest["ph"] + (1.0 - frac) * 0.12 + rng.gauss(0, 0.06), 4.8, 8.0), 2),
                            "ec": round(max(0.1, latest["ec"] + rng.gauss(0, 0.06)), 2),
                            "n": round(max(8, latest["n"] + (1.0 - frac) * 4.0 + rng.gauss(0, 2.0)), 1),
                            "p": round(max(5, latest["p"] + rng.gauss(0, 1.2)), 1),
                            "k": round(max(20, latest["k"] + rng.gauss(0, 3.0)), 1),
                            "leaf_wetness_h": round(_clip(latest["leaf_wetness_h"] + rng.gauss(0, 1.1), 0, 18), 1),
                            "rain_7d": round(max(0, latest["rain_7d"] + rng.gauss(0, 6)), 1),
                        }
                    readings.append(r)
                    conn.execute(
                        """
                        INSERT INTO sensor_readings (
                            block_id, recorded_at, soil_moisture, soil_temp, air_temp, air_humidity,
                            ph, ec, n, p, k, leaf_wetness_h, rain_7d
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            block_id, f"{d.isoformat()} 07:30:00", r["soil_moisture"], r["soil_temp"],
                            r["air_temp"], r["air_humidity"], r["ph"], r["ec"], r["n"], r["p"], r["k"],
                            r["leaf_wetness_h"], r["rain_7d"],
                        ),
                    )

                block_row = dict(conn.execute("SELECT * FROM blocks WHERE id = ?", (block_id,)).fetchone())
                ai = engine.analyze(block_row, readings[-1], readings[-2])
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
                        int(ai["is_anomaly"]), ai["anomaly_kind"], ai["anomaly_note"], now_iso, block_id,
                    ),
                )
                conn.execute(
                    "INSERT INTO inference_logs (operation, latency_ms, energy_mwh, co2_mg, cache_hit, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    ("seed_block_analyze", ai["latency_ms"], ai["energy_mwh"], ai["co2_mg"], 0, now_iso),
                )

        if conn.execute("SELECT COUNT(*) FROM compost_piles").fetchone()[0] == 0:
            piles_spec = [
                {
                    "code": "K1",
                    "materials": "Jerami padi + kotoran sapi + sisa sayur",
                    "age": 52, "volume_m3": 1.2, "turned_ago": 10,
                    "core_temp": 29, "moisture": 48, "cn_ratio": 16,
                    "turn_days": {10, 18, 28, 42},
                },
                {
                    "code": "K2",
                    "materials": "Sisa sayur pasar + daun kering + kotoran kambing",
                    "age": 21, "volume_m3": 1.5, "turned_ago": 9,
                    "core_temp": 63, "moisture": 52, "cn_ratio": 24,
                    "turn_days": {6, 12},
                },
                {
                    "code": "K3",
                    "materials": "Rumput gulma + serbuk gergaji + kotoran ayam",
                    "age": 6, "volume_m3": 1.0, "turned_ago": 6,
                    "core_temp": 41, "moisture": 36, "cn_ratio": 32,
                    "turn_days": set(),
                },
            ]
            for ps in piles_spec:
                started_on = (today - timedelta(days=ps["age"])).isoformat()
                last_turned_on = (today - timedelta(days=ps["turned_ago"])).isoformat()
                cur = conn.execute(
                    """
                    INSERT INTO compost_piles (code, materials, started_on, volume_m3, last_turned_on, core_temp, moisture, cn_ratio)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (ps["code"], ps["materials"], started_on, ps["volume_m3"], last_turned_on, ps["core_temp"], ps["moisture"], ps["cn_ratio"]),
                )
                pile_id = int(cur.lastrowid)
                turn_days = ps["turn_days"]
                for day_idx in range(ps["age"] + 1):
                    rec_date = (today - timedelta(days=ps["age"] - day_idx)).isoformat()
                    if day_idx == ps["age"]:
                        temp = float(ps["core_temp"])
                        moist = float(ps["moisture"])
                    else:
                        temp = round(_clip(_compost_temp_curve(day_idx, turn_days) + rng.gauss(0, 1.5), 22, 69), 1)
                        moist = round(_clip(ps["moisture"] + (ps["age"] - day_idx) * 0.12 + rng.gauss(0, 2.0), 30, 68), 1)
                    turned = 1 if day_idx in turn_days else 0
                    conn.execute(
                        "INSERT INTO compost_readings (pile_id, recorded_on, core_temp, moisture, turned) VALUES (?, ?, ?, ?, ?)",
                        (pile_id, rec_date, temp, moist, turned),
                    )

        if conn.execute("SELECT COUNT(*) FROM activity_logs").fetchone()[0] == 0:
            block_ids = {r["code"]: int(r["id"]) for r in conn.execute("SELECT id, code FROM blocks").fetchall()}
            logs_spec = [
                (-40, "B3", "Olah Tanah", "Pupuk kandang sapi", 260, "kg", "Persiapan bedeng wortel"),
                (-38, "B3", "Pemupukan", "NPK Mutiara 16-16-16", 5, "kg", "Diberikan pekerja harian tanpa konfirmasi"),
                (-35, "A1", "Panen", "Selada", 210, "kg", "Panen siklus sebelumnya"),
                (-33, "A2", "Panen", "Pakcoy", 190, "kg", "Kualitas daun baik"),
                (-30, "B1", "Pemupukan", "Kompos matang", 150, "kg", "Dari tumpukan lama"),
                (-28, "B1", "Pengendalian OPT", "Trichoderma harzianum", 2, "kg", "Aplikasi preventif perakaran"),
                (-25, "A4", "Panen", "Kangkung", 120, "kg", "Panen pagi"),
                (-22, "A1", "Pemupukan", "Bokashi", 60, "kg", "Pupuk dasar pra-tanam"),
                (-21, "A2", "Penanaman", "Bibit pakcoy organik", 900, "bibit", "Jarak tanam 20×20 cm"),
                (-18, "A1", "Penanaman", "Bibit selada organik", 1000, "bibit", "Bibit bersertifikat lokal"),
                (-15, "A2", "Pengendalian OPT", "Bacillus thuringiensis (Bt)", 0.5, "L", "Semprot sore hari"),
                (-14, "A3", "Penanaman", "Benih bayam organik", 0.3, "kg", "Tebar merata"),
                (-12, "A4", "Pemupukan", "POC urin kelinci", 20, "L", "Kocor encer 1:10"),
                (-10, "B2", "Panen", "Cabai rawit", 35, "kg", "Petik ke-4"),
                (-9, "B2", "Pengendalian OPT", "Ekstrak bawang putih + serai", 15, "L", "Preventif kutu kebul & thrips"),
                (-7, "B4", "Pemupukan", "Kascing", 40, "kg", "Tabur di sekitar pangkal"),
                (-5, "B1", "Panen", "Tomat", 140, "kg", "Grade A 85%"),
                (-4, "B4", "Pemupukan", "Pupuk daun Super Grow", 1, "L", "Belum ada dokumen sertifikat organik"),
                (-3, "B2", "Panen", "Cabai rawit", 28, "kg", "Petik ke-5"),
                (-2, "B2", "Pemupukan", "POC MOL bonggol pisang", 15, "L", "Susulan fase buah"),
                (-1, "B1", "Panen", "Tomat", 155, "kg", "Petik pagi"),
            ]
            for offset, code, atype, inp, qty, unit, notes in logs_spec:
                log_date = (today + timedelta(days=offset)).isoformat()
                comp = check_compliance(atype, inp)
                conn.execute(
                    """
                    INSERT INTO activity_logs (date, block_id, activity_type, input_name, quantity, unit, notes, compliance, compliance_reason)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (log_date, block_ids.get(code), atype, inp, qty, unit, notes, comp["status"], comp["reason"]),
                )

        conn.commit()
    finally:
        conn.close()


def ensure_initialized(engine: OrganicMLEngine) -> None:
    """Safe lazy initializer for serverless cold starts (e.g., Vercel)."""
    engine.ensure_loaded()
    if not DB_PATH.exists():
        seed_if_empty(engine)


def log_inference(operation: str, latency_ms: float, energy_mwh: float, co2_mg: float, cache_hit: bool = False) -> None:
    conn = get_conn()
    try:
        conn.execute(
            "INSERT INTO inference_logs (operation, latency_ms, energy_mwh, co2_mg, cache_hit, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (operation, round(latency_ms, 3), round(energy_mwh, 5), round(co2_mg, 5), int(cache_hit), utc_now_iso()),
        )
        conn.commit()
    finally:
        conn.close()


def fetch_blocks() -> List[Dict[str, Any]]:
    conn = get_conn()
    try:
        rows = conn.execute("SELECT * FROM blocks ORDER BY code ASC").fetchall()
        out: List[Dict[str, Any]] = []
        for r in rows:
            d = dict(r)
            d["is_anomaly"] = bool(d["is_anomaly"])
            out.append(d)
        return out
    finally:
        conn.close()


def fetch_piles() -> List[Dict[str, Any]]:
    conn = get_conn()
    try:
        rows = conn.execute("SELECT * FROM compost_piles ORDER BY code ASC").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()
