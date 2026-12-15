// Sama dengan tailwind.config yang dulu ditaruh inline di admin/index.html.
const path = require("path");
module.exports = {
  content: [path.join(__dirname, "*.jsx"), path.join(__dirname, "..", "index.html")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#28a840", 50: "#edf8ef", 100: "#d3efd9", 500: "#28a840",
          600: "#1f9036", 700: "#1b752f", 800: "#185838", 900: "#123f28", dark: "#185838",
        },
        gold: "#f6b700", orange: "#f58634", ink: "#17251d",
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"] },
    },
  },
};
