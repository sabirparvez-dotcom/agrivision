from fastapi.testclient import TestClient
from main import app

c = TestClient(app)


def test_health():
    assert c.get("/api/health").json()["status"] == "ok"


def test_analyze_contract():
    r = c.post("/api/analyze", json={"images": [{"id": "a", "name": "IMG_1.JPG", "crop": "tomato"}, {"id": "b", "name": "IMG_2.JPG", "crop": "okra"}]})
    assert r.status_code == 200
    out = r.json()
    assert [x["imageId"] for x in out] == ["a", "b"]
    for res in out:
        assert len(res["detections"]) <= 3
        for d in res["detections"]:
            assert 0.78 <= d["confidence"] <= 0.97
            assert len(d["bbox"]) == 4


def test_spray_rules():
    assert c.post("/api/spray-safety", json={"windKmh": 6, "rainProb6h": 10, "tempC": 26, "humidity": 60}).json()["level"] == "safe"
    assert c.post("/api/spray-safety", json={"windKmh": 12, "rainProb6h": 10, "tempC": 26, "humidity": 60}).json()["level"] == "caution"
    assert c.post("/api/spray-safety", json={"windKmh": 6, "rainProb6h": 60, "tempC": 26, "humidity": 60}).json()["level"] == "unsafe"


def test_weather_falls_back():
    w = c.get("/api/weather", params={"lat": 25.27, "lng": 85.58}).json()
    assert w["source"] in ("live", "mock") and "windKmh" in w
