/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  theme: {
    extend: {
      colors: {
        estate: "var(--estate)",
        walnut: "var(--walnut)",
        limestone: "var(--limestone)",
        ivory: "var(--ivory)",
        olive: "var(--olive)",
        brass: "var(--brass)",
        sage: "var(--sage)",
        blue: "var(--blue)",
        terracotta: "var(--terracotta)",
        champagne: "var(--champagne)",
        line: "var(--line)",
      },
      fontFamily: {
        display: ["\"Playfair Display\"", "serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["\"JetBrains Mono\"", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "10px",
      },
      spacing: {
        gutter: "16px",
        card: "22px",
      },
      transitionDuration: {
        subtle: "220ms",
      },
      transitionTimingFunction: {
        subtle: "cubic-bezier(0, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
