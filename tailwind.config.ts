import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Thai"', '"Noto Sans Thai"', "system-ui", "sans-serif"],
      },
      colors: {
        ink: { DEFAULT: "#1f2a37", soft: "#4b5563" },
        brand: { 50: "#eef6ff", 100: "#d9eaff", 500: "#2f6fde", 600: "#2459b8", 700: "#1d4790" },
        lc: { 50: "#ecfdf5", 500: "#0f9d74", 600: "#0b7f5e" },
        rc: { 50: "#fff7ed", 500: "#e07a1f", 600: "#c2650f" },
      },
    },
  },
  plugins: [],
} satisfies Config;
