"""CropMining: Crop Recommendation App
Team: Muhammad Musa Rohail Khan, Ishmal Khalid | AI Theory (PBL)
Model: Gaussian Naive Bayes (final model chosen in Part 4 of the project).
The model is trained at startup from the CSV (takes milliseconds), so no .pkl file is needed.
"""
import base64
from pathlib import Path
import numpy as np
import pandas as pd
import streamlit as st
from sklearn.naive_bayes import GaussianNB
from sklearn.preprocessing import LabelEncoder

BROWN, ORANGE, GREEN = "#5E5540", "#F5A623", "#6DB33F"
FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]

st.set_page_config(page_title="CropMining", page_icon="🌱", layout="wide")


@st.cache_resource
def load_logo_b64():
    logo_path = Path(__file__).parent / "logo.png"
    return base64.b64encode(logo_path.read_bytes()).decode("ascii")


@st.cache_resource
def load_model():
    df = pd.read_csv("Crop_recommendation.csv")
    le = LabelEncoder()
    y = le.fit_transform(df["label"])
    model = GaussianNB(var_smoothing=1e-11).fit(df[FEATURES], y)  # best params from Part 3
    return df, le, model


df, le, model = load_model()
lo, hi, med = df[FEATURES].min(), df[FEATURES].max(), df[FEATURES].median()
profiles = df.groupby("label")[FEATURES].median()

# ---------- Global responsive styles ----------
st.markdown(
    f"""
    <style>
    .block-container {{
        max-width: 1080px;
        padding-top: clamp(1.5rem, 3vw, 2.5rem);
        padding-bottom: 2.5rem;
    }}
    .cm-hero {{
        text-align: center;
        padding: 0.25rem 0 0.5rem 0;
    }}
    .cm-logo {{
        width: min(360px, 78vw);
        height: auto;
        display: block;
        margin: 0 auto 0.85rem auto;
    }}
    .cm-tagline {{
        color: {BROWN};
        font-size: clamp(1.05rem, 1.9vw, 1.35rem);
        font-weight: 600;
        line-height: 1.35;
        margin: 0 auto 0.45rem auto;
    }}
    .cm-desc {{
        color: {BROWN};
        opacity: 0.85;
        font-size: clamp(0.88rem, 1.25vw, 0.98rem);
        line-height: 1.5;
        max-width: 620px;
        margin: 0 auto;
    }}
    .cm-section-title {{
        color: {BROWN};
        font-size: clamp(1.1rem, 1.7vw, 1.35rem);
        font-weight: 600;
        margin: 0.25rem 0 1rem 0;
    }}
    .cm-crop-title {{
        font-size: clamp(1rem, 1.35vw, 1.12rem);
        color: {BROWN};
        margin-bottom: 0.15rem;
    }}
    div[data-testid="stMetricValue"] {{
        font-size: clamp(1.5rem, 2.5vw, 2.05rem);
    }}
    div[data-testid="stMetricLabel"] {{
        font-size: clamp(0.8rem, 1.1vw, 0.9rem);
    }}
    .cm-footer {{
        text-align: center;
        color: {BROWN};
        opacity: 0.65;
        font-size: 0.82rem;
        margin-top: 1.75rem;
    }}
    </style>
    """,
    unsafe_allow_html=True,
)

# ---------- Header ----------
logo_b64 = load_logo_b64()
st.markdown(
    f"""
    <div class="cm-hero">
        <img class="cm-logo" src="data:image/png;base64,{logo_b64}" alt="CropMining logo" />
        <div class="cm-tagline">Smart crop recommendation from soil and weather data</div>
        <p class="cm-desc">
            Enter your field conditions on the left. CropMining suggests the <b>3 most suitable crops</b>
            with a probability for each.
        </p>
    </div>
    """,
    unsafe_allow_html=True,
)
st.divider()

# ---------- Sidebar inputs ----------
st.sidebar.header("Field conditions")
options = ["None"] + sorted(profiles.index)
example = st.sidebar.selectbox("Load a typical example (optional)", options, index=options.index("rice"))
start = profiles.loc[example] if example != "None" else med

vals = {}
labels = {
    "N": "Nitrogen (N)", "P": "Phosphorus (P)", "K": "Potassium (K)",
    "temperature": "Temperature (°C)", "humidity": "Humidity (%)",
    "ph": "Soil pH", "rainfall": "Rainfall (mm)",
}
for f in FEATURES:
    is_int = f in ("N", "P", "K")
    mn, mx = float(np.floor(lo[f])), float(np.ceil(hi[f]))
    default = float(np.clip(start[f], mn, mx))
    if is_int:
        vals[f] = st.sidebar.slider(labels[f], int(mn), int(mx), int(round(default)), key=f"{f}_{example}")
    else:
        vals[f] = st.sidebar.slider(labels[f], mn, mx, round(default, 1), step=0.1, key=f"{f}_{example}")

# ---------- Prediction ----------
x = pd.DataFrame([vals], columns=FEATURES)
proba = model.predict_proba(x)[0]
top = np.argsort(proba)[::-1][:3]

st.markdown("<div class='cm-section-title'>Top 3 recommended crops</div>", unsafe_allow_html=True)
cols = st.columns(3, gap="medium")
medals = ["🥇", "🥈", "🥉"]
for col, rank, idx in zip(cols, range(3), top):
    with col:
        st.markdown(f"<div class='cm-crop-title'>{medals[rank]} <b>{le.classes_[idx].title()}</b></div>", unsafe_allow_html=True)
        st.metric("Probability", f"{proba[idx]*100:.1f}%")
        st.progress(float(proba[idx]))

if proba[top[0]] < 0.60:
    st.warning("Low confidence: these conditions sit between several crops. Treat the top 3 as candidates, not a final answer.")

outside = [labels[f] for f in FEATURES if vals[f] < lo[f] or vals[f] > hi[f]]
if outside:
    st.warning("Values outside the range seen in training data: " + ", ".join(outside))

# ---------- Comparison with typical profile ----------
with st.expander("Compare your input with the top crop's typical conditions"):
    best = le.classes_[top[0]]
    comp = pd.DataFrame({"Your input": x.iloc[0], f"Typical for {best}": profiles.loc[best]}).round(1)
    st.dataframe(comp)

with st.expander("About the model and its limits"):
    st.markdown(
        """
**Model:** Gaussian Naive Bayes, chosen after comparing KNN, Naive Bayes, Decision Tree, Random Forest and SVM
on accuracy, F1, cross-validation, ROC-AUC, noise robustness and speed.

**Measured on a held-out test set (440 samples):** accuracy 99.55%, 5-fold CV accuracy 99.49%.

**Limits to keep in mind**
- The data has 22 crops and only 7 features (N, P, K, temperature, humidity, pH, rainfall). Other factors such as soil type, season or market price are not included.
- The dataset is very clean and each crop has a distinct profile, so real fields can be harder than the test score suggests.
- Naive Bayes probabilities tend to be overconfident. Use the ranking of crops more than the exact percentages.
- In our noise test, KNN handled noisy input better than Naive Bayes, so measurements should be accurate.
- Training data comes from a public Kaggle dataset (mostly Indian conditions), not Pakistani soil data.
        """
    )

st.markdown(
    "<div class='cm-footer'>CropMining · AI Theory PBL · Dataset: Crop Recommendation Dataset (Kaggle, Atharva Ingle)</div>",
    unsafe_allow_html=True,
)
