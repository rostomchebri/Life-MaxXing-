import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { tr } from "../lib/i18n";
import { Logo } from "../components/Logo";

const MODULES = [
  { key: "Wealth", color: "var(--wealth)", line: "Track net worth, cashflow, and investments." },
  { key: "Fitness", color: "var(--fitness)", line: "Log workouts and see progress." },
  { key: "Habits", color: "var(--habits)", line: "Build consistency, one day at a time." },
  { key: "Goals", color: "var(--goals)", line: "Set milestones and finish what matters." },
  { key: "Travel", color: "var(--travel)", line: "Plan trips and remember where you've been." },
] as const;

function PreviewCard() {
  return (
    <div className="landing-preview glass" aria-label={tr("Sample data")}>
      <div className="landing-preview__top">
        <div className="landing-preview__dots" aria-hidden="true">
          <span /><span /><span />
        </div>
        <span className="landing-preview__sample">{tr("Sample data")}</span>
      </div>
      <div className="landing-preview__body">
        <div className="landing-preview__sidebar" aria-hidden="true">
          {["var(--wealth)", "var(--fitness)", "var(--habits)", "var(--goals)", "var(--travel)"].map((c, i) => (
            <span key={i} className="landing-preview__navdot" style={{ background: c, opacity: i === 0 ? 1 : 0.45 }} />
          ))}
        </div>
        <div className="landing-preview__main">
          <p className="landing-preview__label">{tr("Net worth")}</p>
          <p className="landing-preview__value">$128,400</p>
          <div className="landing-preview__chart" aria-hidden="true">
            <svg viewBox="0 0 320 96" preserveAspectRatio="none">
              <defs>
                <linearGradient id="lpFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--wealth)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--wealth)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0,78 C30,72 45,68 70,58 C95,48 110,54 140,42 C170,30 190,34 220,24 C250,14 275,18 320,6 L320,96 L0,96 Z" fill="url(#lpFill)" />
              <path d="M0,78 C30,72 45,68 70,58 C95,48 110,54 140,42 C170,30 190,34 220,24 C250,14 275,18 320,6" fill="none" stroke="var(--wealth)" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="landing-preview__bars">
            {[
              { label: tr("Habits"), value: 72, color: "var(--habits)" },
              { label: tr("Goals"), value: 58, color: "var(--goals)" },
              { label: tr("Fitness"), value: 81, color: "var(--fitness)" },
            ].map((bar) => (
              <div key={bar.label} className="landing-preview__bar-row">
                <span className="landing-preview__bar-label">{bar.label}</span>
                <div className="landing-preview__track">
                  <span className="landing-preview__fill" style={{ width: `${bar.value}%`, background: bar.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { user } = useAuth();
  const cta = user ? "/dashboard" : "/login";
  const ctaLabel = user ? tr("Open dashboard") : tr("Get started");

  return (
    <div className="landing">
      <div className="landing__orbs" aria-hidden="true">
        <span className="landing__orb landing__orb--a" />
        <span className="landing__orb landing__orb--b" />
        <span className="landing__orb landing__orb--c" />
      </div>

      <header className="landing__nav">
        <Link to="/" className="landing__brand" aria-label={tr("Life MaxXing")}>
          <Logo size={28} withWordmark />
        </Link>
        <div className="landing__nav-actions">
          {user ? (
            <Link className="landing__signin" to="/dashboard">{tr("Open dashboard")}</Link>
          ) : (
            <Link className="landing__signin" to="/login">{tr("Sign in")}</Link>
          )}
        </div>
      </header>

      <main className="landing__main">
        <section className="landing__hero">
          <div className="landing__hero-copy">
            <p className="landing__eyebrow">{tr("A personal operating system for the life you're building.")}</p>
            <h1 className="landing__headline">
              {tr("Make the year count.")}
            </h1>
            <p className="landing__sub">
              {tr("One place to track wealth, fitness, habits, goals, and travel.")}
            </p>
            <div className="landing__cta-row">
              <Link className="landing__cta" to={cta}>{ctaLabel}</Link>
              <span className="landing__cta-note">{tr("A clear view of your year.")}</span>
            </div>
          </div>
          <div className="landing__hero-visual">
            <PreviewCard />
          </div>
        </section>

        <section className="landing__modules" aria-label={tr("Modules")}>
          {MODULES.map((mod) => (
            <article key={mod.key} className="landing-module" style={{ borderTopColor: mod.color }}>
              <span className="landing-module__dot" style={{ background: mod.color }} aria-hidden="true" />
              <h2 className="landing-module__name">{tr(mod.key)}</h2>
              <p className="landing-module__line">{tr(mod.line)}</p>
            </article>
          ))}
        </section>

        <section className="landing__close">
          <p className="landing__close-eyebrow">{tr("Start with today.")}</p>
          <h2 className="landing__close-title">{tr("Small check-ins compound into a year you can see.")}</h2>
          <Link className="landing__cta" to={cta}>{ctaLabel}</Link>
        </section>
      </main>

      <footer className="landing__footer">
        <span>© {new Date().getFullYear()} Life MaxXing</span>
        <span className="landing__footer-muted">{tr("Your year at a glance.")}</span>
      </footer>
    </div>
  );
}
