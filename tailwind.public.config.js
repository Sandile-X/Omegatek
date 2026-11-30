/** Tailwind build for the PUBLIC site only (admin keeps tailwind.config.js). */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.html', './js/**/*.js'],
  theme: { extend: { colors: { primary: '#b30ce6' } } },
  plugins: []
};
