"""CropMining FastAPI Backend.

Loads Crop_recommendation.csv on startup and fits GaussianNB(var_smoothing=1e-11)
on all 7 features (N, P, K, temperature, humidity, ph, rainfall), matching
the original legacy_streamlit/app.py logic.

If Crop_recommendation.csv is not present (e.g. in a git-deployed serverless
environment where .csv is gitignored), falls back to backend/model_snapshot.json
containing the exact fitted GaussianNB parameters and feature metadata.
"""
from __future__ import annotations

from contextlib import asynccontextmanager
import json
from pathlib import Path
from typing import Any

import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.naive_bayes import GaussianNB
from sklearn.preprocessing import LabelEncoder

FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
FEATURE_LABELS = {
    "N": "Nitrogen (N)",
    "P": "Phosphorus (P)",
    "K": "Potassium (K)",
    "temperature": "Temperature (°C)",
    "humidity": "Humidity (%)",
    "ph": "Soil pH",
    "rainfall": "Rainfall (mm)",
}


def resolve_dataset_path() -> Path | None:
    """Locate Crop_recommendation.csv without modifying it."""
    root = Path(__file__).resolve().parent.parent
    candidates = [
        Path(__file__).resolve().parent / "Crop_recommendation.csv",
        root / "data" / "Crop_recommendation.csv",
        root / "app" / "Crop_recommendation.csv",
        root / "Crop_recommendation.csv",
    ]
    for path in candidates:
        if path.is_file():
            return path
    return None


class PredictRequest(BaseModel):
    N: float
    P: float
    K: float
    temperature: float
    humidity: float
    ph: float
    rainfall: float


class CropPrediction(BaseModel):
    crop: str
    probability: float


class PredictResponse(BaseModel):
    top_crops: list[CropPrediction]
    low_confidence: bool
    out_of_range: list[str]


state: dict[str, Any] = {}


def initialize_model(force_snapshot: bool = False) -> None:
    if "model" in state and not force_snapshot:
        return

    csv_path = None if force_snapshot else resolve_dataset_path()
    if csv_path is not None:
        import pandas as pd

        df = pd.read_csv(csv_path)
        le = LabelEncoder()
        y = le.fit_transform(df["label"])
        model = GaussianNB(var_smoothing=1e-11).fit(df[FEATURES], y)

        lo = df[FEATURES].min()
        hi = df[FEATURES].max()
        med = df[FEATURES].median()
        profiles_df = df.groupby("label")[FEATURES].median()

        features_meta = {}
        for f in FEATURES:
            is_int = f in ("N", "P", "K")
            mn = float(np.floor(lo[f]))
            mx = float(np.ceil(hi[f]))
            median_val = float(med[f])
            features_meta[f] = {
                "label": FEATURE_LABELS[f],
                "min": int(mn) if is_int else mn,
                "max": int(mx) if is_int else mx,
                "raw_min": float(lo[f]),
                "raw_max": float(hi[f]),
                "median": int(round(median_val)) if is_int else round(median_val, 1),
                "step": 1 if is_int else 0.1,
            }

        crops = sorted(profiles_df.index.tolist())
        profiles: dict[str, dict[str, float]] = {}
        for crop in crops:
            row = profiles_df.loc[crop]
            profiles[crop] = {
                f: int(round(float(row[f]))) if f in ("N", "P", "K") else round(float(row[f]), 1)
                for f in FEATURES
            }

        state["le"] = le
        state["model"] = model
        state["lo"] = {f: float(lo[f]) for f in FEATURES}
        state["hi"] = {f: float(hi[f]) for f in FEATURES}
        state["meta"] = {
            "features": features_meta,
            "feature_order": FEATURES,
            "crops": crops,
            "profiles": profiles,
        }
        return

    snapshot_path = Path(__file__).resolve().parent / "model_snapshot.json"
    if not snapshot_path.is_file():
        raise FileNotFoundError(
            "Neither Crop_recommendation.csv nor backend/model_snapshot.json was found."
        )

    snap = json.loads(snapshot_path.read_text(encoding="utf-8"))
    le = LabelEncoder()
    le.classes_ = np.array(snap["classes"])

    model = GaussianNB(var_smoothing=1e-11)
    model.classes_ = np.arange(len(snap["classes"]))
    model.theta_ = np.array(snap["theta"], dtype=float)
    model.var_ = np.array(snap["var"], dtype=float)
    model.class_prior_ = np.array(snap["class_prior"], dtype=float)
    model.epsilon_ = float(snap["epsilon"])
    model.n_features_in_ = len(FEATURES)

    meta = snap["meta"]
    state["le"] = le
    state["model"] = model
    state["lo"] = {f: float(meta["features"][f]["raw_min"]) for f in FEATURES}
    state["hi"] = {f: float(meta["features"][f]["raw_max"]) for f in FEATURES}
    state["meta"] = meta


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_model()
    yield


app = FastAPI(title="CropMining API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/meta")
def get_meta() -> dict[str, Any]:
    initialize_model()
    return state["meta"]


@app.post("/api/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    initialize_model()
    model: GaussianNB = state["model"]
    le: LabelEncoder = state["le"]
    lo: dict[str, float] = state["lo"]
    hi: dict[str, float] = state["hi"]

    vals = {
        "N": payload.N,
        "P": payload.P,
        "K": payload.K,
        "temperature": payload.temperature,
        "humidity": payload.humidity,
        "ph": payload.ph,
        "rainfall": payload.rainfall,
    }
    x = np.array([[vals[f] for f in FEATURES]], dtype=float)
    try:
        proba = model.predict_proba(x)[0]
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}") from exc

    top_indices = np.argsort(proba)[::-1][:3]
    top_crops = [
        CropPrediction(crop=str(le.classes_[idx]), probability=float(proba[idx]))
        for idx in top_indices
    ]
    low_confidence = bool(proba[top_indices[0]] < 0.60)
    out_of_range = [
        FEATURE_LABELS[f] for f in FEATURES if vals[f] < lo[f] or vals[f] > hi[f]
    ]
    return PredictResponse(
        top_crops=top_crops,
        low_confidence=low_confidence,
        out_of_range=out_of_range,
    )
