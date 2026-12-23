module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
    "./scripts/postcss-small-viewport.js": {}, // vh for browsers that don't know svh
  },
};
