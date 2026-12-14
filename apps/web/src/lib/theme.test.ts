import { describe, expect, it } from "vitest";
import {
  getInitialThemePreference,
  resolveTheme,
  resolveThemePreference,
  THEME_OPTIONS,
  type ResolvedTheme,
} from "./theme";

describe("theme preference resolution", () => {
  it("accepts only supported preferences", () => {
    expect(resolveThemePreference("light")).toBe("light");
    expect(resolveThemePreference("dark")).toBe("dark");
    expect(resolveThemePreference("system")).toBe("system");
    expect(resolveThemePreference("neon")).toBe("system");
    expect(resolveThemePreference(null)).toBe("system");
  });

  it("resolves system preference against the OS theme", () => {
    const systemCases: ResolvedTheme[] = ["light", "dark"];
    for (const system of systemCases) {
      expect(resolveTheme("system", system)).toBe(system);
    }
    expect(resolveTheme("light", "dark")).toBe("light");
    expect(resolveTheme("dark", "light")).toBe("dark");
  });

  it("exposes the three selectable options with translation keys", () => {
    expect(THEME_OPTIONS.map((option) => option.value)).toEqual(["light", "dark", "system"]);
    expect(THEME_OPTIONS.map((option) => option.key)).toEqual(["Light", "Dark", "Auto"]);
  });

  it("defaults to system when there is no stored preference", () => {
    // Node has no window, so the storage branch is skipped.
    expect(getInitialThemePreference()).toBe("system");
  });
});
