/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "#FAFAFB",
        line: "#E6E4EC",
        ink: "#18181B",
        mute: "#6B6B76",
        accent: { DEFAULT: "#7C3AED", hover: "#6D28D9", soft: "#F3EEFF" },
        ok: { DEFAULT: "#15803D", soft: "#ECFDF3" },
        warn: { DEFAULT: "#B45309", soft: "#FFF7E6" },
        danger: { DEFAULT: "#B91C1C", soft: "#FEF2F2" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      boxShadow: { card: "0 1px 2px rgba(24,24,27,.04), 0 1px 3px rgba(24,24,27,.06)" },
    },
  },
  plugins: [],
};
