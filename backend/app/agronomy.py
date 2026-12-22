from __future__ import annotations

import re
from datetime import date
from typing import Any, Dict, List, Optional, Tuple

FARM: Dict[str, Any] = {
    "name": "Kebun Organik Cikole",
    "location": "Lembang, Kab. Bandung Barat",
    "elevation_m": 1250,
}

CROPS: Dict[str, Dict[str, Any]] = {
    "Selada": {
        "yield_kg_m2": 2.0,
        "cycle_days": 40,
        "leafy": True,
        "susc_fungal": 0.5,
        "susc_insect": 0.3,
        "fungal_threat": "Embun bulu (downy mildew)",
        "insect_threat": "Kutu daun Aphis spp.",
        "fungal_type": "fungal",
        "insect_type": "sucking",
    },
    "Pakcoy": {
        "yield_kg_m2": 2.2,
        "cycle_days": 35,
        "leafy": True,
        "susc_fungal": 0.2,
        "susc_insect": 0.8,
        "fungal_threat": "Bercak daun / busuk lunak",
        "insect_threat": "Ulat tritip Plutella xylostella",
        "fungal_type": "antraknosa",
        "insect_type": "caterpillar",
    },
    "Bayam": {
        "yield_kg_m2": 1.5,
        "cycle_days": 30,
        "leafy": True,
        "susc_fungal": 0.3,
        "susc_insect": 0.3,
        "fungal_threat": "Bercak daun Cercospora",
        "insect_threat": "Ulat grayak Spodoptera litura",
        "fungal_type": "fungal",
        "insect_type": "caterpillar",
    },
    "Kangkung": {
        "yield_kg_m2": 1.8,
        "cycle_days": 28,
        "leafy": True,
        "susc_fungal": 0.1,
        "susc_insect": 0.4,
        "fungal_threat": "Karat putih Albugo",
        "insect_threat": "Ulat grayak Spodoptera litura",
        "fungal_type": "fungal",
        "insect_type": "caterpillar",
    },
    "Tomat": {
        "yield_kg_m2": 4.0,
        "cycle_days": 90,
        "leafy": False,
        "susc_fungal": 0.8,
        "susc_insect": 0.3,
        "fungal_threat": "Busuk daun Phytophthora infestans",
        "insect_threat": "Kutu kebul Bemisia tabaci",
        "fungal_type": "fungal",
        "insect_type": "sucking",
    },
    "Cabai Rawit": {
        "yield_kg_m2": 1.2,
        "cycle_days": 120,
        "leafy": False,
        "susc_fungal": 0.6,
        "susc_insect": 0.6,
        "fungal_threat": "Antraknosa Colletotrichum spp.",
        "insect_threat": "Thrips & kutu daun",
        "fungal_type": "antraknosa",
        "insect_type": "sucking",
    },
    "Wortel": {
        "yield_kg_m2": 3.0,
        "cycle_days": 100,
        "leafy": False,
        "susc_fungal": 0.3,
        "susc_insect": 0.2,
        "fungal_threat": "Bercak daun Alternaria",
        "insect_threat": "Kutu daun Aphis spp.",
        "fungal_type": "fungal",
        "insect_type": "sucking",
    },
    "Brokoli": {
        "yield_kg_m2": 1.4,
        "cycle_days": 75,
        "leafy": False,
        "susc_fungal": 0.3,
        "susc_insect": 0.8,
        "fungal_threat": "Bercak daun Alternaria",
        "insect_threat": "Ulat tritip Plutella xylostella",
        "fungal_type": "fungal",
        "insect_type": "caterpillar",
    },
}

CROP_NAMES: List[str] = list(CROPS.keys())
CROP_TO_ID: Dict[str, int] = {name: i for i, name in enumerate(CROP_NAMES)}

IDEAL: Dict[str, Dict[str, Optional[float]]] = {
    "soil_moisture": {"min": 50.0, "max": 75.0},
    "ph": {"min": 6.0, "max": 7.0},
    "ec": {"min": 0.4, "max": 1.8},
    "n": {"min": 60.0, "max": None},
    "p": {"min": 30.0, "max": None},
    "k": {"min": 120.0, "max": None},
    "soil_temp": {"min": 15.0, "max": 25.0},
}

ACTIVITY_TYPES: List[str] = [
    "Olah Tanah",
    "Penanaman",
    "Pemupukan",
    "Pengendalian OPT",
    "Penyiraman",
    "Panen",
]

