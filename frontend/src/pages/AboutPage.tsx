const METHOD_STEPS = [
  {
    step: "01",
    title: "Data Audit & EDA",
    detail:
      "Checked 2,200 rows across 22 balanced crops (100 each) and 7 numeric features. Confirmed zero missing values and zero duplicates.",
  },
  {
    step: "02",
    title: "Stratified 80/20 Split",
    detail:
      "Locked a stratified split (1,760 train / 440 test, random_state=42) so every crop has 20 unseen test samples.",
  },
  {
    step: "03",
    title: "Leak-Free Pipelines",
    detail:
      "Applied StandardScaler strictly inside scikit-learn Pipelines for KNN and SVM; left tree and Naive Bayes models unscaled.",
  },
  {
    step: "04",
    title: "5 Baseline Models",
    detail:
      "Evaluated KNN, Gaussian Naive Bayes, Decision Tree, Random Forest, and RBF SVM on accuracy, macro F1, and 5-fold CV.",
  },
  {
    step: "05",
    title: "GridSearchCV Tuning",
    detail:
      "Tuned hyperparameters via 5-fold stratified CV on the training split only; touched the held-out test set once.",
  },
  {
    step: "06",
    title: "ROC-AUC & Importance",
    detail:
      "Computed macro one-vs-rest ROC-AUC and compared Random Forest impurity importance with test-set permutation importance.",
  },
  {
    step: "07",
    title: "Noise Stress Testing",
    detail:
      "Added zero-mean Gaussian noise (0.1× to 1.0× feature std, 10 draws) to test inputs to see how sensor jitter affects each model.",
  },
  {
    step: "08",
    title: "9-Criteria Scorecard",
    detail:
      "Ranked all 5 models across 9 quality and speed criteria. Naive Bayes won the tie with Random Forest on overall rank (1.89 vs 2.67).",
  },
];

const TEAM = [
  { name: "Ishmal Khalid", role: "AI Theory (PBL) · Section 25B" },
  { name: "Rohail Khan", role: "AI Theory (PBL) · Section 25B" },
  { name: "Muhammad Musa", role: "AI Theory (PBL) · Section 25B" },
];

export default function AboutPage() {
  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary mb-2">
          About CropMining
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-brown tracking-tight">
          Project story, method &amp; honest limits
        </h1>
        <p className="mt-2 text-sm sm:text-base text-brown/80 max-w-2xl leading-relaxed">
          Most crop recommendation demos stop at clean test accuracy. Because
          all 5 classifiers score 98%–99.5% on clean data, CropMining goes
          further—testing hyperparameter tuning, ROC-AUC, feature importance,
          speed, and sensor-noise robustness in one transparent scorecard.
        </p>
      </div>

      {/* 8-step Method Timeline */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
        <h2 className="text-lg font-bold text-brown mb-5">
          8-step methodology timeline
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {METHOD_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-brown/10 bg-cream/60 p-4 flex gap-3.5"
            >
              <span className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-brown text-surface text-xs font-extrabold shrink-0 tabular-nums">
                {item.step}
              </span>
              <div>
                <h3 className="text-sm font-bold text-brown">{item.title}</h3>
                <p className="text-xs sm:text-sm text-brown/80 mt-1 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Team & Course + Limitations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl border border-brown/12 bg-cream p-6 shadow-card space-y-4">
          <div>
            <h2 className="text-lg font-bold text-brown">Team &amp; Course</h2>
            <p className="text-xs text-brown/75 mt-1">
              AI Theory (Project Based Learning) · Section 25B · Instructor:{" "}
              <strong className="text-brown">Hassan Raza</strong>
            </p>
          </div>
          <div className="space-y-2.5">
            {TEAM.map((member) => (
              <div
                key={member.name}
                className="rounded-xl border border-brown/10 bg-surface px-4 py-3"
              >
                <p className="text-sm font-bold text-brown">{member.name}</p>
                <p className="text-xs text-brown/70">{member.role}</p>
              </div>
            ))}
          </div>
          <a
            href="https://github.com/musa8868973-web/CropMining"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center w-full min-h-[44px] rounded-xl bg-brown px-4 py-2.5 text-sm font-semibold text-surface hover:bg-primary transition-colors"
          >
            View Source on GitHub →
          </a>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-primary/45 bg-cream p-6 shadow-card space-y-4">
          <h2 className="text-lg font-bold text-brown">
            Honest limitations
          </h2>
          <ul className="space-y-2.5 text-sm text-brown/85 leading-relaxed list-disc pl-5">
            <li>
              <strong>Very clean dataset:</strong> each crop has a tight,
              distinct cluster; real fields overlap more, so real-world accuracy
              will be lower than 99.55%.
            </li>
            <li>
              <strong>7 features only:</strong> soil texture, irrigation, crop
              rotation, season, and market price are not modelled.
            </li>
            <li>
              <strong>Not Pakistan-specific:</strong> the Kaggle dataset is
              public and not calibrated to local Pakistani soil and climate
              zones.
            </li>
            <li>
              <strong>Overconfident probabilities:</strong> Gaussian Naive Bayes
              frequently outputs near-100% for #1—trust the ranking of the top 3
              more than exact percentages.
            </li>
          </ul>
        </section>
      </div>

      {/* Dataset & Image Credits */}
      <section className="rounded-2xl border border-brown/12 bg-surface p-6 shadow-card">
        <h2 className="text-lg font-bold text-brown mb-3">
          Dataset &amp; image credits
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-brown/80">
          <div className="rounded-xl border border-brown/10 bg-cream/50 p-4">
            <p className="font-bold text-brown mb-1">Dataset</p>
            <p>
              <em>Crop Recommendation Dataset</em> by{" "}
              <strong>Atharva Ingle</strong> on Kaggle (2,200 rows, 22 crops).
            </p>
          </div>
          <div className="rounded-xl border border-brown/10 bg-cream/50 p-4">
            <p className="font-bold text-brown mb-1">Imagery</p>
            <p>
              Hero field photograph from{" "}
              <a
                href="https://unsplash.com/photos/green-grass-field-during-sunset-G85VuTpw6jg"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4 hover:text-primary font-medium text-brown"
              >
                Unsplash
              </a>{" "}
              (free Unsplash License). Soil, weather, and plant illustrations are
              original inline SVGs created for CropMining.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
