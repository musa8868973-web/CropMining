import { useMemo, useState } from "react";
import resultsData from "../data/cropmining_results.json";
import { formatCropName } from "../api";

type ModelName = "Naive Bayes" | "Random Forest" | "SVM" | "KNN" | "Decision Tree";
type MetricKey = "Accuracy" | "F1" | "CV mean" | "ROC-AUC" | "Noise 0.5";

const MODELS = resultsData.rank_order as ModelName[];
const METRICS: MetricKey[] = ["Accuracy", "F1", "CV mean", "ROC-AUC", "Noise 0.5"];

function pct(v: number): string {
  return `${(v * 100).toFixed(2)}%`;
}

function rankCellClass(rank: number): string {
  if (rank <= 1.5) return "bg-green/25 text-brown font-bold";
  if (rank <= 2.5) return "bg-green/12 text-brown font-semibold";
  if (rank <= 3.5) return "bg-cream text-brown";
  return "bg-primary/15 text-brown";
}

export default function ModelsPage() {
  const [metric, setMetric] = useState<MetricKey>("Accuracy");
  const [cmModel, setCmModel] = useState<ModelName>("Naive Bayes");
  const [cmMode, setCmMode] = useState<"counts" | "percent">("counts");
  const [hoveredCell, setHoveredCell] = useState<{
    r: number;
    c: number;
    count: number;
    rowPct: number;
  } | null>(null);

  const meta = resultsData.meta;
  const scorecard = resultsData.scorecard as Record<
    ModelName,
    Record<string, number>
  >;
  const ranks = resultsData.ranks as Record<ModelName, Record<string, number>>;
  const baseline = resultsData.baseline as Record<
    ModelName,
    { Accuracy: number; F1: number; CVmean: number; CVstd: number; Errors: number }
  >;
  const tuning = resultsData.tuning as Record<
    ModelName,
    { baseline_acc: number; tuned_acc: number; best_cv: number }
  >;
  const rocAuc = resultsData.roc_auc as Record<ModelName, number>;

  const sortedForMetric = useMemo(() => {
    return [...MODELS].sort(
      (a, b) => scorecard[b][metric] - scorecard[a][metric]
    );
  }, [metric, scorecard]);

  const cmLabels = resultsData.confusion_baseline.labels;
  const cmMatrix = (
    resultsData.confusion_baseline.matrices as Record<ModelName, number[][]>
  )[cmModel];
  const rowTotals = useMemo(
    () => cmMatrix.map((row) => row.reduce((acc, v) => acc + v, 0)),
    [cmMatrix]
  );

  const nbScore = scorecard["Naive Bayes"];
  const nbRanks = ranks["Naive Bayes"];

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
          Model Comparison
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
          How the 5 models performed
        </h1>
        <p className="mt-2 text-sm sm:text-base text-brown/80 max-w-2xl">
          Every model was evaluated on the same stratified 80/20 split (1,760
          train / 440 test, seed 42) with scaling inside a Pipeline.
        </p>
      </div>

      {/* Top Row: Winner Card + Score Comparison Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Winner Card */}
        <div className="lg:col-span-5 rounded-2xl bg-brown text-surface p-6 sm:p-7 shadow-card flex flex-col justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-green px-3 py-1 text-xs font-bold text-surface">
              Final Winner
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight">
              {meta.final_model}
            </h2>
            <p className="mt-2 text-sm text-cream/85 leading-relaxed">
              {meta.tie_note}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-6 mt-6 border-t border-surface/15">
            <div>
              <p className="text-2xl font-extrabold tabular-nums text-primary">
                {pct(nbScore.Accuracy)}
              </p>
              <p className="text-xs text-cream/80 mt-0.5">Test accuracy</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold tabular-nums text-green">
                {pct(nbScore["CV mean"])}
              </p>
              <p className="text-xs text-cream/80 mt-0.5">5-fold CV mean</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums">
                {nbRanks["Mean rank (quality)"].toFixed(2)}
              </p>
              <p className="text-xs text-cream/80 mt-0.5">Quality rank</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums">
                {nbRanks["Mean rank (all)"].toFixed(2)}
              </p>
              <p className="text-xs text-cream/80 mt-0.5">Overall rank</p>
            </div>
          </div>
        </div>

        {/* Score Comparison Bars */}
        <div className="lg:col-span-7 rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-brown">Score comparison</h2>
              <p className="text-xs text-brown/70">
                Select a metric from the scorecard
              </p>
            </div>
            <select
              aria-label="Select comparison metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value as MetricKey)}
              className="min-h-[42px] rounded-xl border border-brown/20 bg-cream px-3.5 py-2 text-sm font-semibold text-brown"
            >
              {METRICS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            {sortedForMetric.map((m, idx) => {
              const val = scorecard[m][metric];
              const widthPct = Math.max(0, Math.min(100, val * 100));
              const isWinner = m === "Naive Bayes";
              return (
                <div key={m}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-semibold text-brown">
                      {idx + 1}. {m}
                    </span>
                    <span className="font-bold tabular-nums text-brown">
                      {metric === "ROC-AUC" ? val.toFixed(5) : pct(val)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-cream overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isWinner ? "bg-green" : "bg-primary"
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Baseline vs Tuned Table */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
        <h2 className="text-lg font-bold text-brown mb-1">
          Baseline vs. tuned performance
        </h2>
        <p className="text-xs sm:text-sm text-brown/75 mb-4">
          Held-out test set (440 samples) before and after GridSearchCV tuning,
          plus macro one-vs-rest ROC-AUC.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-brown/15 text-left text-xs uppercase tracking-wider text-brown/70">
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 px-3 text-right">Baseline Acc</th>
                <th className="py-2.5 px-3 text-right">Tuned Acc</th>
                <th className="py-2.5 px-3 text-right">5-Fold CV</th>
                <th className="py-2.5 px-3 text-right">F1 (macro)</th>
                <th className="py-2.5 px-3 text-right">ROC-AUC</th>
                <th className="py-2.5 pl-3 text-right">Errors / 440</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brown/10">
              {MODELS.map((m) => (
                <tr
                  key={m}
                  className={m === "Naive Bayes" ? "bg-green/10" : undefined}
                >
                  <td className="py-3 pr-4 font-semibold text-brown">{m}</td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {pct(tuning[m].baseline_acc)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums font-semibold">
                    {pct(tuning[m].tuned_acc)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {pct(baseline[m].CVmean)} ± {pct(baseline[m].CVstd)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {pct(baseline[m].F1)}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums">
                    {rocAuc[m].toFixed(5)}
                  </td>
                  <td className="py-3 pl-3 text-right tabular-nums">
                    {baseline[m].Errors}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Confusion Matrix (22x22 Heatmap) */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-brown">
              22 × 22 Confusion matrix
            </h2>
            <p className="text-xs sm:text-sm text-brown/75">
              Rows are true crops; columns are predictions (20 test samples per
              crop). Hover any cell for details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Select model for confusion matrix"
              value={cmModel}
              onChange={(e) => setCmModel(e.target.value as ModelName)}
              className="min-h-[42px] rounded-xl border border-brown/20 bg-cream px-3 py-2 text-sm font-semibold text-brown"
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-brown/15 bg-cream p-1">
              {(["counts", "percent"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCmMode(mode)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    cmMode === mode
                      ? "bg-brown text-surface"
                      : "text-brown/80 hover:text-brown"
                  }`}
                >
                  {mode === "counts" ? "Counts" : "Row %"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tooltip readout bar */}
        <div className="mb-3 rounded-xl border border-brown/10 bg-cream px-4 py-2 text-xs text-brown flex flex-wrap items-center justify-between gap-2 min-h-[36px]">
          {hoveredCell ? (
            <span>
              True: <strong>{formatCropName(cmLabels[hoveredCell.r])}</strong>{" "}
              → Predicted:{" "}
              <strong>{formatCropName(cmLabels[hoveredCell.c])}</strong> ·{" "}
              <strong className="tabular-nums">{hoveredCell.count}</strong>{" "}
              samples (
              <strong className="tabular-nums">
                {hoveredCell.rowPct.toFixed(1)}%
              </strong>
              )
            </span>
          ) : (
            <span className="text-brown/70">
              Hover or focus any cell in the 22×22 grid to inspect exact counts
              and row percentages.
            </span>
          )}
        </div>

        <div className="overflow-x-auto pb-2">
          <table className="border-collapse text-[10px] sm:text-[11px] mx-auto">
            <thead>
              <tr>
                <th className="p-1 text-left font-semibold text-brown/70 sticky left-0 bg-surface">
                  True \ Pred
                </th>
                {cmLabels.map((lbl) => (
                  <th
                    key={lbl}
                    className="p-1 font-medium text-brown/75 align-bottom"
                    title={formatCropName(lbl)}
                  >
                    <span className="block w-6 truncate -rotate-45 origin-bottom-left translate-x-2">
                      {lbl.slice(0, 4)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cmMatrix.map((row, r) => {
                const total = rowTotals[r] || 1;
                return (
                  <tr key={cmLabels[r]}>
                    <th
                      scope="row"
                      className="pr-2 py-0.5 text-left font-semibold text-brown sticky left-0 bg-surface whitespace-nowrap"
                    >
                      {formatCropName(cmLabels[r])}
                    </th>
                    {row.map((val, c) => {
                      const ratio = val / total;
                      const isDiag = r === c;
                      const bgStyle =
                        val === 0
                          ? undefined
                          : isDiag
                            ? { backgroundColor: `rgba(109, 179, 63, ${0.2 + ratio * 0.65})` }
                            : { backgroundColor: `rgba(245, 166, 35, ${0.2 + ratio * 0.7})` };
                      return (
                        <td
                          key={c}
                          tabIndex={0}
                          onMouseEnter={() =>
                            setHoveredCell({
                              r,
                              c,
                              count: val,
                              rowPct: ratio * 100,
                            })
                          }
                          onFocus={() =>
                            setHoveredCell({
                              r,
                              c,
                              count: val,
                              rowPct: ratio * 100,
                            })
                          }
                          style={bgStyle}
                          className={`w-6 h-6 text-center tabular-nums border border-brown/10 cursor-default ${
                            val === 0
                              ? "text-brown/25 bg-surface"
                              : "text-brown font-semibold"
                          }`}
                        >
                          {val === 0
                            ? "·"
                            : cmMode === "counts"
                              ? val
                              : `${Math.round(ratio * 100)}`}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Final Scorecard & Rank Table */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card space-y-4">
        <div>
          <h2 className="text-lg font-bold text-brown">
            Final scorecard &amp; ranks
          </h2>
          <p className="text-xs sm:text-sm text-brown/75 mt-1">
            <strong>How we chose:</strong> Each model was ranked 1 (best) to 5
            across 9 criteria—accuracy, F1, CV mean, ROC-AUC, noise 0.2, noise
            0.5, CV stability, train time, and predict time. Green cells show
            top ranks; amber cells show weaker ranks.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-brown/15 text-left text-[11px] uppercase tracking-wider text-brown/70">
                <th className="py-2.5 pr-3">Model</th>
                <th className="py-2.5 px-2 text-right">Acc (Rank)</th>
                <th className="py-2.5 px-2 text-right">F1 (Rank)</th>
                <th className="py-2.5 px-2 text-right">Noise 0.5 (Rank)</th>
                <th className="py-2.5 px-2 text-right">Pred ms (Rank)</th>
                <th className="py-2.5 px-2 text-right">Quality Rank</th>
                <th className="py-2.5 pl-2 text-right">Overall Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brown/10">
              {MODELS.map((m) => {
                const sc = scorecard[m];
                const rk = ranks[m];
                return (
                  <tr key={m}>
                    <td className="py-2.5 pr-3 font-semibold text-brown whitespace-nowrap">
                      {m}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${rankCellClass(
                        rk.Accuracy
                      )}`}
                    >
                      {pct(sc.Accuracy)} ({rk.Accuracy})
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${rankCellClass(
                        rk.F1
                      )}`}
                    >
                      {pct(sc.F1)} ({rk.F1})
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${rankCellClass(
                        rk["Noise 0.5"]
                      )}`}
                    >
                      {pct(sc["Noise 0.5"])} ({rk["Noise 0.5"]})
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${rankCellClass(
                        rk.Pred
                      )}`}
                    >
                      {(sc.Pred * 1000).toFixed(2)} ({rk.Pred})
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right tabular-nums ${rankCellClass(
                        rk["Mean rank (quality)"]
                      )}`}
                    >
                      {rk["Mean rank (quality)"].toFixed(2)}
                    </td>
                    <td
                      className={`py-2.5 pl-2 text-right tabular-nums ${rankCellClass(
                        rk["Mean rank (all)"]
                      )}`}
                    >
                      {rk["Mean rank (all)"].toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