# Word-boundary regex patterns for SNI 6729:2016 compliance checking
PROHIBITED_PATTERN = re.compile(
    r"\b("
    r"urea|npk|za|kcl|tsp|sp-?36|phonska|kno3|mutiara|"
    r"glifosat|glyphosate|paraquat|karbofuran|furadan|"
    r"mankozeb|dithane|klorpirifos|sipermetrin|abamektin|"
    r"sintetis|herbisida"
    r")\b",
    re.IGNORECASE,
)

ALLOWED_PATTERN = re.compile(
    r"\b("
    r"kompos|pupuk kandang|kotoran|bokashi|poc|mol|mikroorganisme lokal|"
    r"kascing|vermikompos|pupuk hijau|guano|abu kayu|dolomit|kapur pertanian|"
    r"trichoderma|beauveria|bacillus|bt|pgpr|mimba|neem|"
    r"bawang putih|serai|sereh|daun pepaya|mulsa|benih organik|bibit|air"
    r")\b",
    re.IGNORECASE,
)

COMPOST_INPUT_PATTERN = re.compile(
    r"\b(kompos|kandang|bokashi|kascing|vermikompos)\b",
    re.IGNORECASE,
)


def parse_iso_date(value: Optional[str]) -> Optional[date]:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def days_since(iso_str: Optional[str], ref: Optional[date] = None) -> int:
    d = parse_iso_date(iso_str)
    if not d:
        return 0
    return max(0, ((ref or date.today()) - d).days)


def months_since(iso_str: Optional[str], ref: Optional[date] = None) -> int:
    d = parse_iso_date(iso_str)
    if not d:
        return 0
    r = ref or date.today()
    months = (r.year - d.year) * 12 + (r.month - d.month)
    if r.day < d.day:
        months -= 1
    return max(0, months)


def check_compliance(activity_type: str, input_name: str) -> Dict[str, str]:
    name = (input_name or "").strip()
    if PROHIBITED_PATTERN.search(name):
        match = PROHIBITED_PATTERN.search(name)
        term = match.group(1) if match else name
        return {
            "status": "Tidak sesuai",
            "reason": f"Mengandung bahan terlarang SNI 6729 ({term}) — pupuk/pestisida sintetis dilarang",
        }
    if activity_type in ("Penyiraman", "Panen", "Olah Tanah") and not name:
        return {
            "status": "Sesuai",
            "reason": "Kegiatan lapangan tanpa bahan kimia tambahan",
        }
    if activity_type == "Panen" and name:
        return {
            "status": "Sesuai",
            "reason": "Pencatatan hasil panen kebun",
        }
    if ALLOWED_PATTERN.search(name):
        return {
            "status": "Sesuai",
            "reason": "Sesuai SNI 6729 — bahan alami diizinkan",
        }
    return {
        "status": "Perlu cek",
        "reason": "Bahan tidak dikenali — pastikan bersertifikat organik",
    }


def compute_pest_pressure(
    crop: str,
    air_temp: float,
    air_humidity: float,
    leaf_wetness_h: float,
    rain_7d: float,
) -> Tuple[float, float, str, str, str]:
    """Return (fungal_score, insect_score, kind_key, threat_name, rec_kind)."""
    spec = CROPS.get(crop, CROPS["Selada"])
    fungal = (
        (1.5 if air_humidity > 85 else 0.0)
        + (1.5 if leaf_wetness_h > 10 else (0.7 if leaf_wetness_h >= 6 else 0.0))
        + (0.6 if 18.0 <= air_temp <= 27.0 else 0.0)
        + (0.8 if rain_7d > 60 else 0.0)
        + float(spec["susc_fungal"])
    )
    insect = (
        (1.2 if air_temp > 27 else 0.0)
        + (1.0 if air_humidity < 65 else 0.0)
        + (0.8 if rain_7d < 15 else 0.0)
        + float(spec["susc_insect"])
    )
    if fungal >= insect:
        return fungal, insect, "fungal", str(spec["fungal_threat"]), str(spec["fungal_type"])
    return fungal, insect, "insect", str(spec["insect_threat"]), str(spec["insect_type"])


