/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Paleta del salón (editable desde Ajustes). Los valores vienen de variables CSS.
        primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          foreground: "rgb(255 255 255 / <alpha-value>)",
        },
        gold: "rgb(var(--accent) / <alpha-value>)",
        cream: "rgb(var(--bg) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        // Tokens de shadcn/ui mapeados a la paleta del salón
        background: "rgb(var(--bg) / <alpha-value>)",
        foreground: "rgb(var(--ink) / <alpha-value>)",
        card: { DEFAULT: "rgb(255 255 255 / <alpha-value>)", foreground: "rgb(var(--ink) / <alpha-value>)" },
        popover: { DEFAULT: "rgb(255 255 255 / <alpha-value>)", foreground: "rgb(var(--ink) / <alpha-value>)" },
        secondary: { DEFAULT: "rgb(var(--primary) / 0.1)", foreground: "rgb(var(--primary) / <alpha-value>)" },
        muted: { DEFAULT: "rgb(var(--primary) / 0.08)", foreground: "rgb(var(--ink) / 0.6)" },
        accent: { DEFAULT: "rgb(var(--primary) / 0.1)", foreground: "rgb(var(--ink) / <alpha-value>)" },
        destructive: { DEFAULT: "rgb(220 38 38 / <alpha-value>)", foreground: "rgb(255 255 255 / <alpha-value>)" },
        border: "rgb(var(--primary) / 0.2)",
        input: "rgb(var(--primary) / 0.25)",
        ring: "rgb(var(--primary) / <alpha-value>)",
      },
      borderRadius: {
        lg: "1rem",
        md: "0.75rem",
        sm: "0.5rem",
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 4px 24px -6px rgb(var(--primary) / 0.25)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
