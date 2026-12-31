"""Aggregations over the listings. Groups smaller than MIN_GROUP are hidden."""
import numpy as np
import pandas as pd

MIN_GROUP = 20
MAX_AGE = 20


def select(df, make=None, model=None, year_from=None, year_to=None, fuel=None, region=None):
    mask = np.ones(len(df), dtype=bool)
    for column, value in [("make", make), ("model", model), ("fuel_type", fuel), ("region", region)]:
        if value:
            mask &= (df[column] == value).to_numpy()
    if year_from:
        mask &= (df["year"] >= year_from).to_numpy()
    if year_to:
        mask &= (df["year"] <= year_to).to_numpy()
    return df[mask]


def by_group(df, column):
    stats = df.groupby(column)["price"].agg(["size", "median"])
    stats = stats[stats["size"] >= MIN_GROUP].sort_values("size", ascending=False)
    return [{"name": str(k), "count": int(r["size"]), "median_price": float(r["median"])}
            for k, r in stats.iterrows()]


def depreciation(df):
    points = []
    for age, prices in df[df["age"] <= MAX_AGE].groupby("age")["price"]:
        if len(prices) >= MIN_GROUP:
            low, mid, high = np.percentile(prices, [25, 50, 75])
            points.append({"age": int(age), "count": len(prices), "median": float(mid),
                           "p25": float(low), "p75": float(high)})
    return points


def histogram(prices: pd.Series):
    if len(prices) < MIN_GROUP:
        return []
    upper = float(prices.quantile(0.98))
    counts, edges = np.histogram(prices.clip(upper=upper), bins=24)
    return [{"from": float(a), "to": float(b), "count": int(c)}
            for a, b, c in zip(edges[:-1], edges[1:], counts)]


def mileage_bands(df):
    bands = (df["mileage"] // 25_000).clip(upper=12)
    result = []
    for band, prices in df.groupby(bands)["price"]:
        if len(prices) >= MIN_GROUP:
            result.append({"mileage": int(band) * 25_000, "count": len(prices),
                           "median": float(prices.median())})
    return result


def top_models(df, limit=10):
    stats = df.groupby(["make", "model"])["price"].agg(["size", "median"])
    stats = stats[stats["size"] >= MIN_GROUP].nlargest(limit, "size")
    return [{"make": make, "model": model, "count": int(r["size"]), "median_price": float(r["median"])}
            for (make, model), r in stats.iterrows()]


def summary(df):
    enough = len(df) >= MIN_GROUP
    return {
        "count": len(df),
        "median_price": float(df["price"].median()) if enough else None,
        "mean_price": float(df["price"].mean()) if enough else None,
        "median_mileage": float(df["mileage"].median()) if enough else None,
        "median_year": int(df["year"].median()) if enough else None,
        "histogram": histogram(df["price"]),
        "depreciation": depreciation(df),
        "mileage_bands": mileage_bands(df),
        "top_models": top_models(df),
        "by_make": by_group(df, "make")[:12],
        "by_fuel": by_group(df, "fuel_type"),
        "by_gearbox": by_group(df, "gearbox"),
        "by_region": by_group(df, "region"),
    }