def fertilizer_recs(block: Dict[str, Any], ready_compost_code: Optional[str]) -> List[Dict[str, str]]:
    recs: List[Dict[str, str]] = []
    n = float(block["n"])
    p = float(block["p"])
    k = float(block["k"])
    ph = float(block["ph"])
    area = float(block["area_m2"])
    crop = str(block["crop"])
    leafy = bool(CROPS.get(crop, {}).get("leafy", False))

    if n < 60:
        deficit = max(0.0, 60.0 - n)
        dose_kg_m2 = min(2.0, 0.5 + 0.02 * deficit)
        total_kg = round(dose_kg_m2 * area)
        source_note = f" Gunakan kompos {ready_compost_code} (siap pakai)." if ready_compost_code else ""
        recs.append({
            "priority": "Tinggi" if n < 30 else "Sedang",
            "title": f"Tambahkan kompos matang ±{total_kg} kg",
            "detail": (
                f"Nitrogen {n:.0f} mg/kg (target ≥60). Dosis {dose_kg_m2:.2f} kg/m² untuk luas {area:.0f} m².{source_note}"
            ),
        })
        if leafy:
            recs.append({
                "priority": "Sedang",
                "title": "Susulan POC untuk dorongan daun",
                "detail": "Tanaman daun membutuhkan N cepat tersedia; aplikasikan POC encer ke zona perakaran pagi hari.",
            })

    if ph < 5.8:
        dolomit_kg = round(0.15 * area)
        recs.append({
            "priority": "Tinggi" if ph < 5.5 else "Sedang",
            "title": f"Kapur dolomit ±{dolomit_kg} kg",
            "detail": f"pH tanah {ph:.1f} terlalu masam (target 6,0–7,0). Dosis 0,15 kg/m², campur merata sebelum siram.",
        })

    if k < 120:
        recs.append({
            "priority": "Sedang" if k >= 80 else "Tinggi",
            "title": "Tambahkan abu kayu atau kascing",
            "detail": f"Kalium {k:.0f} mg/kg (target ≥120). Gunakan abu kayu bersih tipis atau kascing untuk memperkuat batang.",
        })

    if p < 30:
        recs.append({
            "priority": "Sedang" if p >= 15 else "Tinggi",
            "title": "Tambahkan pupuk kandang ayam / guano",
            "detail": f"Fosfor {p:.0f} mg/kg (target ≥30). Gunakan bahan yang sudah matang agar tidak membawa patogen.",
        })

    return recs


def irrigation_rec(block: Dict[str, Any]) -> Optional[Dict[str, str]]:
    if block.get("is_anomaly") and block.get("anomaly_kind") == "sensor":
        return None
    moisture = float(block["soil_moisture"])
    area = float(block["area_m2"])
    if moisture < 45:
        liters = round(area * (60.0 - moisture) * 0.3)
        return {
            "priority": "Tinggi" if moisture < 35 else "Sedang",
            "title": f"Siram ±{liters} liter pagi hari",
            "detail": f"Kelembapan tanah {moisture:.0f}% (target 50–75%). Hitungan: {area:.0f} m² × (60 − {moisture:.0f}) × 0,3 L.",
        }
    if moisture > 80:
        return {
            "priority": "Sedang",
            "title": "Tunda penyiraman dan cek drainase",
            "detail": f"Kelembapan {moisture:.0f}% melebihi batas ideal 75%. Kondisi terlalu basah berisiko memicu busuk akar.",
        }
    return None


def pest_recs(rec_kind: str, pest_risk: str, threat_name: str) -> List[Dict[str, str]]:
    if pest_risk == "Rendah":
        return []
    priority = "Tinggi" if pest_risk == "Tinggi" else "Sedang"
    if rec_kind == "antraknosa":
        return [{
            "priority": priority,
            "title": f"Kendalikan {threat_name}",
            "detail": "Buang bagian tanaman yang bergejala lalu aplikasikan Bacillus subtilis sesuai dosis label organik.",
        }]
    if rec_kind == "caterpillar":
        return [{
            "priority": priority,
            "title": f"Kendalikan {threat_name}",
            "detail": "Semprot Bacillus thuringiensis (Bt) sore hari, ekstrak daun mimba 2–3%, dan pasang perangkap feromon.",
        }]
    if rec_kind == "sucking":
        return [{
            "priority": priority,
            "title": f"Kendalikan {threat_name}",
            "detail": "Gunakan ekstrak bawang putih + serai atau Beauveria bassiana, dan tanam refugia (kenikir, bunga matahari) di tepi bedeng.",
        }]
    # fungal default
    return [{
        "priority": priority,
        "title": f"Kendalikan {threat_name}",
        "detail": "Aplikasikan Trichoderma harzianum di perakaran, pangkas daun bawah untuk sirkulasi udara, dan hindari menyiram sore hari.",
    }]


