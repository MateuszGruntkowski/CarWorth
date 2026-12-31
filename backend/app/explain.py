"""SHAP explanation of one prediction, grouped back to the original car features."""
import numpy as np
import shap

from app.data import CATEGORICAL

GROUPS = {
    "age": "Age", "mileage": "Mileage", "km_per_year": "Mileage", "engine_power": "Power",
    "engine_capacity": "Engine size", "make": "Make", "model": "Model", "version": "Trim",
    "fuel_type": "Fuel", "gearbox": "Gearbox", "transmission": "Drive", "body_type": "Body type",
    "region": "Region", "no_accident": "Accident history", "damaged": "Damage",
    "country_origin": "Country of origin", "color": "Colour",
}


def source_column(feature: str) -> str:
    prefix, name = feature.split("__", 1)
    name = name.removeprefix("missingindicator_")
    if prefix == "low":
        return next(c for c in CATEGORICAL if name.startswith(c + "_"))
    return name


def explain(model, explainer: shap.TreeExplainer, X, top=6):
    """The model predicts log(1 + price), so contributions act as multipliers on the price."""
    prep = model.regressor_["prep"]
    values = explainer.shap_values(prep.transform(X))[0]

    totals = {}
    for feature, value in zip(prep.get_feature_names_out(), values):
        group = GROUPS.get(source_column(feature), "Other details")
        totals[group] = totals.get(group, 0.0) + float(value)

    other = totals.pop("Other details", 0.0)
    ranked = sorted(totals.items(), key=lambda item: abs(item[1]), reverse=True)
    other += sum(value for _, value in ranked[top:])
    factors = [*ranked[:top], ("Everything else", other)]
    return {
        "starting_price": float(np.expm1(np.ravel(explainer.expected_value)[0])),
        "factors": [{"name": name, "effect_pct": float(np.expm1(value) * 100)} for name, value in factors],
    }
