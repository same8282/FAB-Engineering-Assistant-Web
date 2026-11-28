import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { fab: { navy: "#17324D", ink: "#142334", pale: "#F3F6F9", line: "#DCE4EC", accent: "#E6A23C" } } } },
  plugins: [],
};
export default config;
