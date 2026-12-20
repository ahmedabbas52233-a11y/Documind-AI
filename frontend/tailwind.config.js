/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3F4F1",    // page background, a cool off-white
        sheet: "#FFFFFF",    // the document itself
        ink: "#18212B",      // body text
        graphite: "#5D6670", // secondary text
        rule: "#D5D9D4",     // lines and borders
        marker: "#FFE45C",   // highlighter, used only for highlighted text
        pencil: "#2449C8",   // links, buttons and margin notes
        pen: "#C2352B",      // errors and negative tone
        leaf: "#2E7D4F",     // positive tone
      },
      fontFamily: {
        serif: ["Literata Variable", "Literata", "Georgia", "serif"],
        sans: ["Public Sans", "system-ui", "sans-serif"],
      },
      maxWidth: { measure: "66ch" },
    },
  },
  plugins: [],
};
