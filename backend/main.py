"""AgriVision optional backend (FastAPI). Same contract as the frontend's mock services, so a real model can be dropped in.

Run:  pip install -r requirements.txt && uvicorn main:app --port 8000
Then: Settings → Advanced → "Use real AI API" with base URL http://localhost:8000/api

Endpoints
  GET  /api/health                     liveness
  POST /api/analyze                    {images:[{id,name,crop}]} → DetectionResult[]   ← replace `analyze_image` with your model
  POST /api/spray-safety               {windKmh,rainProb6h,tempC,humidity} → {level, reasons}
  GET  /api/weather?lat=&lng=          live Open-Meteo, falls back to mock weather when unreachable
"""
from __future__ import annotations

import hashlib
import random
from typing import Literal

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

Crop = Literal["tomato", "potato", "cauliflower", "brinjal", "okra", "chilli", "paddy", "wheat"]
CROP_PROBLEMS: dict[str, list[str]] = {
    "tomato": ["early_blight", "late_blight", "leaf_curl", "fruit_borer", "aphids"],
    "potato": ["late_blight", "early_blight", "aphids"],
    "brinjal": ["shoot_fruit_borer", "aphids"],
    "okra": ["yellow_vein_mosaic", "aphids"],
    "cauliflower": ["black_rot", "diamondback_moth"],
    "chilli": ["leaf_curl", "aphids", "nitrogen_deficiency"],
    "paddy": ["nitrogen_deficiency"],
    "wheat": ["nitrogen_deficiency", "aphids"],
}

app = FastAPI(title="AgriVision API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://localhost:4173", "http://127.0.0.1:5173", "http://127.0.0.1:4173"], allow_methods=["*"], allow_headers=["*"])


class ImageIn(BaseModel):
    id: str
    name: str
    crop: Crop


class AnalyzeIn(BaseModel):
    images: list[ImageIn]


class Detection(BaseModel):
    id: str
    imageId: str
    imageUrl: str = ""
    bbox: tuple[float, float, float, float]
    crop: str
    problem: str
    confidence: float
    severity: Literal["low", "medium", "high"]
    zoneLabel: str = "—"
    areaM2: float = 0


class DetectionResult(BaseModel):
    imageId: str
    detections: list[Detection]
    healthy: bool
    ms: int


def analyze_image(img: ImageIn) -> DetectionResult:
    """Mock inference (deterministic per file name). Replace with your model: load the image, run it, return boxes."""
    rnd = random.Random(int(hashlib.sha256((img.id + img.name).encode()).hexdigest(), 16) % 2**32)
    dets: list[Detection] = []
    for k in range(rnd.choice([0, 1, 1, 2, 3])):
        w, h = rnd.uniform(0.12, 0.3), rnd.uniform(0.12, 0.3)
        area = w * h
        dets.append(Detection(
            id=f"{img.id}-{k}", imageId=img.id, bbox=(rnd.uniform(0.05, 0.95 - w), rnd.uniform(0.05, 0.95 - h), w, h), crop=img.crop,
            problem=rnd.choice(CROP_PROBLEMS[img.crop]), confidence=round(rnd.uniform(0.78, 0.97), 2),
            severity="high" if area > 0.06 else "medium" if area > 0.025 else "low",
        ))
    return DetectionResult(imageId=img.id, detections=dets, healthy=not dets, ms=0)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "model": "mock-v1"}


@app.post("/api/analyze", response_model=list[DetectionResult])
def analyze(body: AnalyzeIn) -> list[DetectionResult]:
    return [analyze_image(i) for i in body.images]


class WeatherIn(BaseModel):
    windKmh: float
    rainProb6h: float
    tempC: float
    humidity: float


TH = {"unsafeRain": 50, "unsafeWind": 15, "unsafeTemp": 35, "cautionRain": 30, "cautionWind": 10, "cautionTemp": 30, "cautionHumidity": 40}


@app.post("/api/spray-safety")
def spray_safety(w: WeatherIn) -> dict:
    """Same rules as the app (general guidance – follow the product label and local agri advice)."""
    unsafe, caution = [], []
    if w.rainProb6h >= TH["unsafeRain"]: unsafe.append("rain")
    elif w.rainProb6h >= TH["cautionRain"]: caution.append("rain")
    if w.windKmh > TH["unsafeWind"]: unsafe.append("wind")
    elif w.windKmh >= TH["cautionWind"]: caution.append("wind")
    if w.tempC > TH["unsafeTemp"]: unsafe.append("temperature")
    elif w.tempC >= TH["cautionTemp"]: caution.append("temperature")
    if w.humidity < TH["cautionHumidity"]: caution.append("humidity")
    level = "unsafe" if unsafe else "caution" if caution else "safe"
    return {"level": level, "reasons": unsafe + caution}


@app.get("/api/weather")
def weather(lat: float, lng: float) -> dict:
    url = ("https://api.open-meteo.com/v1/forecast"
           f"?latitude={lat}&longitude={lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m"
           "&hourly=precipitation_probability&forecast_hours=6&wind_speed_unit=kmh")
    try:
        d = httpx.get(url, timeout=5).json()
        c = d["current"]
        return {"windKmh": c["wind_speed_10m"], "gustKmh": c["wind_gusts_10m"], "rainProb6h": max(d["hourly"]["precipitation_probability"] or [0]),
                "tempC": c["temperature_2m"], "humidity": c["relative_humidity_2m"], "source": "live"}
    except Exception:  # offline / blocked: deterministic mock so demos never break
        return {"windKmh": 6, "gustKmh": 10, "rainProb6h": 10, "tempC": 26, "humidity": 62, "source": "mock"}
