import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import resultsData from "../data/cropmining_results.json";
import { ApiUnavailableError, formatCropName, predictCrop } from "../api";
import type { CropPrediction, FeatureKey } from "../types";
import {
  GrowingPlantSvg,
  SoilCrossSectionSvg,
  WeatherIconsSvg,
} from "../components/Illustrations";

const MINI_DEFAULTS: Record<FeatureKey, number> = {
  N: 90,
  P: 42,
  K: 43,
  temperature: 20.9,
  humidity: 82,
  ph: 6.5,
  rainfall: 203,
};

const MINI_SLIDERS: Array<{
  key: "N" | "humidity" | "rainfall";
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: "N", label: "Nitrogen (N)", unit: "", min: 0, max: 140, step: 1 },
  { key: "humidity", label: "Humidity", unit: "%", min: 14, max: 100, step: 0.5 },
  { key: "rainfall", label: "Rainfall", unit: " mm", min: 20, max: 299, step: 1 },
];

export default function HomePage() {
  const [miniVals, setMiniVals] = useState<Record<FeatureKey, number>>(MINI_DEFAULTS);
  const [top3, setTop3] = useState<CropPrediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [serverWaking, setServerWaking] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const runMiniPredict = useCallback(async (vals: Record<FeatureKey, number>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await predictCrop(vals, controller.signal);
      setTop3(res.top_crops);
      setServerWaking(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiUnavailableError) {
        setServerWaking(true);
      } else {
        setServerWaking(true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      runMiniPredict(miniVals);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [miniVals, runMiniPredict]);

  const meta = resultsData.meta;

  return (
    <div className="bg-surface text-brown">
      {/* Hero Section */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 pt-10 pb-12 sm:pt-14 sm:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Headline + CTAs + Live Mini-Demo */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-brown/15 bg-cream px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-brown">
                <span className="h-2 w-2 rounded-full bg-green" />
                Soil &amp; Weather ML
              </span>
              <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-brown leading-[1.1]">
                Which crop fits your field?
              </h1>
              <p className="mt-4 text-base sm:text-lg text-brown/80 leading-relaxed max-w-lg">
                Enter 7 soil nutrient and weather readings to get the top 3 most
                suitable crops—backed by 5 tuned models and sensor-noise stress
                testing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/recommend"
                className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-surface shadow-card hover:bg-brown transition-colors min-h-[44px]"
              >
                Open Full Recommender →
              </Link>
              <Link
                to="/models"
                className="inline-flex items-center justify-center rounded-xl border border-brown/20 bg-surface px-5 py-3 text-sm font-semibold text-brown hover:bg-cream transition-colors min-h-[44px]"
              >
                Compare 5 Models
              </Link>
            </div>

            {/* Live Mini-Demo Card */}
            <div className="rounded-2xl border border-brown/15 bg-cream p-5 shadow-card">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65">
                    Live Mini-Demo
                  </p>
                  <h2 className="text-base font-bold text-brown">
                    Adjust 3 key readings
                  </h2>
                </div>
                <span className="text-xs font-medium text-brown/70">
                  {loading ? "Updating…" : "GaussianNB"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                {MINI_SLIDERS.map((s) => {
                  const val = miniVals[s.key];
                  const pct = ((val - s.min) / (s.max - s.min)) * 100;
                  return (
                    <div key={s.key}>
                      <div className="flex items-baseline justify-between mb-1.5">
                        <label
                          htmlFor={`mini-${s.key}`}
                          className="text-xs font-semibold text-brown"
                        >
                          {s.label}
                        </label>
                        <span className="text-xs font-bold tabular-nums text-brown">
                          {val}
                          {s.unit}
                        </span>
                      </div>
                      <input
                        id={`mini-${s.key}`}
                        type="range"
                        min={s.min}
                        max={s.max}
                        step={s.step}
                        value={val}
                        onChange={(e) =>
                          setMiniVals((prev) => ({
                            ...prev,
                            [s.key]: Number(e.target.value),
                          }))
                        }
                        style={{
                          background: `linear-gradient(to right, #F5A623 0%, #F5A623 ${pct}%, #FFFFFF ${pct}%, #FFFFFF 100%)`,
                        }}
                        className="cm-slider border border-brown/15"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Mini-demo Top 3 output */}
              {serverWaking ? (
                <div className="rounded-xl border border-primary/40 bg-surface p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-brown">
                  <span>
                    Waking the prediction server… (other pages work offline).
                  </span>
                  <button
                    type="button"
                    onClick={() => runMiniPredict(miniVals)}
                    className="rounded-lg bg-primary px-3 py-1.5 font-semibold text-surface hover:bg-brown transition-colors"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {top3.map((item, idx) => {
                    const pct = Math.max(0, Math.min(100, item.probability * 100));
                    return (
                      <div
                        key={`${idx}-${item.crop}`}
                        className={`rounded-xl border bg-surface p-3 ${
                          idx === 0 ? "border-green/45" : "border-brown/10"
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-brown">
                            #{idx + 1} {formatCropName(item.crop)}
                          </span>
                          <span className="font-semibold tabular-nums text-brown/80">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-cream overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              idx === 0 ? "bg-green" : "bg-primary"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Field Photo with Floating Annotation Pills */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden border border-brown/15 shadow-card bg-cream">
              <img
                src="/images/hero-field.jpg"
                alt="Sunlit agricultural crop field"
                className="w-full h-[320px] sm:h-[420px] object-cover block"
              />
              {/* Subtle bottom gradient for pill legibility */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-brown/45 via-transparent to-transparent"
              />

              {/* Floating Annotation Pills pointing at the field */}
              <div className="hidden sm:flex items-center gap-1.5 absolute top-5 left-5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Rainfall · 203 mm
              </div>

              <div className="hidden sm:flex items-center gap-1.5 absolute top-16 right-5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                <span className="h-2 w-2 rounded-full bg-green" />
                Soil pH · 6.5
              </div>

              <div className="absolute bottom-4 inset-x-4 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                  <span className="h-2 w-2 rounded-full bg-green" />
                  N · Nitrogen
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  P · Phosphorus
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                  <span className="h-2 w-2 rounded-full bg-brown" />
                  K · Potassium
                </span>
                <span className="sm:hidden inline-flex items-center gap-1.5 rounded-full bg-surface/95 border border-brown/15 px-3 py-1.5 text-xs font-semibold text-brown shadow-card">
                  pH &amp; Rainfall
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dark Brown Stat Band */}
      <section aria-label="Project statistics" className="max-w-[1100px] mx-auto px-4 sm:px-6 pb-12 sm:pb-16">
        <div className="rounded-2xl bg-brown text-surface px-6 py-8 sm:py-10 shadow-card">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 text-center">
            <div>
              <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                {meta.samples.toLocaleString()}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-cream/85">
                Labelled field samples
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums text-primary">
                {meta.features.length}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-cream/85">
                Soil &amp; weather inputs
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums text-green">
                {meta.classes.length}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-cream/85">
                Balanced crop classes
              </p>
            </div>
            <div>
              <p className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                {resultsData.rank_order.length}
              </p>
              <p className="mt-1 text-xs sm:text-sm text-cream/85">
                ML models compared
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works (3 Steps with Original SVG Illustrations) */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 pb-12 sm:pb-16">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
            How it works
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-brown">
            From soil readings to crop decisions in 3 steps
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
            <SoilCrossSectionSvg className="w-20 h-20 mb-4" />
            <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
              Step 1
            </p>
            <h3 className="text-lg font-bold text-brown mb-2">
              Measure soil nutrients &amp; pH
            </h3>
            <p className="text-sm text-brown/80 leading-relaxed">
              Capture Nitrogen (N), Phosphorus (P), Potassium (K), and soil pH
              from your field test or pick a typical crop profile.
            </p>
          </div>

          <div className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
            <WeatherIconsSvg className="w-20 h-20 mb-4" />
            <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
              Step 2
            </p>
            <h3 className="text-lg font-bold text-brown mb-2">
              Add local climate conditions
            </h3>
            <p className="text-sm text-brown/80 leading-relaxed">
              Include temperature (°C), relative humidity (%), and seasonal
              rainfall (mm)—the strongest predictors in our feature analysis.
            </p>
          </div>

          <div className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
            <GrowingPlantSvg className="w-20 h-20 mb-4" />
            <p className="text-xs font-bold uppercase tracking-wider text-green mb-1">
              Step 3
            </p>
            <h3 className="text-lg font-bold text-brown mb-2">
              Review ranked crop candidates
            </h3>
            <p className="text-sm text-brown/80 leading-relaxed">
              Gaussian Naive Bayes ranks the top 3 crops with probabilities,
              out-of-range checks, and cross-model agreement.
            </p>
          </div>
        </div>
      </section>

      {/* Why Compare 5 Models? Teaser */}
      <section className="max-w-[1100px] mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-2xl border border-brown/12 bg-cream p-6 sm:p-8 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brown/70 mb-2">
              Model Selection
            </p>
            <h2 className="text-2xl font-extrabold text-brown mb-2">
              Why compare 5 models?
            </h2>
            <p className="text-sm sm:text-base text-brown/80 leading-relaxed">
              On clean test data, all five classifiers score between 97.95% and
              99.55% accuracy—so accuracy alone cannot pick a winner. We evaluated
              5-fold cross-validation, ROC-AUC, inference speed, and robustness
              under simulated sensor noise to select{" "}
              <span className="font-semibold text-brown">Naive Bayes</span>.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/models"
              className="inline-flex items-center justify-center rounded-xl bg-brown px-5 py-3 text-sm font-semibold text-surface hover:bg-primary transition-colors min-h-[44px]"
            >
              Explore Model Scorecard →
            </Link>
            <Link
              to="/robustness"
              className="inline-flex items-center justify-center rounded-xl border border-brown/20 bg-surface px-5 py-3 text-sm font-semibold text-brown hover:bg-cream transition-colors min-h-[44px]"
            >
              Noise Stress Test
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
