"""Train the price model and the two quantile models used for the price range.

If models/best_model.joblib (saved by the notebook) exists, it is used as the price model
and only the two quantile models are trained.
"""
import json
import warnings

import joblib
import numpy as np
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler, TargetEncoder

from app.data import CATEGORICAL, FEATURES, MODEL_DIR, load_listings, model_frame

SEED = 42
HIGH_CARDINALITY = ["make", "model", "version"]
# Best parameters found by RandomizedSearchCV in the notebook.
PARAMS = dict(learning_rate=0.03, max_leaf_nodes=255, min_samples_leaf=100, l2_regularization=1.0)

warnings.filterwarnings("ignore", message=".*TargetEncoder.*", category=FutureWarning)


def build(**extra):
    numeric = [c for c in FEATURES if c not in CATEGORICAL]
    low = [c for c in CATEGORICAL if c not in HIGH_CARDINALITY]

    def missing():
        return SimpleImputer(strategy="constant", fill_value="missing")

    prep = ColumnTransformer([
        ("num", Pipeline([("impute", SimpleImputer(strategy="median", add_indicator=True)),
                          ("scale", StandardScaler())]), numeric),
        ("high", Pipeline([("impute", missing()),
                           ("encode", TargetEncoder(target_type="continuous", random_state=SEED)),
                           ("scale", StandardScaler())]), HIGH_CARDINALITY),
        ("low", Pipeline([("impute", missing()),
                          ("encode", OneHotEncoder(handle_unknown="infrequent_if_exist",
                                                   min_frequency=20))]), low),
    ], sparse_threshold=0)
    model = HistGradientBoostingRegressor(max_iter=1000, early_stopping=True,
                                          random_state=SEED, **PARAMS, **extra)
    return TransformedTargetRegressor(Pipeline([("prep", prep), ("model", model)]),
                                      func=np.log1p, inverse_func=np.expm1)


def load_notebook_model():
    path = MODEL_DIR / "best_model.joblib"
    if not path.exists():
        return None
    model = joblib.load(path)
    # The explanation (SHAP) in the app needs a tree model of this kind.
    if not isinstance(model.regressor_["model"], HistGradientBoostingRegressor):
        raise SystemExit(f"{path} is not a HistGradientBoosting model. Remove it to train a new one.")
    print(f"Using the price model from {path}")
    return model


def main(use_notebook_model=True):
    df = load_listings()
    X, y = model_frame(df), df["price"]
    X_train_full, X_test, y_train_full, y_test = train_test_split(X, y, test_size=0.2, random_state=SEED)
    X_train, _, y_train, _ = train_test_split(X_train_full, y_train_full, test_size=0.1, random_state=SEED)

    models = {"price": build(), "low": build(loss="quantile", quantile=0.1),
              "high": build(loss="quantile", quantile=0.9)}
    notebook_model = load_notebook_model() if use_notebook_model else None
    if notebook_model is not None:
        models["price"] = notebook_model
    for name, model in models.items():
        if model is notebook_model:
            continue
        print(f"Training: {name}")
        model.fit(X_train, y_train)

    pred = models["price"].predict(X_test)
    covered = (y_test >= models["low"].predict(X_test)) & (y_test <= models["high"].predict(X_test))
    metrics = {
        "mae": float(mean_absolute_error(y_test, pred)),
        "median_error_pct": float(np.median(np.abs(pred - y_test) / y_test) * 100),
        "r2": float(r2_score(y_test, pred)),
        "range_coverage_pct": float(covered.mean() * 100),
        "test_listings": len(y_test),
    }
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(models, MODEL_DIR / "models.joblib", compress=3)
    (MODEL_DIR / "metrics.json").write_text(json.dumps(metrics, indent=2))
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
