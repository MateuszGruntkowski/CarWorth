# CarWorth

Used car price estimation and market analysis for Poland. Four views:

- **Dashboard:** key figures, price distribution, price by age and mileage, popular models, makes, fuel, gearbox and region.
- **Valuation:** estimated asking price and typical range, rating of an asking price, what shaped the estimate (SHAP), prices of similar cars.
- **Explorer:** filterable and sortable listings with server-side pagination, price against mileage and year, median price by car age.
- **Compare:** two or three cars side by side.

Stack: FastAPI, scikit-learn, React, TypeScript, Tailwind CSS, Recharts, Docker.

![Dashboard](docs/dashboard.png)

![Valuation](docs/valuation.png)

## Layout

```
car_price_prediction.ipynb   analysis and model comparison
car_dataset.csv              data (not in git)
models/                      trained models used by the app
backend/                     FastAPI
frontend/                    React
docker-compose.yml
```

## Data

[karoljarzabek0/car_dataset_EDA](https://github.com/karoljarzabek0/car_dataset_EDA), listings collected in March 2025.
The author permits **educational use only**, so the data is not part of this repository.
Unpack `dataset.zip` and put `car_dataset.csv` in the repository root.

## Run with Docker

```bash
docker compose up --build
```

Open http://localhost:8080. Stop with `Ctrl+C`. The dataset is needed even though the models are committed,
because the app also shows market statistics and listings. If `models/models.joblib` is missing or cannot
be loaded, the first start trains new models, which takes several minutes.

## Run without Docker

Requires Python 3.11+ and Node.js 20.19+ or 22.12+.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python train.py                  # only needed if models/models.joblib is missing
uvicorn app.main:app --reload    # http://localhost:8000/docs
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

Tests (after training): `cd backend && pytest`

## Trained models in the repository

`models/models.joblib` (price, low and high models with their preprocessing) and `models/metrics.json`
are committed, so a fresh clone starts without training. They are created by the last cell of the
notebook or by `backend/train.py`. A saved model has to be loaded with the scikit-learn version that
created it, which is why the version is pinned in `backend/requirements.txt`. With Docker, another version
can be set in a `.env` file, for example `SKLEARN_VERSION=1.9.1`.

## Input checks

An engine power that no listing of the model comes close to is rejected. If no listings match the fuel,
gearbox and year, the app warns instead of presenting the estimate as reliable.

## Model

`HistGradientBoostingRegressor` on the log price, with hyperparameters found by randomized search.
Test set of 38,491 listings:

| Model (tuned where applicable) | MAE | Median error | R² |
|---|---|---|---|
| HistGradientBoosting | 8,272 PLN | 8.9% | 0.931 |
| Random Forest | 8,773 PLN | 9.2% | 0.920 |
| Neural network (PyTorch MLP, not tuned) | 10,108 PLN | 11.4% | 0.911 |

The application uses the first one:

| Metric | Value |
|---|---|
| MAE | 8,272 PLN |
| Median absolute percentage error | 8.9% |
| R² | 0.931 |
| Price range coverage | 73% |

The price range comes from two quantile models (10% and 90%). Its nominal coverage is 80%,
but on test data it is 73%, so the range is somewhat too narrow.

## Explanation and similar cars

The explanation uses SHAP values. The model predicts the log of the price, so each contribution is shown as a percentage.
It describes how the model reasons, not what causes prices.

"Similar cars" means the same make, model and fuel, the same gearbox, power within 15%, year ±1 and comparable mileage.
If fewer than 20 listings match, the conditions are relaxed step by step, and the app shows which rule was used.

Fields the form does not ask for (seats, fuel consumption) are filled with typical values for the model and year.

## Limitations

- Asking prices, not sale prices.
- A single snapshot, so there are no price trends over time.
- Equipment, photos and service history are not taken into account.
- The data contains some implausible prices, which are visible when sorting from the cheapest.
