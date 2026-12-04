import type { Config } from "tailwindcss";

/**
 * PsychQuest Tailwind Color System — sourced from the provided botanical
 * & moss-green color palettes. Tailwind v4 reads `@theme` in `src/app/globals.css`,
 * and this file mirrors the tokens for tooling compatibility.
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        moss: {
          950: "#0F2E12", // Deep Moss
          900: "#245A1F", // Hunter Green
          800: "#3F7A2E", // Forest Green
          700: "#4b6043", // Deep Olive Bark
          650: "#606F49", // Sage Bark
          600: "#6E9A47", // Leaf Green
          550: "#658354", // Muted Fern
          500: "#728359", // Meadow Olive
          450: "#75975e", // Herb Sage
          400: "#849669", // Soft Olive
          350: "#87ab69", // Fresh Fern
          300: "#95bb72", // Spring Leaf
          250: "#97A97C", // Dusty Sage
          200: "#A9C78B", // Tea Green
          180: "#a3c585", // Soft Sprout
          160: "#A6B98B", // Mist Sage
          140: "#b3cf99", // Pistachio Mist
          120: "#B5C99A", // Pale Leaf
          100: "#c7ddb5", // Morning Dew
          80: "#C2D5AA",  // Pastel Sage
          60: "#CFE1B9",  // Tender Sprout
          50: "#ddead1",  // Whisper Green
          25: "#DCEBCA",  // Softest Tea Tint
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "ui-serif", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
