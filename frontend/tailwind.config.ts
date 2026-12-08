import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        sage: {
          50: "#EFF5F2",
          100: "#DCE9E2",
          200: "#BFD6CB",
          600: "#356859",
          700: "#2B5649",
          800: "#22453B",
          900: "#19352D",
        },
      },
    },
  },
  plugins: [],
};
export default config;
