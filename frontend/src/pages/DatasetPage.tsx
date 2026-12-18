import { useState } from "react";
import resultsData from "../data/cropmining_results.json";
import { formatCropName } from "../api";

type FeatureKey =
  | "N"
  | "P"
  | "K"
  | "temperature"
  | "humidity"
  | "ph"
  | "rainfall";

const FEATURE_ORDER = resultsData.meta.features as FeatureKey[];
const FEATURE_LABELS: Record<FeatureKey, string> = {
  N: "Nitrogen (N)",
  P: "Phosphorus (P)",
  K: "Potassium (K)",
  temperature: "Temperature (°C)",
  humidity: "Humidity (%)",
  ph: "Soil pH",
  rainfall: "Rainfall (mm)",
};

function corrBgStyle(val: number): React.CSSProperties {
  if (val === 1) return { backgroundColor: "rgba(94, 85, 64, 0.14)" };
  if (val >= 0) {
    return { backgroundColor: `rgba(109, 179, 63, ${0.1 + val * 0.6})` };
  }
  return {
    backgroundColor: `rgba(245, 166, 35, ${0.1 + Math.abs(val) * 0.6})`,
  };
}

export default function DatasetPage() {
  const [selectedCrop, setSelectedCrop] = useState<string>("rice");

  const features = resultsData.features as Record<
    FeatureKey,
    { min: number; max: number; mean: number; std: number; skew: number; iqr_outliers: number }
  >;
  const correlation = resultsData.correlation as Record<
    FeatureKey,
    Record<FeatureKey, number>
  >;
  const cropProfiles = resultsData.crop_profiles as Record<
    string,
    { median: Record<FeatureKey, number>; mean: Record<FeatureKey, number> }
  >;
  const importance = resultsData.feature_importance as Record<
    string,
    { RF: number; Perm: number }
  >;

  const crops = resultsData.meta.classes;
  const importanceOrder = Object.keys(importance);

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
          Dataset Explorer
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
          Inside the 2,200 field samples
        </h1>
        <p className="mt-2 text-sm sm:text-base text-brown/80 max-w-2xl">
          22 balanced crop classes (100 rows each), 7 numeric soil and weather
          features, zero missing values, and zero duplicate rows.
        </p>
      </div>

      {/* Class Balance */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-brown">
            Class balance (22 crops × 100)
          </h2>
          <span className="text-xs font-semibold text-brown/70 tabular-nums">
            Total: {resultsData.meta.samples.toLocaleString()} samples
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {crops.map((crop) => (
            <div
              key={crop}
              className="rounded-xl border border-brown/10 bg-cream/60 px-3 py-2"
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-brown truncate">
                  {formatCropName(crop)}
                </span>
                <span className="tabular-nums text-brown/75">
                  {resultsData.meta.per_class}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface overflow-hidden">
                <div className="h-full w-full rounded-full bg-green" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7 Feature Cards */}
      <section>
        <h2 className="text-lg font-bold text-brown mb-4">
          7 feature distributions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURE_ORDER.map((key) => {
            const f = features[key];
            return (
              <div
                key={key}
                className="rounded-2xl border border-brown/12 bg-surface p-5 shadow-card"
              >
                <h3 className="text-sm font-bold text-brown mb-3">
                  {FEATURE_LABELS[key]}
                </h3>
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-brown/70">Range</dt>
                    <dd className="font-semibold tabular-nums">
                      {f.min} – {f.max}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brown/70">Mean</dt>
                    <dd className="font-semibold tabular-nums">{f.mean}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brown/70">Skewness</dt>
                    <dd className="font-semibold tabular-nums">{f.skew}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brown/70">IQR outliers</dt>
                    <dd className="font-semibold tabular-nums">
                      {f.iqr_outliers}
                    </dd>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      </section>

      {/* Correlation Heatmap + Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Correlation Heatmap */}
        <section className="lg:col-span-7 rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-bold text-brown">
                Feature correlation matrix
              </h2>
              <p className="text-xs text-brown/75">
                Notable pair:{" "}
                <strong className="text-brown">P–K correlation = 0.74</strong>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left text-brown/70 font-semibold" />
                  {FEATURE_ORDER.map((col) => (
                    <th
                      key={col}
                      className="p-2 text-center font-semibold text-brown"
                    >
                      {col === "temperature"
                        ? "Temp"
                        : col === "humidity"
                          ? "Hum"
                          : col === "rainfall"
                            ? "Rain"
                            : col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FEATURE_ORDER.map((row) => (
                  <tr key={row}>
                    <th
                      scope="row"
                      className="p-2 text-left font-semibold text-brown whitespace-nowrap"
                    >
                      {row === "temperature"
                        ? "Temp"
                        : row === "humidity"
                          ? "Hum"
                          : row === "rainfall"
                            ? "Rain"
                            : row}
                    </th>
                    {FEATURE_ORDER.map((col) => {
                      const val = correlation[row][col];
                      const isPK =
                        (row === "P" && col === "K") ||
                        (row === "K" && col === "P");
                      return (
                        <td
                          key={col}
                          style={corrBgStyle(val)}
                          className={`p-2 text-center tabular-nums border border-brown/10 ${
                            isPK
                              ? "ring-2 ring-inset ring-brown font-extrabold"
                              : "font-medium"
                          }`}
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Feature Importance Bars */}
        <section className="lg:col-span-5 rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
          <h2 className="text-lg font-bold text-brown mb-1">
            Feature importance
          </h2>
          <p className="text-xs text-brown/75 mb-5">
            Random Forest impurity importance vs. test-set Permutation
            importance.
          </p>

          <div className="space-y-4">
            {importanceOrder.map((key) => {
              const fKey = key as FeatureKey;
              const item = importance[key];
              const rfPct = Math.min(100, (item.RF / 0.25) * 100);
              const permPct = Math.min(100, (item.Perm / 0.25) * 100);
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold text-brown">
                    <span>{FEATURE_LABELS[fKey]}</span>
                    <span className="tabular-nums text-brown/75">
                      RF {(item.RF * 100).toFixed(1)}% · Perm{" "}
                      {(item.Perm * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-cream overflow-hidden">
                      <div
                        className="h-full rounded-full bg-green"
                        style={{ width: `${rfPct}%` }}
                      />
                    </div>
                    <div className="h-2 w-full rounded-full bg-cream overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${permPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-4 mt-5 pt-4 border-t border-brown/10 text-xs text-brown/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green" />
              Random Forest
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              Permutation
            </span>
          </div>
        </section>
      </div>

      {/* Crop Profile Explorer */}
      <section className="rounded-2xl border border-brown/12 bg-cream p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-brown">
              Crop profile explorer
            </h2>
            <p className="text-xs sm:text-sm text-brown/75">
              Normalised mean profile (0–100% of feature range) vs. overall
              dataset mean.
            </p>
          </div>
          <select
            aria-label="Select crop profile"
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            className="min-h-[42px] rounded-xl border border-brown/20 bg-surface px-3.5 py-2 text-sm font-semibold text-brown"
          >
            {crops.map((c) => (
              <option key={c} value={c}>
                {formatCropName(c)}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-4 bg-surface rounded-2xl border border-brown/10 p-5">
          {FEATURE_ORDER.map((key) => {
            const f = features[key];
            const span = f.max - f.min || 1;
            const cropMean = cropProfiles[selectedCrop].mean[key];
            const cropNorm = Math.max(
              0,
              Math.min(100, ((cropMean - f.min) / span) * 100)
            );
            const dsNorm = Math.max(
              0,
              Math.min(100, ((f.mean - f.min) / span) * 100)
            );
            return (
              <div key={key}>
                <div className="flex flex-wrap justify-between gap-2 text-xs mb-1.5">
                  <span className="font-semibold text-brown">
                    {FEATURE_LABELS[key]}
                  </span>
                  <span className="tabular-nums text-brown/80">
                    {formatCropName(selectedCrop)}: <strong>{cropMean}</strong>{" "}
                    · Dataset mean: {f.mean}
                  </span>
                </div>
                <div className="relative h-3 w-full rounded-full bg-cream overflow-hidden">
                  <div
                    className="h-full rounded-full bg-green transition-all duration-300"
                    style={{ width: `${cropNorm}%` }}
                  />
                  <div
                    title={`Dataset mean: ${f.mean}`}
                    className="absolute top-0 bottom-0 w-0.5 bg-brown"
                    style={{ left: `${dsNorm}%` }}
                  />
                </div>
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-brown/75">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green" />
              {formatCropName(selectedCrop)} mean
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-0.5 bg-brown" />
              Dataset mean marker
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
