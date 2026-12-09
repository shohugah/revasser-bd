import type { Config } from "tailwindcss";

const colour = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        accent: colour("accent"),
        "accent-hover": colour("accent-hover"),
        ink: colour("ink"),
        page: colour("page"),
        soft: colour("soft"),
        campaign: colour("campaign"),
        // Secondary text: 5.9:1 on ivory, 4.9:1 on beige.
        muted: "#5F5A53",
        // Shop status dot for "in stock": a quiet olive, not a traffic-light green.
        ok: "#55684C",
        // Admin panel only. Every text pair here is at least 4.5:1.
        adm: {
          bg: "#F7F6F4", surface: "#FFFFFF", subtle: "#F1EFEC", line: "#E7E3DF", control: "#8A827C",
          text: "#1C1917", muted: "#57534E", brand: "#7C2D45", "brand-hover": "#65233A", "brand-soft": "#F9EEF1",
          side: "#2A1219", "side-text": "#D6C9CD",
          ok: "#067647", "ok-bg": "#ECFDF3", warn: "#93500A", "warn-bg": "#FFF7E6",
          bad: "#B42318", "bad-bg": "#FEF3F2", info: "#1D4ED8", "info-bg": "#EFF4FF",
          ship: "#5B21B6", "ship-bg": "#F4F1FD",
        },
      },
      borderRadius: { ctl: "10px", card: "14px" },
      fontSize: { "adm-title": ["1.5rem", { lineHeight: "2rem", letterSpacing: "-0.015em" }], "adm-stat": ["1.625rem", { lineHeight: "2rem" }] },
      boxShadow: { card: "0 1px 2px rgb(28 25 23 / .06)", pop: "0 12px 32px -8px rgb(28 25 23 / .22)" },
      fontFamily: {
        admin: ["var(--font-admin)", "system-ui", "sans-serif"],
        serif: ["var(--font-heading)", "Didot", "Georgia", "serif"],
        sans: ["var(--font-body)", "Futura", "system-ui", "sans-serif"],
      },
      screens: { "3xl": "1800px" },
      // One motion curve for the whole shop: quick to start, soft to settle, never bouncy.
      transitionTimingFunction: { silk: "cubic-bezier(0.22, 1, 0.36, 1)" },
      transitionDuration: { quick: "180ms", panel: "320ms" },
    },
  },
  plugins: [],
};
export default config;
