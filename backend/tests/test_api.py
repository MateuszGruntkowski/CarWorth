"""Run after `python train.py`."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
CAR = {"make": "skoda", "model": "octavia", "year": 2019, "mileage": 120000, "engine_power": 150,
       "engine_capacity": 1968, "fuel_type": "diesel", "gearbox": "automatic"}


def test_valuation_returns_ordered_range():
    body = client.post("/api/valuation", json=CAR).json()
    assert 0 < body["low"] <= body["price"] <= body["high"]
    assert body["similar"]


def test_asking_price_verdict():
    assert client.post("/api/valuation", json={**CAR, "asking_price": 1000}).json()["verdict"] == "below"
    assert client.post("/api/valuation", json={**CAR, "asking_price": 10**6}).json()["verdict"] == "above"


def test_unknown_model_is_404():
    assert client.post("/api/valuation", json={**CAR, "model": "nope"}).status_code == 404


def test_small_groups_are_hidden():
    body = client.get("/api/market", params={"make": "skoda", "model": "octavia"}).json()
    assert body["count"] > 0
    assert all(point["count"] >= 20 for point in body["depreciation"])
    empty = client.get("/api/market", params={"make": "nope"}).json()
    assert empty["count"] == 0 and empty["median_price"] is None


def test_similar_cars_and_explanation():
    body = client.post("/api/valuation", json=CAR).json()
    assert body["similar_count"] >= 20
    assert sum(b["count"] for b in body["similar_histogram"]) == body["similar_count"]
    total = body["explanation"]["starting_price"] + 1
    for factor in body["explanation"]["factors"]:
        total *= 1 + factor["effect_pct"] / 100
    assert abs(total - 1 - body["price"]) < 1


def test_listings_filter_sort_and_page():
    params = {"make": "skoda", "model": "octavia", "price_to": 50000, "sort": "price", "order": "desc"}
    body = client.get("/api/listings", params=params).json()
    prices = [row["price"] for row in body["rows"]]
    assert prices == sorted(prices, reverse=True) and max(prices) <= 50000
    second = client.get("/api/listings", params={**params, "page": 2}).json()
    assert second["total"] == body["total"]
    assert "city" not in body["rows"][0]


def test_rejects_unrealistic_power():
    response = client.post("/api/valuation", json={**CAR, "engine_power": 1000})
    assert response.status_code == 422
    assert "HP" in response.json()["detail"]


def test_flags_combination_without_listings():
    data = client.post("/api/valuation", json={**CAR, "year": 1995, "fuel_type": "electric"}).json()
    assert data["support"] == 0
