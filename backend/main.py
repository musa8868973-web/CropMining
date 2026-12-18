"""CropMining FastAPI Backend.

On startup (when Crop_recommendation.csv is present):
- Loads Crop_recommendation.csv
- Performs stratified 80/20 split (random_state=42)
- Fits the 5 tuned models on the training split:
  1. KNN (n_neighbors=5, p=1, weights="distance", StandardScaler)
  2. GaussianNB (var_smoothing=1e-11)
  3. DecisionTree (max_depth=15, min_samples_split=5, random_state=42)
  4. RandomForest (n_estimators=200, random_state=42)
  5. SVC (C=1, gamma=1, probability=True, StandardScaler, random_state=42)
- Fits the FINAL GaussianNB(var_smoothing=1e-11) on all 2,200 rows for top-3.

When Crop_recommendation.csv is absent (e.g. serverless deployment), falls back
to backend/model_snapshot.json for pure-Python GaussianNB inference.
"""
from __future__ import annotations

from contextlib import asynccontextmanager
import csv
import io
import json
import math
import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, HTTPException, UploadFile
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
MODEL_ORDER = ["Naive Bayes", "Random Forest", "SVM", "KNN", "Decision Tree"]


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


class ModelVote(BaseModel):
    model: str
    top1: str
    top3: list[CropPrediction]
    agrees_with_final: bool


class PredictResponse(BaseModel):
    top_crops: list[CropPrediction]
    low_confidence: bool
    out_of_range: list[str]
    model_predictions: list[ModelVote]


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


def _top_k(proba: list[float], classes: list[str], k: int = 3) -> list[CropPrediction]:
    top_indices = sorted(range(len(proba)), key=lambda i: proba[i], reverse=True)[:k]
    return [
        CropPrediction(crop=classes[idx], probability=float(proba[idx]))
        for idx in top_indices
    ]


def initialize_model(force_snapshot: bool = False) -> None:
    if "classes" in state and not force_snapshot:
        return

    csv_path = None if force_snapshot else resolve_dataset_path()
    if csv_path is not None:
        import numpy as np
        import pandas as pd
        from sklearn.ensemble import RandomForestClassifier
        from sklearn.model_selection import train_test_split
        from sklearn.naive_bayes import GaussianNB
        from sklearn.neighbors import KNeighborsClassifier
        from sklearn.pipeline import Pipeline
        from sklearn.preprocessing import LabelEncoder, StandardScaler
        from sklearn.svm import SVC
        from sklearn.tree import DecisionTreeClassifier

        df = pd.read_csv(csv_path)
        le = LabelEncoder()
        y = le.fit_transform(df["label"])
        X = df[FEATURES]

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, stratify=y, random_state=42
        )

        tuned_models = {
            "KNN": Pipeline([
                ("scaler", StandardScaler()),
                ("clf", KNeighborsClassifier(n_neighbors=5, p=1, weights="distance")),
            ]),
            "Naive Bayes": GaussianNB(var_smoothing=1e-11),
            "Decision Tree": DecisionTreeClassifier(
                max_depth=15, min_samples_split=5, random_state=42
            ),
            "Random Forest": RandomForestClassifier(n_estimators=200, random_state=42),
            "SVM": Pipeline([
                ("scaler", StandardScaler()),
                ("clf", SVC(C=1, gamma=1, probability=True, random_state=42)),
            ]),
        }
        for clf in tuned_models.values():
            clf.fit(X_train, y_train)

        final_model = GaussianNB(var_smoothing=1e-11).fit(X, y)

        lo = X.min()
        hi = X.max()
        med = X.median()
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

        samples: list[dict[str, Any]] = []
        for idx_pos, (orig_idx, row) in enumerate(X_test.iterrows()):
            true_label = str(le.classes_[y_test[idx_pos]])
            sample_item: dict[str, Any] = {
                "id": int(orig_idx),
                "true_crop": true_label,
            }
            for f in FEATURES:
                sample_item[f] = int(round(float(row[f]))) if f in ("N", "P", "K") else round(float(row[f]), 2)
            samples.append(sample_item)

        state["classes"] = [str(c) for c in le.classes_.tolist()]
        state["theta"] = final_model.theta_.tolist()
        state["var"] = final_model.var_.tolist()
        state["class_prior"] = final_model.class_prior_.tolist()
        state["final_model"] = final_model
        state["tuned_models"] = tuned_models
        state["samples"] = samples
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
    state["final_model"] = None
    state["tuned_models"] = {}
    state["samples"] = snap.get("samples", [])
    state["lo"] = {f: float(meta["features"][f]["raw_min"]) for f in FEATURES}
    state["hi"] = {f: float(meta["features"][f]["raw_max"]) for f in FEATURES}
    state["meta"] = meta


