import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Home", end: true },
  { to: "/recommend", label: "Recommend", end: false },
  { to: "/models", label: "Models", end: false },
  { to: "/robustness", label: "Robustness", end: false },
  { to: "/dataset", label: "Dataset", end: false },
  { to: "/about", label: "About", end: false },
];

export default function Layout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface text-brown flex flex-col">
      {/* Sticky Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-brown/12 bg-surface/95 backdrop-blur-sm">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          <NavLink
            to="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center shrink-0 focus-visible:rounded-lg"
            aria-label="CropMining Home"
          >
            <img
              src="/logo.png"
              alt="CropMining"
              className="h-8 sm:h-9 w-auto select-none"
            />
          </NavLink>

          {/* Desktop nav */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "text-brown font-semibold"
                      : "text-brown/70 hover:text-brown"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Desktop CTA + Mobile hamburger */}
          <div className="flex items-center gap-3">
            <NavLink
              to="/recommend"
              className="hidden sm:inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-surface shadow-card hover:bg-brown transition-colors"
            >
              Try Recommender
            </NavLink>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
              className="md:hidden inline-flex items-center justify-center h-11 w-11 rounded-xl border border-brown/15 bg-cream text-brown hover:bg-primary/15 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-brown/10 bg-surface px-4 py-3 space-y-1"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-cream text-brown font-semibold border-l-4 border-primary"
                      : "text-brown/80 hover:bg-cream/60"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {/* Main page content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="border-t border-brown/12 bg-cream/50">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-brown/75">
          <div className="flex items-center gap-2.5">
            <img src="/favicon-32x32.png" alt="" className="w-5 h-5 rounded" />
            <span>
              CropMining · AI Theory (PBL) · Crop Recommendation Dataset (Kaggle, Atharva Ingle)
            </span>
          </div>
          <a
            href="https://github.com/musa8868973-web/CropMining"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-brown hover:text-primary underline underline-offset-4 transition-colors"
          >
            GitHub Repository
          </a>
        </div>
      </footer>
    </div>
  );
}