def compost_stage(age_days: int, core_temp: float, cn_ratio: float) -> str:
    if age_days >= 40 and core_temp <= 35 and cn_ratio <= 20:
        return "Siap pakai"
    if core_temp >= 45:
        return "Termofilik"
    if age_days < 10 and core_temp < 45:
        return "Mesofilik"
    return "Pendinginan & pematangan"


def compost_tasks(pile: Dict[str, Any], stage: str, ref: Optional[date] = None) -> List[Dict[str, str]]:
    tasks: List[Dict[str, str]] = []
    age = days_since(pile.get("started_on"), ref)
    since_turn = days_since(pile.get("last_turned_on"), ref)
    temp = float(pile["core_temp"])
    moisture = float(pile["moisture"])
    cn = float(pile["cn_ratio"])

    if temp > 70:
        tasks.append({
            "priority": "Tinggi",
            "title": "Balik tumpukan dan tambah air",
            "reason": f"Suhu inti {temp:.0f} °C terlalu panas (batas aman 70 °C).",
        })
    elif stage == "Termofilik" and since_turn > 7:
        tasks.append({
            "priority": "Sedang",
            "title": "Balik tumpukan",
            "reason": f"Fase termofilik; terakhir dibalik {since_turn} hari lalu.",
        })

    if moisture < 40:
        tasks.append({
            "priority": "Sedang",
            "title": "Tambah air ke ±50–60%",
            "reason": f"Kelembapan {moisture:.0f}% terlalu kering untuk dekomposisi aktif.",
        })
    elif moisture > 65:
        tasks.append({
            "priority": "Sedang",
            "title": "Tambah bahan coklat kering",
            "reason": f"Kelembapan {moisture:.0f}% terlalu basah (berisiko bau anaerob).",
        })

    if cn > 30:
        tasks.append({
            "priority": "Sedang",
            "title": "Tambah bahan hijau / kotoran ayam",
            "reason": f"Rasio C:N {cn:.0f} terlalu tinggi (target 20–30).",
        })
    elif cn < 20 and age < 14:
        tasks.append({
            "priority": "Sedang",
            "title": "Tambah bahan coklat",
            "reason": f"Rasio C:N {cn:.0f} rendah pada awal pengomposan.",
        })

    if stage == "Siap pakai":
        tasks.append({
            "priority": "Rendah",
            "title": "Siap diaplikasikan — prioritaskan blok dengan N rendah",
            "reason": f"Umur {age} hari, suhu {temp:.0f} °C, C:N {cn:.0f}.",
        })

    return tasks


