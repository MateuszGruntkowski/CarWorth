"""Container entry point: make sure usable models exist, then start the API."""
import os
import warnings

import joblib
from sklearn.exceptions import InconsistentVersionWarning

import train
from app.data import MODEL_DIR

# A model saved by another scikit-learn version may load and still predict wrongly.
warnings.filterwarnings("error", category=InconsistentVersionWarning)

trained = MODEL_DIR / "models.joblib"
notebook = MODEL_DIR / "best_model.joblib"


def usable() -> bool:
    if not trained.exists():
        return False
    if notebook.exists() and notebook.stat().st_mtime > trained.stat().st_mtime:
        return False  # the notebook model was replaced after the last training
    try:
        joblib.load(trained)
        return True
    except Exception as error:
        print(f"Cannot use {trained.name}: {error}")
        return False


if not usable():
    print("Training models. This takes a few minutes.", flush=True)
    try:
        train.main()
    except (Exception, SystemExit) as error:
        if not notebook.exists():
            raise
        print(f"\nWARNING: best_model.joblib cannot be used: {error}\nTraining a new price model instead.\n", flush=True)
        train.main(use_notebook_model=False)

os.execvp("uvicorn", ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"])
