/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff5ee",
          100: "#ffe7d7",
          200: "#fdcaab",
          300: "#faa477",
          400: "#f57438",
          500: "#ec5a1a",
          600: "#c23f10",
          700: "#a33510",
          800: "#902c15",
          900: "#752715",
        },
        ink: {
          50: "#f3f7f6",
          100: "#e5edeb",
          200: "#cbdbd7",
          300: "#a2bcb6",
          400: "#52736c",
          500: "#48655f",
          600: "#3b524d",
          700: "#2b3d39",
          800: "#1f302c",
          900: "#162422",
          950: "#0c1715",
        },
        paper: "#f8f6f1",
        cream: "#fdfbf7",
        accent: "#0f766e",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["'Plus Jakarta Sans'", "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(16, 27, 26, 0.04), 0 8px 24px -12px rgba(16, 27, 26, 0.18)",
        lift: "0 2px 4px rgba(16, 27, 26, 0.05), 0 22px 44px -18px rgba(16, 27, 26, 0.28)",
        glow: "0 12px 40px -12px rgba(236, 90, 26, 0.45)",
      },
      borderRadius: {
        xl2: "1.15rem",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-600px 0" },
          "100%": { backgroundPosition: "600px 0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.45s ease-out both",
        shimmer: "shimmer 1.4s linear infinite",
      },
    },
  },
  plugins: [],
};