def build_tasks(blocks: List[Dict[str, Any]], piles: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    order = {"Tinggi": 0, "Sedang": 1, "Rendah": 2}
    tasks: List[Dict[str, str]] = []

    for b in blocks:
        target = f"{b['code']} {b['crop']}"
        if b.get("is_anomaly") and b.get("anomaly_kind") == "sensor":
            tasks.append({
                "priority": "Tinggi",
                "target": target,
                "block_code": b["code"],
                "title": "Periksa probe sensor tanah",
                "reason": str(b.get("anomaly_note") or "Pembacaan sensor tidak wajar."),
                "kind": "sensor",
            })
        elif b.get("is_anomaly"):
            tasks.append({
                "priority": "Sedang",
                "target": target,
                "block_code": b["code"],
                "title": "Verifikasi pola sensor di lapangan",
                "reason": str(b.get("anomaly_note") or "Pola pembacaan tidak biasa."),
                "kind": "sensor",
            })

        if b.get("soil_status") == "Kritis":
            parts = []
            if float(b["ph"]) < 5.8:
                parts.append(f"pH {b['ph']:.1f}")
            if float(b["n"]) < 60:
                parts.append(f"N {b['n']:.0f}")
            if float(b["p"]) < 30:
                parts.append(f"P {b['p']:.0f}")
            if float(b["k"]) < 120:
                parts.append(f"K {b['k']:.0f}")
            tasks.append({
                "priority": "Tinggi",
                "target": target,
                "block_code": b["code"],
                "title": "Perbaiki nutrisi dan pH tanah",
                "reason": f"Status tanah Kritis ({', '.join(parts) or 'nutrisi rendah'}).",
                "kind": "soil",
            })

        if b.get("pest_risk") == "Tinggi":
            tasks.append({
                "priority": "Tinggi",
                "target": target,
                "block_code": b["code"],
                "title": f"Inspeksi risiko {b.get('pest_threat')}",
                "reason": f"Risiko OPT Tinggi (kelembapan udara {b['air_humidity']:.0f}%, basah daun {b['leaf_wetness_h']:.0f} jam).",
                "kind": "pest",
            })

        irr = irrigation_rec(b)
        if irr:
            tasks.append({
                "priority": irr["priority"],
                "target": target,
                "block_code": b["code"],
                "title": irr["title"],
                "reason": f"Kelembapan tanah {b['soil_moisture']:.0f}%.",
                "kind": "irrigation",
            })

    for p in piles:
        for t in p.get("tasks", []):
            if t["priority"] == "Rendah":
                continue
            tasks.append({
                "priority": t["priority"],
                "target": f"Kompos {p['code']}",
                "block_code": "",
                "title": t["title"],
                "reason": t["reason"],
                "kind": "compost",
            })

    tasks.sort(key=lambda x: order.get(x["priority"], 3))
    return tasks


def sustainability(
    blocks: List[Dict[str, Any]],
    piles: List[Dict[str, Any]],
    logs_month: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    total_area = sum(float(b["area_m2"]) for b in blocks)
    water_saved_l = round(total_area * 5.0 * 30.0 * 0.25)

    compost_applied_kg = 0.0
    synthetic_opt_count = 0
    bio_opt_count = 0
    for lg in logs_month:
        atype = lg.get("activity_type", "")
        inp = str(lg.get("input_name") or "")
        comp = lg.get("compliance", "")
        if (
            atype == "Pemupukan"
            and str(lg.get("unit") or "").lower() == "kg"
            and comp == "Sesuai"
            and COMPOST_INPUT_PATTERN.search(inp)
        ):
            compost_applied_kg += float(lg.get("quantity") or 0.0)
        if atype == "Pengendalian OPT":
            if comp == "Tidak sesuai":
                synthetic_opt_count += 1
            elif comp == "Sesuai":
                bio_opt_count += 1

    n_supplied_kg = compost_applied_kg * 0.015
    urea_equiv_kg = n_supplied_kg / 0.46 if n_supplied_kg > 0 else 0.0
    co2_fert_kg = n_supplied_kg * 5.0

    waste_composted_kg = sum(float(p["volume_m3"]) * 500.0 for p in piles)
    co2_waste_kg = waste_composted_kg * 0.5

    return [
        {
            "indikator": "Penghematan air irigasi",
            "nilai": water_saved_l,
            "satuan": "liter/bulan",
            "dasar": f"Luas {total_area:.0f} m² × 5 L/m²/hari × 30 hari × 25% (asumsi hemat vs jadwal siram tetap; literatur 20–40%).",
        },
        {
            "indikator": "Kompos diaplikasikan",
            "nilai": round(compost_applied_kg, 1),
            "satuan": "kg/bulan",
            "dasar": f"Log pemupukan organik bulan ini (setara ±{n_supplied_kg:.1f} kg N atau ±{urea_equiv_kg:.1f} kg urea, asumsi N kompos 1,5%).",
        },
        {
            "indikator": "Emisi pupuk sintetis dihindari",
            "nilai": round(co2_fert_kg, 1),
            "satuan": "kg CO₂e",
            "dasar": f"{n_supplied_kg:.1f} kg N organik × 5,0 kg CO₂e/kg N (asumsi faktor emisi produksi & aplikasi N sintetis).",
        },
        {
            "indikator": "Limbah organik dikomposkan",
            "nilai": round(waste_composted_kg, 0),
            "satuan": "kg",
            "dasar": f"Total volume tumpukan aktif × 500 kg/m³ (asumsi berat jenis kompos basah).",
        },
        {
            "indikator": "Emisi limbah vs TPA dihindari",
            "nilai": round(co2_waste_kg, 1),
            "satuan": "kg CO₂e",
            "dasar": f"{waste_composted_kg:.0f} kg limbah × 0,5 kg CO₂e/kg (asumsi penghindaran metana TPA).",
        },
        {
            "indikator": "Aplikasi pestisida sintetis",
            "nilai": synthetic_opt_count,
            "satuan": "kali",
            "dasar": f"Target SNI 6729: 0 kali. Aplikasi hayati/nabati tercatat bulan ini: {bio_opt_count} kali.",
        },
    ]
