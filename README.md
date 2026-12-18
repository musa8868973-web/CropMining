<p align="center">
  <img src="assets/banner.svg" alt="CropMining banner" width="100%"/>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.9%2B-5E5540?style=for-the-badge&logo=python&logoColor=white" alt="Python"/>
  <img src="https://img.shields.io/badge/scikit--learn-5%20models-F5A623?style=for-the-badge&logo=scikitlearn&logoColor=white" alt="scikit-learn"/>
  <img src="https://img.shields.io/badge/Streamlit-App-6DB33F?style=for-the-badge&logo=streamlit&logoColor=white" alt="Streamlit"/>
  <img src="https://img.shields.io/badge/Course-AI%20Theory%20(PBL)-5E5540?style=for-the-badge" alt="Course"/>
</p>

<h3 align="center">Which crop should grow here? Give CropMining your soil and weather readings and it returns the top 3 crops.</h3>

<p align="center">
  <a href="#-the-problem">Problem</a> ·
  <a href="#-demo">Demo</a> ·
  <a href="#-results">Results</a> ·
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-repository-structure">Structure</a> ·
  <a href="#-limitations-read-this-before-trusting-the-numbers">Limitations</a>
</p>

---

## 🌾 The problem

The right crop depends on several things at once: soil **nitrogen, phosphorus, potassium (N, P, K)**, **pH**, **temperature**, **humidity** and **rainfall**. Writing manual rules for 22 crops is impractical, so CropMining **learns the rules from data**. It is a 22-class classification problem on 2,200 labelled samples.

## ✨ What makes this project different

Most projects like this stop at accuracy. Here every model scores 98 to 99.5% on clean data, so accuracy alone cannot tell them apart. We went further:

| | |
|---|---|
| 🧪 **Fair comparison** | Same stratified 80/20 split, same metrics, scaling inside a `Pipeline` (no data leakage) |
| 🎛️ **Tuning** | `GridSearchCV` with 5-fold cross-validation, test set touched only once |
| 📉 **Noise stress test** | Models trained on clean data are tested on noisy inputs, like real sensors |
| 🧭 **Deeper checks** | ROC-AUC, permutation importance, learning curves |
| 🏁 **Transparent selection** | 9 criteria ranked in one scorecard, with the tie-break rule stated up front |
| 🖥️ **Working app** | Streamlit app that returns the top 3 crops with probabilities |

## 🎬 Demo

<p align="center">
  <img src="assets/app_screenshot.png" alt="CropMining Streamlit app" width="90%"/>
</p>

Move the sliders (or load a typical crop example) and the app shows the three most suitable crops. It warns you when confidence is low or an input is outside the range seen in training.

## 🧭 Pipeline

<p align="center">
  <img src="assets/f01_workflow.png" alt="Project workflow" width="90%"/>
</p>

## 📊 Results

All numbers below are on a held-out test set of **440 samples** (20 per crop) unless stated otherwise.

### 1. Clean data, default settings

| Model | Accuracy | Errors / 440 | F1 (macro) | 5-fold CV |
|---|---|---|---|---|
| KNN | 97.95% | 9 | 0.9793 | 0.9653 ± 0.0121 |
| Naive Bayes | 99.55% | 2 | 0.9954 | 0.9949 ± 0.0042 |
| Decision Tree | 97.95% | 9 | 0.9794 | 0.9852 ± 0.0068 |
| Random Forest | 99.55% | 2 | 0.9955 | 0.9938 ± 0.0061 |
| SVM | 98.41% | 7 | 0.9840 | 0.9790 ± 0.0103 |

### 2. After tuning, and ROC-AUC

| Model | Baseline acc. | Tuned acc. | ROC-AUC (OvR) |
|---|---|---|---|
| KNN | 97.95% | 98.18% | 0.99877 |
| Naive Bayes | 99.55% | 99.55% | 0.99997 |
| Decision Tree | 97.95% | 98.18% | 0.99047 |
| Random Forest | 99.55% | 99.55% | 1.00000 |
| SVM | 98.41% | 99.09% | 0.99998 |

