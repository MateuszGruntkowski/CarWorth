import json
from functools import lru_cache
from typing import Literal

import joblib
import numpy as np
import pandas as pd
import shap
from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field

from app import explorer, market
from app.data import FEATURES, MODEL_DIR, REFERENCE_YEAR, add_features, load_listings, model_frame
from app.explain import explain
from app.similar import find_similar

app = FastAPI(title="Car value API")


@lru_cache
def listings() -> pd.DataFrame:
    return load_listings()


@lru_cache
def models():
    path = MODEL_DIR / "models.joblib"
    if not path.exists():
        raise HTTPException(503, "Model not found. Run `python train.py` in the backend folder.")
    return joblib.load(path)


@lru_cache
def explainer():
    return shap.TreeExplainer(models()["price"].regressor_["model"])


class Car(BaseModel):
    make: str
    model: str
    year: int = Field(ge=1980, le=REFERENCE_YEAR)
    mileage: int = Field(ge=100, le=1_000_000)
    engine_power: int = Field(ge=30, le=1000)
    engine_capacity: int | None = Field(None, ge=0, le=8500)
    fuel_type: str
    gearbox: Literal["manual", "automatic"]
    body_type: str | None = None
    transmission: str | None = None
    region: str | None = None
    damaged: Literal["yes", "no"] | None = None
    no_accident: Literal["yes", "no"] | None = None
    asking_price: int | None = Field(None, gt=0)


@app.get("/api/options")
def options():
    df = listings()
    counts = df.groupby(["make", "model"]).size()
    makes = {}
    for (make, model), count in counts.items():
        makes.setdefault(make, []).append({"name": model, "count": int(count)})
    metrics_path = MODEL_DIR / "metrics.json"
    values = {key: df[column].value_counts().index.tolist() for key, column in [
        ("fuel_types", "fuel_type"), ("body_types", "body_type"),
        ("transmissions", "transmission"), ("regions", "region")]}
    return {
        "makes": makes,
        **values,
        "total_listings": len(df),
        "reference_year": REFERENCE_YEAR,
        "metrics": json.loads(metrics_path.read_text()) if metrics_path.exists() else None,
    }


@app.get("/api/defaults")
def defaults(make: str, model: str, year: int | None = None):
    """Most typical specification of a model, used to prefill the form."""
    df = market.select(listings(), make=make, model=model)
    if df.empty:
        raise HTTPException(404, "No listings for this model.")
    if year:
        near = df[df["year"].between(year - 1, year + 1)]
        df = near if len(near) >= 5 else df

    def mode(column):
        values = df[column].mode()
        return None if values.empty else values.iloc[0]

    def number(column):
        value = mode(column)
        return None if value is None else int(value)

    return {
        "engine_power": number("engine_power"), "engine_capacity": number("engine_capacity"),
        "fuel_type": mode("fuel_type"), "gearbox": mode("gearbox"),
        "body_type": mode("body_type"), "transmission": mode("transmission"),
    }


def check_power(same_model: pd.DataFrame, car: Car):
    """Reject an engine power that (almost) no listing of this model comes close to."""
    power = same_model["engine_power"].dropna()
    close = power.between(car.engine_power * 0.9, car.engine_power * 1.1).sum()
    if power.empty or close >= min(3, len(power)):
        return
    low, high = power.quantile([0.01, 0.99])
    raise HTTPException(422, f"No listings of this model with about {car.engine_power} HP. "
                             f"Most have {low:.0f} to {high:.0f} HP.")


def count_support(same_model: pd.DataFrame, car: Car) -> int:
    """Listings with the same fuel and gearbox from about the same years."""
    return int(((same_model["fuel_type"] == car.fuel_type) & (same_model["gearbox"] == car.gearbox)
                & same_model["year"].between(car.year - 2, car.year + 2)).sum())


@app.post("/api/valuation")
def valuation(car: Car):
    df = listings()
    same_model = market.select(df, make=car.make, model=car.model)
    if same_model.empty:
        raise HTTPException(404, "No listings for this model.")
    check_power(same_model, car)

    row = car.model_dump(exclude={"asking_price"})
    row = {key: np.nan if value is None else value for key, value in row.items()}
    # Fields the form does not ask for get the typical value of this model; left empty,
    # they would tell the model that the seller withheld them.
    typical = same_model[same_model["year"].between(car.year - 1, car.year + 1)]
    typical = typical if len(typical) >= market.MIN_GROUP else same_model
    for column in ["nr_seats", "urban_consumption", "extra_urban_consumption"]:
        row[column] = typical[column].median()
    row["rhd"], row["registered"] = "no", "yes"
    frame = add_features(pd.DataFrame([row]))
    for column in FEATURES:
        if column not in frame:
            frame[column] = np.nan
    X = model_frame(frame)

    estimate = {name: float(model.predict(X)[0]) for name, model in models().items()}
    # Separately trained quantile models can cross the point estimate.
    low = min(estimate["low"], estimate["price"])
    high = max(estimate["high"], estimate["price"])

    verdict = None
    if car.asking_price:
        verdict = "below" if car.asking_price < low else "above" if car.asking_price > high else "within"

    similar, rule = find_similar(df, car.make, car.model, car.year, car.mileage,
                                 car.fuel_type, car.gearbox, car.engine_power)
    nearest = similar.assign(distance=(similar["mileage"] - car.mileage).abs()
                             + 20_000 * (similar["year"] - car.year).abs()).nsmallest(8, "distance")

    same_year = similar[similar["year"] == car.year]
    return {
        "price": estimate["price"], "low": low, "high": high, "verdict": verdict,
        "model_listings": len(same_model),
        "support": count_support(same_model, car),
        "similar_rule": rule,
        "similar_count": len(similar),
        "same_year_count": len(same_year),
        "same_year_median": float(same_year["price"].median()) if len(same_year) >= 10 else None,
        "similar_median": float(similar["price"].median()) if len(similar) >= market.MIN_GROUP else None,
        "similar_histogram": market.histogram(similar["price"]),
        "similar": explorer.rows(nearest),
        "explanation": explain(models()["price"], explainer(), X),
    }


@app.get("/api/listings")
def listing_search(
    make: str | None = None, model: str | None = None, fuel: str | None = None,
    gearbox: str | None = None, body: str | None = None, region: str | None = None,
    year_from: int | None = None, year_to: int | None = None,
    price_from: int | None = None, price_to: int | None = None,
    mileage_to: int | None = None,
    sort: Literal["price", "year", "mileage"] = "price",
    order: Literal["asc", "desc"] = "asc",
    page: int = Query(1, ge=1),
):
    df = explorer.search(listings(), make=make, model=model, fuel=fuel, gearbox=gearbox, body=body,
                         region=region, year_from=year_from, year_to=year_to,
                         price_from=price_from, price_to=price_to, mileage_to=mileage_to)
    return explorer.page(df, sort, order, page)


@app.get("/api/market")
def market_summary(make: str | None = None, model: str | None = None, year_from: int | None = None,
                   year_to: int | None = None, fuel: str | None = None, region: str | None = None):
    return market.summary(market.select(listings(), make, model, year_from, year_to, fuel, region))


@app.get("/api/depreciation")
def compare(car: list[str] = Query(max_length=3), fuel: str | None = None, region: str | None = None):
    """Each `car` is written as make:model."""
    result = []
    for item in car:
        make, _, model = item.partition(":")
        df = market.select(listings(), make=make, model=model, fuel=fuel, region=region)
        result.append({"car": item, "points": market.depreciation(df)})
    return result
