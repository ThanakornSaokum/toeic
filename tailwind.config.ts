import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"IBM Plex Sans Thai"', "system-ui", "sans-serif"],
      },
      colors: {
        ink: { DEFAULT: "#0f172a", soft: "#475569" },
        brand: colors.indigo,
        lc: colors.teal,
        rc: colors.amber,
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.18)",
        glow: "0 10px 40px -12px rgba(79,70,229,.45)",
      },
    },
  },
  plugins: [],
} satisfies Config;
