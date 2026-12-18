import { useEffect, useMemo, useRef, useState } from "react";
import type { FeatureKey, MetaResponse, PredictResponse } from "./types";

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

function formatCropName(name: string): string {
  return name
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function formatValue(key: FeatureKey, value: number): string {
  if (key === "N" || key === "P" || key === "K") {
    return String(Math.round(value));
  }
  return value.toFixed(1);
}

function formatDiff(key: FeatureKey, diff: number): string {
  const rounded = key === "N" || key === "P" || key === "K" ? Math.round(diff) : Number(diff.toFixed(1));
  if (rounded === 0) return "0";
  const prefix = rounded > 0 ? "+" : "";
  return key === "N" || key === "P" || key === "K"
    ? `${prefix}${rounded}`
    : `${prefix}${rounded.toFixed(1)}`;
}

export default function App() {
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [example, setExample] = useState<string>("rice");
  const [values, setValues] = useState<Record<FeatureKey, number> | null>(null);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openCompare, setOpenCompare] = useState(false);
  const [openAbout, setOpenAbout] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    async function fetchMeta() {
      try {
        const res = await fetch(`${API_BASE}/api/meta`);
        if (!res.ok) {
          throw new Error(`Failed to load metadata (${res.status})`);
        }
        const data: MetaResponse = await res.json();
        if (!active) return;
        setMeta(data);
        const defaultCrop = data.crops.includes("rice") ? "rice" : "None";
        setExample(defaultCrop);
        if (defaultCrop !== "None" && data.profiles[defaultCrop]) {
          setValues({ ...data.profiles[defaultCrop] });
        } else {
          const medians = {} as Record<FeatureKey, number>;
          for (const f of data.feature_order) {
            medians[f] = data.features[f].median;
          }
          setValues(medians);
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not connect to backend API.");
      } finally {
        if (active) setLoadingMeta(false);
      }
    }
    fetchMeta();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!values) return;
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setPredicting(true);
      try {
        const res = await fetch(`${API_BASE}/api/predict`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`Prediction error (${res.status})`);
        }
        const data: PredictResponse = await res.json();
        setPrediction(data);
        setError(null);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Prediction request failed.");
      } finally {
        setPredicting(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [values]);

  const handleExampleChange = (next: string) => {
    setExample(next);
    if (!meta) return;
    if (next !== "None" && meta.profiles[next]) {
      setValues({ ...meta.profiles[next] });
      return;
    }
    const medians = {} as Record<FeatureKey, number>;
    for (const f of meta.feature_order) {
      medians[f] = meta.features[f].median;
    }
    setValues(medians);
  };

  const handleValueChange = (key: FeatureKey, raw: string) => {
    if (raw === "") return;
    const num = Number(raw);
    if (Number.isNaN(num)) return;
    setValues((prev) => (prev ? { ...prev, [key]: num } : prev));
  };

  const topResult = prediction?.top_crops[0] ?? null;
  const secondaryResults = prediction?.top_crops.slice(1, 3) ?? [];
  const topCrop = topResult?.crop ?? null;

  const topProfile = useMemo(() => {
    if (!meta || !topCrop) return null;
    return meta.profiles[topCrop] ?? null;
  }, [meta, topCrop]);

  return (
    <div className="min-h-screen bg-surface text-brown flex flex-col">
      {/* Header */}
      <header className="border-b border-brown/10 bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 flex flex-col items-center text-center">
          <img
            src="/logo.png"
            alt="CropMining"
            className="w-52 sm:w-72 h-auto select-none mb-3"
          />
          <p className="text-sm sm:text-base font-medium text-brown/85 max-w-xl">
            Smart crop recommendation from soil and weather data
          </p>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-7 sm:py-10">
        {error && (
          <div className="mb-6 rounded-xl border border-primary/40 bg-cream px-4 py-3 text-sm text-brown animate-fade-in">
            {error}
          </div>
        )}

        {loadingMeta || !meta || !values ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
            <div className="lg:col-span-5 rounded-2xl border border-brown/10 bg-cream/60 p-6 h-96 animate-pulse" />
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-brown/10 bg-cream/60 p-6 h-40 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-brown/10 bg-cream/60 p-6 h-32 animate-pulse" />
                <div className="rounded-2xl border border-brown/10 bg-cream/60 p-6 h-32 animate-pulse" />
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left card: 7 sliders + numeric input + typical example dropdown */}
            <section
              aria-label="Field conditions"
              className="lg:col-span-5 rounded-2xl border border-brown/12 bg-cream p-5 sm:p-6 shadow-card animate-fade-in"
            >
              <div className="flex items-start justify-between gap-3 mb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65 mb-1">
                    Soil &amp; Weather
                  </p>
                  <h2 className="font-display text-xl font-semibold text-brown leading-tight">
                    Field conditions
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-brown/10 px-2.5 py-1 text-[11px] font-medium text-brown/75">
                  <span className="h-1.5 w-1.5 rounded-full bg-green" />
                  Live
                </span>
              </div>

              <div className="mb-6">
                <label
                  htmlFor="typical-example"
                  className="block text-xs font-semibold uppercase tracking-wider text-brown/75 mb-2"
                >
                  Load a typical example
                </label>
                <select
                  id="typical-example"
                  value={example}
                  onChange={(e) => handleExampleChange(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-brown/20 bg-surface px-3.5 py-2 text-sm font-medium text-brown focus:outline-none focus:border-primary transition-colors"
                >
                  <option value="None">Median baseline (None)</option>
                  {meta.crops.map((crop) => (
                    <option key={crop} value={crop}>
                      {formatCropName(crop)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-4">
                {meta.feature_order.map((key) => {
                  const f = meta.features[key];
                  const val = values[key];
                  const clamped = Math.max(f.min, Math.min(f.max, val));
                  const pct = ((clamped - f.min) / (f.max - f.min)) * 100;
                  return (
                    <div key={key} className="pt-1 border-t border-brown/10 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <label
                          htmlFor={`slider-${key}`}
                          className="text-sm font-medium text-brown"
                        >
                          {f.label}
                        </label>
                        <input
                          aria-label={`${f.label} value`}
                          type="number"
                          step={f.step}
                          value={val}
                          onChange={(e) => handleValueChange(key, e.target.value)}
                          className="cm-num w-20 rounded-lg border border-brown/15 bg-surface px-2.5 py-1 text-right text-sm font-semibold tabular-nums text-brown focus:outline-none focus:border-primary"
                        />
                      </div>
                      <input
                        id={`slider-${key}`}
                        type="range"
                        min={f.min}
                        max={f.max}
                        step={f.step}
                        value={clamped}
                        onChange={(e) => handleValueChange(key, e.target.value)}
                        style={{
                          background: `linear-gradient(to right, #F5A623 0%, #F5A623 ${pct}%, #FFFFFF ${pct}%, #FFFFFF 100%)`,
                        }}
                        className="cm-slider border border-brown/15"
                      />
                      <div className="flex justify-between text-[11px] text-brown/55 mt-1 tabular-nums">
                        <span>{f.min}</span>
                        <span>{f.max}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right column: featured #1 + #2/#3 + warnings + collapsibles */}
            <section className="lg:col-span-7 space-y-5 animate-fade-in">
              <div>
                <div className="flex items-end justify-between gap-3 mb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65 mb-1">
                      Recommendations
                    </p>
                    <h2 className="font-display text-xl font-semibold text-brown leading-tight">
                      Top 3 recommended crops
                    </h2>
                  </div>
                  {predicting && (
                    <span className="text-xs font-medium text-brown/60">Updating…</span>
                  )}
                </div>

                {/* Featured #1 Hero Result Card */}
                {topResult && (
                  <div className="rounded-2xl border border-green/40 bg-surface p-5 sm:p-6 shadow-card mb-4 transition-all duration-300">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 border border-green/35 px-3 py-1 text-xs font-semibold text-brown">
                        <span className="h-2 w-2 rounded-full bg-green" />
                        #1 Best Match
                      </span>
                      <span className="text-xs font-medium text-brown/65">
                        Model confidence
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
                      <h3 className="font-display text-3xl sm:text-4xl font-semibold text-brown tracking-tight">
                        {formatCropName(topResult.crop)}
                      </h3>
                      <span className="text-3xl sm:text-4xl font-bold tabular-nums text-brown">
                        {Math.max(0, Math.min(100, topResult.probability * 100)).toFixed(1)}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-cream overflow-hidden">
                      <div
                        className="h-full rounded-full bg-green transition-all duration-500 ease-out"
                        style={{
                          width: `${Math.max(0, Math.min(100, topResult.probability * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* #2 and #3 Alternative Result Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {secondaryResults.map((item, idx) => {
                    const rank = idx + 2;
                    const pct = Math.max(0, Math.min(100, item.probability * 100));
                    return (
                      <div
                        key={`${rank}-${item.crop}`}
                        className="rounded-2xl border border-brown/12 bg-surface p-5 shadow-card transition-all duration-300"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center rounded-full bg-cream border border-brown/10 px-2.5 py-0.5 text-[11px] font-semibold text-brown/80">
                            #{rank} Alternative
                          </span>
                          <span className="text-xs text-brown/60">Probability</span>
                        </div>

                        <div className="flex items-baseline justify-between gap-2 mt-2 mb-3">
                          <h3 className="font-display text-xl font-semibold text-brown truncate">
                            {formatCropName(item.crop)}
                          </h3>
                          <span className="text-xl font-bold tabular-nums text-brown">
                            {pct.toFixed(1)}%
                          </span>
                        </div>

                        <div className="h-2 w-full rounded-full bg-cream overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Warnings */}
              {prediction?.low_confidence && (
                <div
                  role="status"
                  className="rounded-xl border border-primary/50 bg-cream px-4 py-3 text-sm text-brown animate-fade-in"
                >
                  <span className="font-semibold">Low confidence:</span> these
                  conditions sit between several crops. Treat the top 3 as
                  candidates, not a final answer.
                </div>
              )}

              {prediction && prediction.out_of_range.length > 0 && (
                <div
                  role="status"
                  className="rounded-xl border border-primary/50 bg-cream px-4 py-3 text-sm text-brown animate-fade-in"
                >
                  <span className="font-semibold">Out of range:</span>{" "}
                  {prediction.out_of_range.join(", ")} outside the training data
                  min/max.
                </div>
              )}

              {/* Collapsible: Compare with typical conditions */}
              <div className="rounded-2xl border border-brown/12 bg-surface shadow-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenCompare((v) => !v)}
                  aria-expanded={openCompare}
                  className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between text-left text-sm font-semibold text-brown hover:bg-cream/50 transition-colors"
                >
                  <span>Compare with typical conditions</span>
                  <span className="text-brown/70 text-lg leading-none">
                    {openCompare ? "−" : "+"}
                  </span>
                </button>
                {openCompare && topCrop && topProfile && (
                  <div className="px-5 pb-5 border-t border-brown/10 overflow-x-auto animate-fade-in">
                    <table className="w-full text-sm mt-3">
                      <thead>
                        <tr className="border-b border-brown/10 text-left text-[11px] uppercase tracking-wider text-brown/70">
                          <th className="py-2 pr-3 font-semibold">Feature</th>
                          <th className="py-2 px-3 font-semibold text-right">Yours</th>
                          <th className="py-2 px-3 font-semibold text-right">
                            Typical ({formatCropName(topCrop)})
                          </th>
                          <th className="py-2 pl-3 font-semibold text-right">Diff</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brown/10">
                        {meta.feature_order.map((key) => {
                          const diff = values[key] - topProfile[key];
                          const diffStr = formatDiff(key, diff);
                          return (
                            <tr key={key}>
                              <td className="py-2.5 pr-3 text-brown">
                                {meta.features[key].label}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums font-medium text-brown">
                                {formatValue(key, values[key])}
                              </td>
                              <td className="py-2.5 px-3 text-right tabular-nums text-brown/80">
                                {formatValue(key, topProfile[key])}
                              </td>
                              <td
                                className={`py-2.5 pl-3 text-right tabular-nums font-semibold ${
                                  diffStr === "0" ? "text-green" : "text-primary"
                                }`}
                              >
                                {diffStr}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Collapsible: About the model and its limits */}
              <div className="rounded-2xl border border-brown/12 bg-surface shadow-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenAbout((v) => !v)}
                  aria-expanded={openAbout}
                  className="w-full min-h-[48px] px-5 py-3.5 flex items-center justify-between text-left text-sm font-semibold text-brown hover:bg-cream/50 transition-colors"
                >
                  <span>About the model and its limits</span>
                  <span className="text-brown/70 text-lg leading-none">
                    {openAbout ? "−" : "+"}
                  </span>
                </button>
                {openAbout && (
                  <div className="px-5 pb-5 pt-3 border-t border-brown/10 text-sm leading-relaxed text-brown/90 space-y-2.5 animate-fade-in">
                    <p>
                      <span className="font-semibold text-brown">Model:</span>{" "}
                      Gaussian Naive Bayes chosen after comparing KNN, Naive
                      Bayes, Decision Tree, Random Forest, and SVM; test accuracy{" "}
                      <span className="font-semibold">99.55%</span> (440
                      samples), 5-fold CV{" "}
                      <span className="font-semibold">99.49%</span>.
                    </p>
                    <p>
                      <span className="font-semibold text-brown">Limits:</span>{" "}
                      only 7 features, very clean dataset, probabilities tend to
                      be overconfident (trust the ranking more than exact
                      percentages), data not specific to Pakistan.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-brown/10 bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 text-center text-xs text-brown/70">
          CropMining · AI Theory PBL · Dataset: Crop Recommendation Dataset
          (Kaggle, Atharva Ingle)
        </div>
      </footer>
    </div>
  );
}
