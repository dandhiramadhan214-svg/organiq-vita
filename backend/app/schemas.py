from __future__ import annotations

from typing import Literal, Optional
from pydantic import BaseModel, Field

CropType = Literal["Selada", "Pakcoy", "Bayam", "Kangkung", "Tomat", "Cabai Rawit", "Wortel", "Brokoli"]
OrganicStatus = Literal["Organik", "Masa konversi"]
ActivityType = Literal["Olah Tanah", "Penanaman", "Pemupukan", "Pengendalian OPT", "Penyiraman", "Panen"]


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=120)
    password: str = Field(..., min_length=1, max_length=120)


class BlockCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=16)
    crop: CropType
    area_m2: float = Field(..., gt=0, le=50000)
    planted_on: str
    organic_status: OrganicStatus = "Organik"
    conversion_started_on: Optional[str] = None
    map_x: Optional[float] = None
    map_y: Optional[float] = None
    map_w: Optional[float] = None
    map_h: Optional[float] = None


class BlockUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=1, max_length=16)
    crop: Optional[CropType] = None
    area_m2: Optional[float] = Field(None, gt=0, le=50000)
    planted_on: Optional[str] = None
    organic_status: Optional[OrganicStatus] = None
    conversion_started_on: Optional[str] = None
    map_x: Optional[float] = None
    map_y: Optional[float] = None
    map_w: Optional[float] = None
    map_h: Optional[float] = None


class ReadingCreate(BaseModel):
    recorded_at: Optional[str] = None
    soil_moisture: float = Field(..., ge=0, le=100)
    soil_temp: float = Field(..., ge=-5, le=60)
    air_temp: float = Field(..., ge=0, le=50)
    air_humidity: float = Field(..., ge=0, le=100)
    ph: float = Field(..., ge=2.0, le=11.0)
    ec: float = Field(..., ge=0.0, le=10.0)
    n: float = Field(..., ge=0, le=500)
    p: float = Field(..., ge=0, le=300)
    k: float = Field(..., ge=0, le=600)
    leaf_wetness_h: float = Field(4.0, ge=0, le=24)
    rain_7d: float = Field(20.0, ge=0, le=500)


class PileCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=16)
    materials: str = Field(..., min_length=2, max_length=240)
    started_on: str
    volume_m3: float = Field(..., gt=0, le=100)
    core_temp: float = Field(28.0, ge=10, le=90)
    moisture: float = Field(55.0, ge=0, le=100)
    cn_ratio: float = Field(26.0, ge=5, le=80)


class PileUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=1, max_length=16)
    materials: Optional[str] = None
    started_on: Optional[str] = None
    volume_m3: Optional[float] = Field(None, gt=0, le=100)
    last_turned_on: Optional[str] = None
    core_temp: Optional[float] = Field(None, ge=10, le=90)
    moisture: Optional[float] = Field(None, ge=0, le=100)
    cn_ratio: Optional[float] = Field(None, ge=5, le=80)


class CompostReadingCreate(BaseModel):
    recorded_on: Optional[str] = None
    core_temp: float = Field(..., ge=10, le=95)
    moisture: float = Field(..., ge=0, le=100)
    turned: bool = False


class LogCreate(BaseModel):
    date: str
    block_id: Optional[int] = None
    activity_type: ActivityType
    input_name: str = ""
    quantity: float = Field(0, ge=0)
    unit: str = ""
    notes: str = ""


class LogUpdate(BaseModel):
    date: Optional[str] = None
    block_id: Optional[int] = None
    activity_type: Optional[ActivityType] = None
    input_name: Optional[str] = None
    quantity: Optional[float] = Field(None, ge=0)
    unit: Optional[str] = None
    notes: Optional[str] = None


class AiPredictRequest(BaseModel):
    location_name: str = Field("Titik pilihan", max_length=120)
    crop: CropType = "Tomat"
    area_m2: float = Field(100.0, gt=0, le=50000)
    soil_moisture: float = Field(60.0, ge=0, le=100)
    soil_temp: float = Field(21.0, ge=-5, le=60)
    air_temp: float = Field(23.0, ge=0, le=50)
    air_humidity: float = Field(78.0, ge=0, le=100)
    ph: float = Field(6.4, ge=2.0, le=11.0)
    ec: float = Field(1.0, ge=0.0, le=10.0)
    n: float = Field(65.0, ge=0, le=500)
    p: float = Field(32.0, ge=0, le=300)
    k: float = Field(140.0, ge=0, le=600)
    leaf_wetness_h: float = Field(5.0, ge=0, le=24)
    rain_7d: float = Field(25.0, ge=0, le=500)
