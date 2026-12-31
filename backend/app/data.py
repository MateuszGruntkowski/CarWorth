"""Data loading and cleaning. Mirrors the rules used in the notebook."""
from pathlib import Path

import numpy as np
import pandas as pd

# The dataset and models live in the repository root, next to the notebook.
ROOT = Path(__file__).resolve().parents[2]
CSV_PATH = ROOT / "car_dataset.csv"
MODEL_DIR = ROOT / "models"
REFERENCE_YEAR = 2025

CATEGORICAL = ["make", "model", "version", "damaged", "country_origin", "fuel_type", "gearbox",
               "transmission", "body_type", "color", "region", "rhd", "registered", "no_accident"]
FEATURES = ["make", "model", "version", "damaged", "country_origin", "mileage", "engine_capacity",
            "engine_power", "fuel_type", "gearbox", "transmission", "urban_consumption",
            "extra_urban_consumption", "body_type", "nr_seats", "color", "region", "rhd",
            "registered", "no_accident", "age", "km_per_year"]


def load_listings(path: Path = CSV_PATH) -> pd.DataFrame:
    if not path.exists():
        raise FileNotFoundError(f"Missing {path}. Put car_dataset.csv in the repository root.")
    df = pd.read_csv(path, low_memory=False).drop_duplicates(subset="id")
    df = df.drop_duplicates(subset=["make", "model", "version", "year", "mileage",
                                    "engine_power", "price", "city"])
    mask = (
        df["price"].between(1_000, 1_500_000)
        & df["year"].between(1980, REFERENCE_YEAR)
        & df["mileage"].between(100, 1_000_000)
        & (df["engine_power"].isna() | df["engine_power"].between(30, 1_000))
        & (df["engine_capacity"].isna() | df["engine_capacity"].between(500, 8_500))
    )
    df = df[mask].drop(columns=["id", "title", "is_imported", "n_parameters", "city"])
    df.loc[(df["fuel_type"] == "electric") & df["engine_capacity"].isna(), "engine_capacity"] = 0
    for col in ["damaged", "no_accident", "registered", "rhd"]:
        df[col] = df[col].map({1: "yes", 0: "no"})
    voivodeships = df["region"].value_counts().head(16).index
    df.loc[~df["region"].isin(voivodeships), "region"] = "other"
    return add_features(df)


def add_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["age"] = REFERENCE_YEAR - df["year"]
    df["km_per_year"] = df["mileage"] / (df["age"] + 1)
    return df


def model_frame(df: pd.DataFrame) -> pd.DataFrame:
    return df[FEATURES].astype({c: object for c in CATEGORICAL}).fillna(value=np.nan)
