import { describe, expect, it } from "vitest";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getLocale,
  resolveLanguage,
  translate,
} from "./i18n";

describe("language resolution", () => {
  it("accepts only supported languages", () => {
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("fr")).toBe("fr");
    expect(resolveLanguage("de")).toBe("de");
    expect(resolveLanguage("es")).toBe("en");
    expect(resolveLanguage(null)).toBe("en");
    expect(resolveLanguage(undefined)).toBe("en");
  });

  it("maps each language to a stable locale", () => {
    expect(getLocale("en")).toBe("en-US");
    expect(getLocale("fr")).toBe("fr-FR");
    expect(getLocale("de")).toBe("de-DE");
  });
});

describe("translation table", () => {
  it("uses the English key as the English value", () => {
    expect(translate("en", "Dashboard")).toBe("Dashboard");
    expect(translate("en", "Recent activity")).toBe("Recent activity");
  });

  it("translates UI strings into French and German", () => {
    expect(translate("fr", "Dashboard")).toBe("Tableau de bord");
    expect(translate("de", "Dashboard")).toBe("Übersicht");
    expect(translate("fr", "Quick actions")).toBe("Actions rapides");
    expect(translate("de", "Quick actions")).toBe("Schnellaktionen");
  });

  it("falls back to the key when a string is not in the table", () => {
    expect(translate("fr", "A user generated note that is never translated")).toBe(
      "A user generated note that is never translated",
    );
  });
});

describe("locale-aware formatting", () => {
  const date = new Date(2024, 0, 15);

  it("formats dates according to the active locale", () => {
    const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
    expect(formatDate("en", date, options)).toBe("January 15, 2024");
    expect(formatDate("fr", date, options)).toBe("15 janvier 2024");
    expect(formatDate("de", date, options)).toBe("15. Januar 2024");
  });

  it("formats numbers with locale-specific separators", () => {
    expect(formatNumber("en", 1234.5)).toBe("1,234.5");
    expect(formatNumber("de", 1234.5)).toBe("1.234,5");
  });

  it("formats currency using the active locale", () => {
    expect(formatCurrency("en", 1000, "USD")).toBe("$1,000");
    expect(formatCurrency("fr", 1000, "USD")).toContain("1\u202f000");
  });

  it("returns an em dash for missing or invalid values", () => {
    expect(formatDate("en", null)).toBe("—");
    expect(formatDate("en", "not-a-date")).toBe("—");
    expect(formatNumber("en", undefined)).toBe("—");
    expect(formatCurrency("en", Number.NaN)).toBe("—");
  });
});
