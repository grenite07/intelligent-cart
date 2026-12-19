/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#000000",
          900: "#0B0B10",
          850: "#100E19",
          800: "#12101D",
        },
        aura: {
          violet: "#7C3AED",
          magenta: "#C026D3",
          orchid: "#E879F9",
          cyan: "#38BDF8",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      keyframes: {
        auraBreathe: {
          "0%, 100%": { opacity: "0.72", transform: "scale(1)" },
          "50%": { opacity: "0.95", transform: "scale(1.03)" },
        },
        ribbonFloat: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-4px)" },
        },
      },
      animation: {
        "aura-breathe": "auraBreathe 6s ease-in-out infinite",
        "ribbon-float": "ribbonFloat 5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
