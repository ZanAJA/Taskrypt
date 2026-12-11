import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-mono)"]
      },
      maxWidth: {
        container: "1280px"
      },
      animation: {
        marquee: "marquee var(--duration) linear infinite"
      },
      keyframes: {
        marquee: {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-25%)" }
        }
      },
      colors: {
        ink: "var(--ink)",
        paper: "var(--paper)",
        line: "var(--line)",
        ash: "var(--ash)",
        midnight: "var(--surface)",
        night: "var(--surface-strong)",
        mint: "#5ee7c4",
        cyan: "#5ee7c4",
        violet: "#5ee7c4",
        blue: "#5ee7c4",
        amber: "#f6bd60",
        magenta: "#ff719a"
      }
    }
  },
  plugins: []
};

export default config;
