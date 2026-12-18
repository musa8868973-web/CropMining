"""CropMining FastAPI Backend.

When Crop_recommendation.csv is available locally, fits GaussianNB(var_smoothing=1e-11)
on all 7 features (N, P, K, temperature, humidity, ph, rainfall), matching
legacy_streamlit/app.py.

When Crop_recommendation.csv is absent (e.g. Vercel serverless deployment),
loads backend/model_snapshot.json and computes exact GaussianNB probabilities
in pure Python math so the serverless bundle stays tiny (< 20 MB).
"""
from __future__ import annotations

from contextlib import asynccontextmanager
import json
import math
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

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


def _gaussian_nb_predict_proba(
    x: list[float],
    theta: list[list[float]],
    var: list[list[float]],
    class_prior: list[float],
) -> list[float]:
    """Exact GaussianNB.predict_proba in pure Python."""
    joint_log_likelihood: list[float] = []
    two_pi = 2.0 * math.pi
    for c_idx in range(len(class_prior)):
        prior_log = math.log(class_prior[c_idx])
        mu_row = theta[c_idx]
        var_row = var[c_idx]
        log_sum = 0.0
        for j in range(len(x)):
            v = var_row[j]
            diff = x[j] - mu_row[j]
            log_sum += math.log(two_pi * v) + (diff * diff) / v
        joint_log_likelihood.append(prior_log - 0.5 * log_sum)

    max_ll = max(joint_log_likelihood)
    exps = [math.exp(ll - max_ll) for ll in joint_log_likelihood]
    total = sum(exps)
    return [e / total for e in exps]


def initialize_model(force_snapshot: bool = False) -> None:
    if "classes" in state and not force_snapshot:
        return

    csv_path = None if force_snapshot else resolve_dataset_path()
    if csv_path is not None:
        import numpy as np
        import pandas as pd
        from sklearn.naive_bayes import GaussianNB
        from sklearn.preprocessing import LabelEncoder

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

        state["classes"] = [str(c) for c in le.classes_.tolist()]
        state["theta"] = model.theta_.tolist()
        state["var"] = model.var_.tolist()
        state["class_prior"] = model.class_prior_.tolist()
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
    meta = snap["meta"]
    state["classes"] = [str(c) for c in snap["classes"]]
    state["theta"] = snap["theta"]
    state["var"] = snap["var"]
    state["class_prior"] = snap["class_prior"]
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
    x = [float(vals[f]) for f in FEATURES]
    try:
        proba = _gaussian_nb_predict_proba(
            x, state["theta"], state["var"], state["class_prior"]
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}") from exc

    top_indices = sorted(range(len(proba)), key=lambda i: proba[i], reverse=True)[:3]
    classes: list[str] = state["classes"]
    top_crops = [
        CropPrediction(crop=classes[idx], probability=float(proba[idx]))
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