def _predict_single(vals: dict[str, float]) -> PredictResponse:
    classes: list[str] = state["classes"]
    lo: dict[str, float] = state["lo"]
    hi: dict[str, float] = state["hi"]

    x_list = [float(vals[f]) for f in FEATURES]
    if state.get("final_model") is not None:
        import pandas as pd

        x_df = pd.DataFrame([vals], columns=FEATURES)
        final_proba = [float(p) for p in state["final_model"].predict_proba(x_df)[0]]
        top_crops = _top_k(final_proba, classes, k=3)
        final_top1 = top_crops[0].crop

        model_votes: list[ModelVote] = []
        for name in MODEL_ORDER:
            clf = state["tuned_models"][name]
            m_proba = [float(p) for p in clf.predict_proba(x_df)[0]]
            m_top3 = _top_k(m_proba, classes, k=3)
            model_votes.append(
                ModelVote(
                    model=name,
                    top1=m_top3[0].crop,
                    top3=m_top3,
                    agrees_with_final=(m_top3[0].crop == final_top1),
                )
            )
    else:
        final_proba = _gaussian_nb_predict_proba(
            x_list, state["theta"], state["var"], state["class_prior"]
        )
        top_crops = _top_k(final_proba, classes, k=3)
        model_votes = [
            ModelVote(
                model="Naive Bayes",
                top1=top_crops[0].crop,
                top3=top_crops,
                agrees_with_final=True,
            )
        ]

    low_confidence = bool(top_crops[0].probability < 0.60)
    out_of_range = [
        FEATURE_LABELS[f] for f in FEATURES if vals[f] < lo[f] or vals[f] > hi[f]
    ]
    return PredictResponse(
        top_crops=top_crops,
        low_confidence=low_confidence,
        out_of_range=out_of_range,
        model_predictions=model_votes,
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_model()
    yield


app = FastAPI(title="CropMining API", version="2.0.0", lifespan=lifespan)

cors_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
)
allow_origins = [origin.strip() for origin in cors_env.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/meta")
def get_meta() -> dict[str, Any]:
    initialize_model()
    return state["meta"]


@app.get("/api/samples")
def get_samples() -> dict[str, Any]:
    initialize_model()
    return {"samples": state["samples"], "count": len(state["samples"])}


@app.post("/api/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    initialize_model()
    vals = {
        "N": payload.N,
        "P": payload.P,
        "K": payload.K,
        "temperature": payload.temperature,
        "humidity": payload.humidity,
        "ph": payload.ph,
        "rainfall": payload.rainfall,
    }
    try:
        return _predict_single(vals)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Prediction failed: {exc}") from exc


@app.post("/api/predict-csv")
async def predict_csv(file: UploadFile = File(...)) -> dict[str, Any]:
    initialize_model()
    raw = await file.read()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="CSV must be UTF-8 encoded.") from exc

    reader = csv.DictReader(io.StringIO(text))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV file is empty or missing headers.")

    missing = [f for f in FEATURES if f not in reader.fieldnames]
    if missing:
        raise HTTPException(
            status_code=400,
            detail=f"Missing required columns: {', '.join(missing)}",
        )

    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="CSV contains no data rows.")
    if len(rows) > 1000:
        raise HTTPException(
            status_code=400,
            detail="CSV exceeds maximum limit of 1000 rows.",
        )

    results: list[dict[str, Any]] = []
    for idx, row in enumerate(rows, start=1):
        try:
            vals = {f: float(row[f]) for f in FEATURES}
        except (TypeError, ValueError) as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Row {idx} has invalid numeric value(s).",
            ) from exc

        pred = _predict_single(vals)
        results.append({
            "row": idx,
            "inputs": vals,
            "top_crop": pred.top_crops[0].crop,
            "probability": pred.top_crops[0].probability,
            "top3": [c.model_dump() for c in pred.top_crops],
            "low_confidence": pred.low_confidence,
            "out_of_range": pred.out_of_range,
        })

    return {"count": len(results), "results": results}
