import { useState } from "react";
import resultsData from "../data/cropmining_results.json";

type ModelName = "KNN" | "Naive Bayes" | "Decision Tree" | "Random Forest" | "SVM";

const MODEL_STYLES: Record<
  ModelName,
  { stroke: string; dash?: string; label: string }
> = {
  KNN: { stroke: "#6DB33F", label: "KNN" },
  "Random Forest": { stroke: "#5E5540", label: "Random Forest" },
  "Naive Bayes": { stroke: "#F5A623", label: "Naive Bayes" },
  "Decision Tree": { stroke: "#5E5540", dash: "6 4", label: "Decision Tree" },
  SVM: { stroke: "#F5A623", dash: "3 3", label: "SVM" },
};

const MODELS: ModelName[] = [
  "KNN",
  "Random Forest",
  "Naive Bayes",
  "Decision Tree",
  "SVM",
];

export default function RobustnessPage() {
  const [visible, setVisible] = useState<Record<ModelName, boolean>>({
    KNN: true,
    "Random Forest": true,
    "Naive Bayes": true,
    "Decision Tree": true,
    SVM: true,
  });
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const levels = resultsData.noise.levels;
  const accuracyMap = resultsData.noise.accuracy as Record<ModelName, number[]>;

  const toggleModel = (m: ModelName) => {
    setVisible((prev) => ({ ...prev, [m]: !prev[m] }));
  };

  // SVG chart geometry
  const W = 720;
  const H = 340;
  const PAD = { top: 24, right: 24, bottom: 44, left: 54 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const xPos = (level: number) => PAD.left + level * plotW;
  const yPos = (acc: number) => PAD.top + (1 - acc) * plotH;

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
          Sensor Noise Stress Test
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
          Accuracy under noisy field readings
        </h1>
        <p className="mt-2 text-sm sm:text-base text-brown/80 max-w-2xl">
          Real soil probes and weather stations drift. We trained all 5 models on
          clean data and tested them on inputs corrupted with Gaussian noise.
        </p>
      </div>

      {/* Key Finding Callout */}
      <div className="rounded-2xl bg-brown text-surface p-6 shadow-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-1">
            Key Takeaway
          </p>
          <p className="text-lg sm:text-xl font-bold">
            KNN degrades most gracefully, the tuned SVM collapses fastest
          </p>
        </div>
        <div className="text-xs sm:text-sm text-cream/85 shrink-0 tabular-nums">
          At noise 1.0: KNN 42.9% vs SVM 7.6%
        </div>
      </div>

      {/* Interactive SVG Line Chart */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-5 sm:p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold text-brown">
              Accuracy vs. noise level
            </h2>
            <p className="text-xs text-brown/70">
              Click any model in the legend to toggle its curve. Hover points for
              exact values.
            </p>
          </div>

          {/* Clickable Legend */}
          <div className="flex flex-wrap gap-2">
            {MODELS.map((m) => {
              const active = visible[m];
              const st = MODEL_STYLES[m];
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleModel(m)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-opacity min-h-[36px] ${
                    active
                      ? "border-brown/20 bg-cream text-brown opacity-100"
                      : "border-brown/10 bg-surface text-brown/50 opacity-60"
                  }`}
                >
                  <svg width="18" height="6" aria-hidden="true">
                    <line
                      x1="0"
                      y1="3"
                      x2="18"
                      y2="3"
                      stroke={st.stroke}
                      strokeWidth="2.5"
                      strokeDasharray={st.dash}
                    />
                  </svg>
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hover readout */}
        <div className="mb-3 rounded-xl border border-brown/10 bg-cream px-4 py-2.5 text-xs text-brown min-h-[38px] flex flex-wrap items-center gap-x-4 gap-y-1">
          {hoveredIdx !== null ? (
            <>
              <span className="font-bold">
                Noise {levels[hoveredIdx]}:
              </span>
              {MODELS.filter((m) => visible[m]).map((m) => (
                <span key={m} className="tabular-nums">
                  {m}{" "}
                  <strong>
                    {(accuracyMap[m][hoveredIdx] * 100).toFixed(1)}%
                  </strong>
                </span>
              ))}
            </>
          ) : (
            <span className="text-brown/70">
              Hover or focus any noise column on the chart to inspect exact
              accuracies.
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full min-w-[540px] h-auto"
            role="img"
            aria-label="Line chart of model accuracy versus Gaussian noise level"
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = yPos(tick);
              return (
                <g key={tick}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={W - PAD.right}
                    y2={y}
                    stroke="#5E5540"
                    strokeOpacity="0.12"
                  />
                  <text
                    x={PAD.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fill="#5E5540"
                    fontSize="11"
                  >
                    {Math.round(tick * 100)}%
                  </text>
                </g>
              );
            })}

            {/* X axis labels */}
            {levels.map((lvl, idx) => {
              const x = xPos(lvl);
              return (
                <g key={lvl}>
                  <line
                    x1={x}
                    y1={PAD.top}
                    x2={x}
                    y2={H - PAD.bottom}
                    stroke="#5E5540"
                    strokeOpacity={hoveredIdx === idx ? 0.35 : 0.08}
                  />
                  <text
                    x={x}
                    y={H - PAD.bottom + 20}
                    textAnchor="middle"
                    fill="#5E5540"
                    fontSize="11"
                    fontWeight={hoveredIdx === idx ? "700" : "500"}
                  >
                    {lvl}
                  </text>
                </g>
              );
            })}

            <text
              x={PAD.left + plotW / 2}
              y={H - 4}
              textAnchor="middle"
              fill="#5E5540"
              fontSize="11"
              fontWeight="600"
            >
              Noise level (std multiplier)
            </text>

            {/* Model Lines & Points */}
            {MODELS.filter((m) => visible[m]).map((m) => {
              const st = MODEL_STYLES[m];
              const pts = levels.map((lvl, idx) => `${xPos(lvl)},${yPos(accuracyMap[m][idx])}`);
              return (
                <g key={m}>
                  <polyline
                    fill="none"
                    stroke={st.stroke}
                    strokeWidth="2.75"
                    strokeDasharray={st.dash}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={pts.join(" ")}
                  />
                  {levels.map((lvl, idx) => (
                    <circle
                      key={lvl}
                      cx={xPos(lvl)}
                      cy={yPos(accuracyMap[m][idx])}
                      r={hoveredIdx === idx ? 5 : 3.5}
                      fill={st.stroke}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  ))}
                </g>
              );
            })}

            {/* Invisible hover/focus columns for accessibility */}
            {levels.map((lvl, idx) => (
              <rect
                key={`hit-${lvl}`}
                x={xPos(lvl) - 24}
                y={PAD.top}
                width="48"
                height={plotH}
                fill="transparent"
                tabIndex={0}
                aria-label={`Noise level ${lvl}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
              />
            ))}
          </svg>
        </div>
      </section>

      {/* Plain-language explanation + Honest limits */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-brown/12 bg-cream p-6 shadow-card">
          <h2 className="text-base font-bold text-brown mb-2">
            What does &ldquo;noise level&rdquo; mean?
          </h2>
          <p className="text-sm text-brown/80 leading-relaxed">
            {resultsData.meta.noise_definition}. For example, noise level{" "}
            <strong>0.5</strong> adds random sensor jitter with a standard
            deviation equal to half of each feature&apos;s natural spread,
            averaged over 10 random draws on the 440 test rows.
          </p>
        </div>

        <div className="rounded-2xl border border-primary/40 bg-cream p-6 shadow-card">
          <h2 className="text-base font-bold text-brown mb-2">
            Honest limits to keep in mind
          </h2>
          <p className="text-sm text-brown/80 leading-relaxed">
            The noise levels (0.1 to 1.0) are our own experimental choice—not
            calibrated to real agricultural NPK probes or weather stations.
            Real-world sensor drift can also be biased rather than zero-mean
            Gaussian.
          </p>
        </div>
      </div>
    </div>
  );
}