> Tuning gains are 1 to 3 test samples, which is within normal variation. We report them but do not oversell them.

### 3. The interesting part: noisy input

<p align="center">
  <img src="assets/results.svg" alt="Clean versus noisy accuracy" width="85%"/>
</p>

| Model | Clean | Noise 0.2 | Noise 0.5 | Noise 1.0 |
|---|---|---|---|---|
| KNN | 98.2% | 95.0% | 73.3% | 42.9% |
| Naive Bayes | 99.5% | 88.1% | 49.3% | 25.3% |
| Decision Tree | 98.2% | 78.1% | 44.5% | 22.4% |
| Random Forest | 99.5% | 87.0% | 54.7% | 29.8% |
| SVM | 99.1% | 95.5% | 41.4% | 7.6% |

*Noise level 0.5 means Gaussian noise with a standard deviation of 50% of each feature's own standard deviation, averaged over 10 random draws.*

**KNN degrades most gracefully. The tuned SVM (gamma = 1) collapses fastest.** The ranking on clean data is not the ranking on noisy data, which is why we did not stop at accuracy.

### 4. Final selection

Nine criteria (accuracy, F1, CV mean, ROC-AUC, noise 0.2, noise 0.5, CV stability, train time, predict time), ranked per model. Lower is better.

| # | Model | Quality rank | Overall rank (incl. speed) |
|---|---|---|---|
| 1 | **Naive Bayes** | 2.00 | 1.89 |
| 2 | **Random Forest** | 2.00 | 2.67 |
| 3 | **SVM** | 2.86 | 3.11 |
| 4 | **KNN** | 3.71 | 3.44 |
| 5 | **Decision Tree** | 4.14 | 3.67 |

🏆 **Final model: Naive Bayes.** It ties with Random Forest on quality (2.00 each); the tie was broken by the pre-agreed rule "lower overall rank wins", which includes speed. In practice the two are equal in quality. If robustness to noisy measurements matters most to you, KNN is the better pick, and the ranking would change under different weights.

<details>
<summary><b>More figures</b> (click to expand)</summary>

<p align="center"><img src="assets/f15_rank.png" width="60%"/></p>
<p align="center"><img src="assets/f13_noise.png" width="60%"/></p>
<p align="center"><img src="assets/f06_profiles.png" width="55%"/></p>
<p align="center"><img src="assets/f07_baseline.png" width="80%"/></p>

</details>

### 5. What matters most

Humidity and rainfall come out on top in both Random Forest importance and permutation importance, followed by K, N and P. Temperature and pH matter least. About 1,760 training samples are enough: validation accuracy gains less than 2.1 points when the training data is doubled.

## 🚀 Quick start

