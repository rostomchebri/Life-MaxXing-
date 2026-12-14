import { useEffect, useRef, useState } from "react";
import { LANGUAGES, useI18n } from "../lib/i18n";
import { useTheme } from "../lib/theme";

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (el.isContentEditable) return true;
  return false;
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55" />
    </svg>
  );
}
function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" />
    </svg>
  );
}
function AutoIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function PreferencesPill() {
  const { preference, cyclePreference } = useTheme();
  const { language, setLanguage, cycleLanguage, t } = useI18n();
  const [spin, setSpin] = useState(0);
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === "t") {
        e.preventDefault();
        setSpin((s) => s + 1);
        cyclePreference();
      } else if (key === "l") {
        e.preventDefault();
        cycleLanguage();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cyclePreference, cycleLanguage]);

  const themeLabel =
    preference === "light" ? t("Light") : preference === "dark" ? t("Dark") : t("Auto");
  const Icon = preference === "light" ? SunIcon : preference === "dark" ? MoonIcon : AutoIcon;

  return (
    <div className="pref-pill glass" ref={pillRef} aria-label={t("Preferences")}> 
      <button
        type="button"
        className="pref-pill__theme"
        onClick={() => { setSpin((s) => s + 1); cyclePreference(); }}
        aria-label={`${t("Switch theme")}: ${themeLabel}`}
        title={`${t("Switch theme")} (T)`}
      >
        <span className="pref-pill__theme-icon" style={{ transform: `rotate(${spin * 90}deg)` }}>
          <Icon />
        </span>
      </button>
      <span className="pref-pill__divider" aria-hidden="true" />
      <div className="pref-pill__langs" role="radiogroup" aria-label={t("Language")}> 
        {LANGUAGES.map((lang) => (
          <button
            key={lang.code}
            type="button"
            role="radio"
            aria-checked={language === lang.code}
            className={`pref-pill__lang ${language === lang.code ? "is-active" : ""}`}
            onClick={() => setLanguage(lang.code)}
          >
            {lang.short}
          </button>
        ))}
        <span
          className="pref-pill__thumb"
          aria-hidden="true"
          style={{ transform: `translateX(${LANGUAGES.findIndex((l) => l.code === language) * 100}%)` }}
        />
      </div>
    </div>
  );
}
