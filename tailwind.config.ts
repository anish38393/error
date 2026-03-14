import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        saffron:     "#FF9933",
        navy:        "#0033A0",
        "india-green": "#138808",
        ashoka:      "#000080",
      },
    },
  },
  plugins: [],
};

export default config;
