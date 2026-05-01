import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slack: {
          purple: "#4A154B",
          aubergine: "#350D36",
          sidebar: "#19171D",
          hover: "#27242C",
          active: "#1164A3",
          text: "#D1D2D3",
          muted: "#9B9A9E",
        },
      },
    },
  },
  plugins: [],
};

export default config;
