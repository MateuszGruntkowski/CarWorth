"""The one definition of "similar cars" used by the whole app."""
MIN_SIMILAR = 20


def find_similar(df, make, model, year, mileage, fuel_type, gearbox, engine_power):
    """Start strict and relax the rules until there are enough listings."""
    base = df[(df["make"] == make) & (df["model"] == model) & (df["fuel_type"] == fuel_type)]
    margin = max(30_000, 0.3 * mileage)
    near_mileage = (base["mileage"] - mileage).abs() <= margin
    near_year = (base["year"] - year).abs() <= 1
    same_gearbox = base["gearbox"] == gearbox
    near_power = (base["engine_power"] - engine_power).abs() <= 0.15 * engine_power
    mileage_text = f"mileage within {int(round(margin, -3)):,} km".replace(",", " ")

    steps = [
        (near_year & near_mileage & same_gearbox & near_power,
         f"same fuel and gearbox, power ±15%, year ±1, {mileage_text}"),
        (near_year & near_mileage & same_gearbox, f"same fuel and gearbox, year ±1, {mileage_text}, any power"),
        (near_year & same_gearbox, "same fuel and gearbox, year ±1, any mileage"),
        ((base["year"] - year).abs() <= 2, "same fuel, year ±2, any gearbox and mileage"),
    ]
    for mask, rule in steps:
        if mask.sum() >= MIN_SIMILAR:
            break
    return base[mask], rule
