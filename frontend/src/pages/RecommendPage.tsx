import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiUnavailableError,
  fetchMeta,
  fetchSamples,
  formatCropName,
  predictCrop,
  predictCsv,
} from "../api";
import type {
  CsvPredictResponse,
  FeatureKey,
  MetaResponse,
  PredictResponse,
  TestSample,
} from "../types";

type TabId = "sliders" | "sample" | "csv";

function formatValue(key: FeatureKey, value: number): string {
  if (key === "N" || key === "P" || key === "K") {
    return String(Math.round(value));
  }
  return value.toFixed(1);
}

function formatDiff(key: FeatureKey, diff: number): string {
  const rounded =
    key === "N" || key === "P" || key === "K"
      ? Math.round(diff)
      : Number(diff.toFixed(1));
  if (rounded === 0) return "0";
  const prefix = rounded > 0 ? "+" : "";
  return key === "N" || key === "P" || key === "K"
    ? `${prefix}${rounded}`
    : `${prefix}${rounded.toFixed(1)}`;
}

export default function RecommendPage() {
  const [tab, setTab] = useState<TabId>("sliders");
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [samples, setSamples] = useState<TestSample[]>([]);
  const [selectedSampleId, setSelectedSampleId] = useState<number | null>(null);

  const [example, setExample] = useState<string>("rice");
  const [values, setValues] = useState<Record<FeatureKey, number> | null>(null);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const [serverWaking, setServerWaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [openCompare, setOpenCompare] = useState(false);

  // CSV tab state
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvLoading, setCsvLoading] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvResult, setCsvResult] = useState<CsvPredictResponse | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const loadInitial = useCallback(async () => {
    setLoadingMeta(true);
    setServerWaking(false);
    setError(null);
    try {
      const [metaData, samplesData] = await Promise.all([
        fetchMeta(),
        fetchSamples(),
      ]);
      setMeta(metaData);
      setSamples(samplesData.samples);
      if (samplesData.samples.length > 0) {
        setSelectedSampleId(samplesData.samples[0].id);
      }

      const defaultCrop = metaData.crops.includes("rice") ? "rice" : "None";
      setExample(defaultCrop);
      if (defaultCrop !== "None" && metaData.profiles[defaultCrop]) {
        setValues({ ...metaData.profiles[defaultCrop] });
      } else {
        const medians = {} as Record<FeatureKey, number>;
        for (const f of metaData.feature_order) {
          medians[f] = metaData.features[f].median;
        }
        setValues(medians);
      }
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        setServerWaking(true);
      } else {
        setError(err instanceof Error ? err.message : "Failed to load metadata.");
      }
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const activeSample = useMemo(() => {
    if (!samples.length || selectedSampleId === null) return null;
    return samples.find((s) => s.id === selectedSampleId) ?? samples[0];
  }, [samples, selectedSampleId]);

  const activeInputs = useMemo<Record<FeatureKey, number> | null>(() => {
    if (tab === "sample" && activeSample) {
      return {
        N: activeSample.N,
        P: activeSample.P,
        K: activeSample.K,
        temperature: activeSample.temperature,
        humidity: activeSample.humidity,
        ph: activeSample.ph,
        rainfall: activeSample.rainfall,
      };
    }
    return values;
  }, [tab, activeSample, values]);

  const runPrediction = useCallback(async (payload: Record<FeatureKey, number>) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setPredicting(true);
    try {
      const res = await predictCrop(payload, controller.signal);
      setPrediction(res);
      setServerWaking(false);
      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (err instanceof ApiUnavailableError) {
        setServerWaking(true);
      } else {
        setError(err instanceof Error ? err.message : "Prediction failed.");
      }
    } finally {
      setPredicting(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "csv" || !activeInputs) return;
    const timer = window.setTimeout(() => {
      runPrediction(activeInputs);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [tab, activeInputs, runPrediction]);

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

  const handleRandomSample = () => {
    if (!samples.length) return;
    const next = samples[Math.floor(Math.random() * samples.length)];
    setSelectedSampleId(next.id);
  };

  const handleCsvSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!csvFile) {
      setCsvError("Please choose a .csv file first.");
      return;
    }
    setCsvLoading(true);
    setCsvError(null);
    try {
      const data = await predictCsv(csvFile);
      setCsvResult(data);
      setServerWaking(false);
    } catch (err) {
      if (err instanceof ApiUnavailableError) {
        setServerWaking(true);
      } else {
        setCsvError(err instanceof Error ? err.message : "CSV prediction failed.");
      }
    } finally {
      setCsvLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const header = "N,P,K,temperature,humidity,ph,rainfall";
    const rows = [
      "90,42,43,20.9,82.0,6.5,203.0",
      "104,18,30,23.6,60.3,6.8,140.9",
      "22,67,78,17.2,16.6,8.0,79.9",
    ];
    const blob = new Blob([[header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cropmining_sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadResultsCsv = () => {
    if (!csvResult) return;
    const header =
      "row,N,P,K,temperature,humidity,ph,rainfall,top_crop,probability,low_confidence,out_of_range";
    const lines = csvResult.results.map((r) =>
      [
        r.row,
        r.inputs.N,
        r.inputs.P,
        r.inputs.K,
        r.inputs.temperature,
        r.inputs.humidity,
        r.inputs.ph,
        r.inputs.rainfall,
        r.top_crop,
        (r.probability * 100).toFixed(2) + "%",
        r.low_confidence,
        `"${r.out_of_range.join("; ")}"`,
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cropmining_predictions.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const topResult = prediction?.top_crops[0] ?? null;
  const secondaryResults = prediction?.top_crops.slice(1, 3) ?? [];
  const topCrop = topResult?.crop ?? null;
  const topProfile = useMemo(() => {
    if (!meta || !topCrop) return null;
    return meta.profiles[topCrop] ?? null;
  }, [meta, topCrop]);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Page Header */}
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
          Live Recommender
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
          Recommend a crop for your field
        </h1>
        <p className="mt-2 text-sm sm:text-base text-brown/80 max-w-2xl">
          Tune the 7 soil &amp; weather sliders, test a held-out sample from our
          440-row test split, or upload a batch CSV.
        </p>
      </div>

      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label="Input mode"
        className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-brown/12 bg-cream p-1.5 mb-7"
      >
        {(
          [
            { id: "sliders", label: "Sliders" },
            { id: "sample", label: "Real test sample" },
            { id: "csv", label: "CSV upload" },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-brown text-surface shadow-card"
                  : "text-brown/80 hover:bg-surface/70 hover:text-brown"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Server waking / error banner */}
      {serverWaking && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-primary/50 bg-cream px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-brown"
        >
          <div>
            <p className="font-semibold">Waking the prediction server…</p>
            <p className="text-xs text-brown/75 mt-0.5">
              The backend may be starting up or offline. Other pages (Models,
              Robustness, Dataset, About) work without the backend.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!meta) loadInitial();
              else if (activeInputs) runPrediction(activeInputs);
            }}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-surface hover:bg-brown transition-colors min-h-[40px]"
          >
            Retry connection
          </button>
        </div>
      )}

      {error && !serverWaking && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-primary/50 bg-cream px-5 py-3.5 text-sm text-brown"
        >
          {error}
        </div>
      )}

      {tab === "csv" ? (
        /* CSV Upload Tab */
        <div className="space-y-6">
          <form
            onSubmit={handleCsvSubmit}
            className="rounded-2xl border border-brown/12 bg-cream p-6 shadow-card space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-brown">
                  Batch CSV prediction
                </h2>
                <p className="text-xs sm:text-sm text-brown/75 mt-1">
                  Required headers:{" "}
                  <code className="font-mono text-xs bg-surface px-1.5 py-0.5 rounded border border-brown/10">
                    N,P,K,temperature,humidity,ph,rainfall
                  </code>{" "}
                  (max 1,000 rows).
                </p>
              </div>
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="text-xs font-semibold text-brown underline underline-offset-4 hover:text-primary"
              >
                Download sample CSV
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="file"
                accept=".csv,text/csv"
                aria-label="Upload CSV file"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
                className="flex-1 rounded-xl border border-brown/20 bg-surface px-3.5 py-2.5 text-sm text-brown file:mr-3 file:rounded-lg file:border-0 file:bg-cream file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brown"
              />
              <button
                type="submit"
                disabled={csvLoading}
                className="min-h-[44px] rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-surface shadow-card hover:bg-brown disabled:opacity-60 transition-colors"
              >
                {csvLoading ? "Predicting…" : "Predict CSV"}
              </button>
            </div>

            {csvError && (
              <p className="text-sm font-medium text-brown bg-surface border border-primary/40 rounded-xl px-4 py-2.5">
                {csvError}
              </p>
            )}
          </form>

          {csvResult && (
            <div className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 className="text-lg font-bold text-brown">
                  Batch results ({csvResult.count} rows)
                </h3>
                <button
                  type="button"
                  onClick={downloadResultsCsv}
                  className="min-h-[40px] rounded-xl border border-brown/20 bg-cream px-4 py-2 text-xs font-semibold text-brown hover:bg-primary hover:text-surface transition-colors"
                >
                  Download results CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-brown/15 text-left text-xs uppercase tracking-wider text-brown/70">
                      <th className="py-2.5 pr-3">Row</th>
                      <th className="py-2.5 px-3">Top Crop</th>
                      <th className="py-2.5 px-3 text-right">Probability</th>
                      <th className="py-2.5 pl-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brown/10">
                    {csvResult.results.map((r) => (
                      <tr key={r.row}>
                        <td className="py-2.5 pr-3 tabular-nums text-brown/75">
                          {r.row}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-brown">
                          {formatCropName(r.top_crop)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-medium text-brown">
                          {(r.probability * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 pl-3 text-xs text-brown/75">
                          {r.low_confidence && "Low confidence. "}
                          {r.out_of_range.length > 0 &&
                            `Out of range: ${r.out_of_range.join(", ")}`}
                          {!r.low_confidence && r.out_of_range.length === 0 && "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : loadingMeta || !meta || !activeInputs ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-brown/10 bg-cream/60 p-6 h-96 animate-pulse" />
          <div className="lg:col-span-7 rounded-2xl border border-brown/10 bg-cream/60 p-6 h-96 animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Panel: Sliders OR Real test sample */}
          <section
            aria-label="Field inputs"
            className="lg:col-span-5 rounded-2xl border border-brown/12 bg-cream p-5 sm:p-6 shadow-card"
          >
            {tab === "sliders" ? (
              <>
                <div className="flex items-start justify-between gap-3 mb-5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65 mb-1">
                      Soil &amp; Weather
                    </p>
                    <h2 className="text-lg font-bold text-brown">
                      Field conditions
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-surface border border-brown/10 px-2.5 py-1 text-[11px] font-medium text-brown/75">
                    <span className="h-1.5 w-1.5 rounded-full bg-green" />
                    250ms live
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
                    className="w-full min-h-[44px] rounded-xl border border-brown/20 bg-surface px-3.5 py-2 text-sm font-medium text-brown focus:outline-none focus:border-primary"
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
                    const val = activeInputs[key];
                    const clamped = Math.max(f.min, Math.min(f.max, val));
                    const pct = ((clamped - f.min) / (f.max - f.min)) * 100;
                    return (
                      <div
                        key={key}
                        className="pt-1 border-t border-brown/10 first:border-t-0 first:pt-0"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <label
                            htmlFor={`slider-${key}`}
                            className="text-sm font-medium text-brown"
                          >
                            {f.label}
                          </label>
                          <input
                            aria-label={`${f.label} numeric input`}
                            type="number"
                            step={f.step}
                            value={val}
                            onChange={(e) =>
                              handleValueChange(key, e.target.value)
                            }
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
                          onChange={(e) =>
                            handleValueChange(key, e.target.value)
                          }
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
              </>
            ) : (
              /* Real test sample tab */
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65 mb-1">
                  Held-out Test Split
                </p>
                <h2 className="text-lg font-bold text-brown mb-4">
                  Pick a real test sample
                </h2>

                <div className="flex gap-2 mb-5">
                  <select
                    aria-label="Select test sample"
                    value={activeSample?.id ?? ""}
                    onChange={(e) => setSelectedSampleId(Number(e.target.value))}
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-brown/20 bg-surface px-3 py-2 text-sm font-medium text-brown"
                  >
                    {samples.map((s) => (
                      <option key={s.id} value={s.id}>
                        Row #{s.id} · {formatCropName(s.true_crop)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleRandomSample}
                    className="min-h-[44px] rounded-xl border border-brown/20 bg-surface px-3.5 text-xs font-semibold text-brown hover:bg-primary hover:text-surface transition-colors"
                  >
                    Random
                  </button>
                </div>

                {activeSample && (
                  <div className="rounded-xl border border-brown/12 bg-surface p-4 space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-brown/10">
                      <span className="text-xs font-semibold uppercase tracking-wider text-brown/65">
                        True crop label
                      </span>
                      <span className="rounded-full bg-green/15 border border-green/35 px-3 py-0.5 text-xs font-bold text-brown">
                        {formatCropName(activeSample.true_crop)}
                      </span>
                    </div>
                    {meta.feature_order.map((f) => (
                      <div
                        key={f}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-brown/75">
                          {meta.features[f].label}
                        </span>
                        <span className="font-semibold tabular-nums text-brown">
                          {formatValue(f, activeInputs[f])}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Right Panel: Top-3 cards + What each model says + Warnings + Compare */}
          <section className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex items-end justify-between gap-3 mb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brown/65 mb-1">
                    Final Model (GaussianNB)
                  </p>
                  <h2 className="text-xl font-bold text-brown">
                    Top 3 recommended crops
                  </h2>
                </div>
                {predicting && (
                  <span className="text-xs font-medium text-brown/60">
                    Updating…
                  </span>
                )}
              </div>

              {topResult && (
                <div className="rounded-2xl border border-green/40 bg-surface p-5 sm:p-6 shadow-card mb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green/15 border border-green/35 px-3 py-1 text-xs font-semibold text-brown">
                      <span className="h-2 w-2 rounded-full bg-green" />
                      #1 Best Match
                    </span>
                    {tab === "sample" && activeSample && (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                          topResult.crop === activeSample.true_crop
                            ? "bg-green/15 border-green/35 text-brown"
                            : "bg-primary/15 border-primary/40 text-brown"
                        }`}
                      >
                        {topResult.crop === activeSample.true_crop
                          ? "Matches true label"
                          : `True: ${formatCropName(activeSample.true_crop)}`}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
                    <h3 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
                      {formatCropName(topResult.crop)}
                    </h3>
                    <span className="text-3xl sm:text-4xl font-extrabold tabular-nums text-brown">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {secondaryResults.map((item, idx) => {
                  const rank = idx + 2;
                  const pct = Math.max(0, Math.min(100, item.probability * 100));
                  return (
                    <div
                      key={`${rank}-${item.crop}`}
                      className="rounded-2xl border border-brown/12 bg-surface p-5 shadow-card"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center rounded-full bg-cream border border-brown/10 px-2.5 py-0.5 text-[11px] font-semibold text-brown/80">
                          #{rank} Alternative
                        </span>
                        <span className="text-xs text-brown/60">Probability</span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 mt-2 mb-3">
                        <h3 className="text-xl font-bold text-brown truncate">
                          {formatCropName(item.crop)}
                        </h3>
                        <span className="text-xl font-extrabold tabular-nums text-brown">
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
                className="rounded-xl border border-primary/50 bg-cream px-4 py-3 text-sm text-brown"
              >
                <span className="font-semibold">Low confidence (&lt; 60%):</span>{" "}
                these conditions sit between several crops. Treat the top 3 as
                candidates, not a final answer.
              </div>
            )}

            {prediction && prediction.out_of_range.length > 0 && (
              <div
                role="status"
                className="rounded-xl border border-primary/50 bg-cream px-4 py-3 text-sm text-brown"
              >
                <span className="font-semibold">Out of range:</span>{" "}
                {prediction.out_of_range.join(", ")} outside the training data
                min/max.
              </div>
            )}

            {/* What each model says (5 rows) */}
            {prediction && prediction.model_predictions.length > 0 && (
              <div className="rounded-2xl border border-brown/12 bg-surface p-5 shadow-card">
                <h3 className="text-sm font-bold text-brown mb-3">
                  What each model says
                </h3>
                <div className="divide-y divide-brown/10">
                  {prediction.model_predictions.map((m) => (
                    <div
                      key={m.model}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span className="font-medium text-brown">{m.model}</span>
                      <div className="flex items-center gap-2.5">
                        <span className="font-semibold text-brown">
                          {formatCropName(m.top1)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${
                            m.agrees_with_final
                              ? "bg-green/15 border-green/35 text-brown"
                              : "bg-primary/15 border-primary/40 text-brown"
                          }`}
                        >
                          {m.agrees_with_final ? "Agree" : "Disagree"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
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
                <div className="px-5 pb-5 border-t border-brown/10 overflow-x-auto">
                  <table className="w-full text-sm mt-3">
                    <thead>
                      <tr className="border-b border-brown/10 text-left text-[11px] uppercase tracking-wider text-brown/70">
                        <th className="py-2 pr-3 font-semibold">Feature</th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Yours
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Typical ({formatCropName(topCrop)})
                        </th>
                        <th className="py-2 pl-3 font-semibold text-right">
                          Diff
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brown/10">
                      {meta.feature_order.map((key) => {
                        const diff = activeInputs[key] - topProfile[key];
                        const diffStr = formatDiff(key, diff);
                        return (
                          <tr key={key}>
                            <td className="py-2.5 pr-3 text-brown">
                              {meta.features[key].label}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-medium text-brown">
                              {formatValue(key, activeInputs[key])}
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
          </section>
        </div>
      )}
    </div>
  );
}