> **Dataset:** the data file is not included in this repository. Download **Crop Recommendation Dataset** (uploaded by *Atharva Ingle*) from [Kaggle](https://www.kaggle.com/datasets?search=crop+recommendation+dataset) and place `Crop_recommendation.csv` in `data/` or `backend/` (and next to the notebooks if you run them).

```bash
git clone https://github.com/musa8868973-web/CropMining.git
cd CropMining
```

**Run the backend (FastAPI)**

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

Optional environment variable: `CORS_ORIGINS` (comma-separated allowed origins, defaults to local Vite dev/preview URLs).

**Run the frontend (React + Vite)**

```bash
cd frontend
npm install && npm run dev
```

Optional environment variable: `VITE_API_URL` (defaults to same-origin `/api` via Vite proxy / Vercel rewrites). Open `http://localhost:5173` in your browser.

**Run the notebooks**

| # | Notebook | What it does | Colab |
|---|---|---|---|
| 1 | `01_EDA` | Data checkup: quality, balance, outliers, correlation | [![Open](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/musa8868973-web/CropMining/blob/main/notebooks/CropMining_01_EDA.ipynb) |
| 2 | `02_Models` | Preprocessing and the 5 baseline models | [![Open](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/musa8868973-web/CropMining/blob/main/notebooks/CropMining_02_Models.ipynb) |
| 3 | `03_Tuning_Robustness` | GridSearchCV, ROC-AUC, importance, noise test | [![Open](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/musa8868973-web/CropMining/blob/main/notebooks/CropMining_03_Tuning_Robustness.ipynb) |
| 4 | `04_Final_Selection` | Learning curves, scorecard, final model | [![Open](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/musa8868973-web/CropMining/blob/main/notebooks/CropMining_04_Final_Selection.ipynb) |

In Colab, upload `Crop_recommendation.csv` from the Files panel first, then **Runtime → Run all**. All notebooks use random seed `42`, so accuracy, F1, ROC-AUC and CV numbers reproduce exactly (timings depend on your machine).

## 🗂 Repository structure

```text
CropMining/
├── backend/
│   ├── main.py                # FastAPI server (fits GaussianNB on start-up, no .pkl needed)
│   └── requirements.txt
├── frontend/
│   ├── public/                # logo.png and favicons
│   ├── src/                   # React + TypeScript + Tailwind CSS app
│   └── package.json
├── legacy_streamlit/
│   ├── app.py                 # Original Streamlit app
│   └── .streamlit/config.toml # Brand colours
├── notebooks/
│   ├── CropMining_01_EDA.ipynb
│   ├── CropMining_02_Models.ipynb
│   ├── CropMining_03_Tuning_Robustness.ipynb
│   └── CropMining_04_Final_Selection.ipynb
├── assets/                    # banner, charts and screenshots used in this README
├── requirements.txt
└── README.md
```

<details>
<summary><b>Methodology in brief</b></summary>

- **Data:** 2,200 rows, 7 numeric features, 22 balanced classes (100 each). No missing values, no duplicates.
- **Split:** stratified 80/20 (1,760 train / 440 test), `random_state=42`.
- **Scaling:** `StandardScaler` for KNN and SVM only, inside a `Pipeline`.
- **Outliers:** kept, because the extreme values are genuine (e.g. apple needs very high P and K).
- **Models:** KNN, Gaussian Naive Bayes, Decision Tree, Random Forest, SVM (RBF).
- **Tuning:** `GridSearchCV`, 5-fold stratified CV on the training set only.
- **Extra analysis:** ROC-AUC (one-vs-rest, macro), permutation importance, learning curves, Gaussian-noise robustness.
- **Deployment model:** Naive Bayes (`var_smoothing=1e-11`) retrained on all 2,200 samples.

</details>

## ⚠️ Limitations (read this before trusting the numbers)

- The dataset is very clean and every crop has a distinct profile. **Real fields overlap more, so expect lower accuracy than 99%.**
- Only 7 features. Soil type, season, irrigation, prices and more are not modelled.
- Units and time period of some columns (for example rainfall) are not documented in the data file.
- The data is public and not specific to Pakistan. We have not validated it on local soil and weather data.
- The test set has 440 samples, so differences of one or two samples are not statistically meaningful. We did not run significance tests.
- Noise sizes are our own choice, not calibrated to real instruments.
- Naive Bayes probabilities are over-confident (often 100% for the first crop). Trust the **ranking** of crops more than the exact percentages.

## 🔮 Future work

- [ ] Validate on local (Pakistani) soil and weather data
- [ ] Pull temperature, humidity and rainfall automatically from a weather API
- [ ] Data augmentation (SMOTE / CTGAN) on the training set only
- [ ] Probability calibration
- [ ] SHAP explanations ("why this crop?")
- [ ] Noise-augmented training to make SVM more robust

## 👥 Team

Built by **Ishmal Khalid**, **Rohail Khan** and **Muhammad Musa** for the *AI Theory* course (Project Based Learning), Section 25B, instructor **Hassan Raza**.

## 🙏 Credits

- Dataset: *Crop Recommendation Dataset* by Atharva Ingle, on Kaggle. Please check the dataset page for its terms of use.
- Built with [scikit-learn](https://scikit-learn.org), [pandas](https://pandas.pydata.org), [Matplotlib](https://matplotlib.org), [seaborn](https://seaborn.pydata.org) and [Streamlit](https://streamlit.io).

<p align="center"><sub>🌱 CropMining · from soil readings to crop decisions</sub></p>
