"""Filtering, sorting and paging of raw listings."""
PAGE_SIZE = 25
SAMPLE_SIZE = 700
COLUMNS = ["make", "model", "year", "mileage", "engine_power", "fuel_type", "gearbox", "region", "price"]


def rows(df):
    subset = df[COLUMNS].astype(object)
    return subset.where(subset.notna(), None).to_dict("records")


def search(df, **filters):
    exact = {"make": "make", "model": "model", "fuel": "fuel_type", "gearbox": "gearbox",
             "body": "body_type", "region": "region"}
    for name, column in exact.items():
        if filters.get(name):
            df = df[df[column] == filters[name]]
    for name, column in [("year_from", "year"), ("price_from", "price")]:
        if filters.get(name) is not None:
            df = df[df[column] >= filters[name]]
    for name, column in [("year_to", "year"), ("price_to", "price"), ("mileage_to", "mileage")]:
        if filters.get(name) is not None:
            df = df[df[column] <= filters[name]]
    return df


def page(df, sort, order, number):
    ordered = df.sort_values(sort, ascending=order == "asc", kind="stable")
    start = (number - 1) * PAGE_SIZE
    sample = df.sample(min(len(df), SAMPLE_SIZE), random_state=0)
    return {
        "total": len(df),
        "page_size": PAGE_SIZE,
        "rows": rows(ordered.iloc[start:start + PAGE_SIZE]),
        "sample": sample[["mileage", "year", "price"]].to_dict("records"),
    }
