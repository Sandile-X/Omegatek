/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './admin/**/*.html',
    './admin/**/*.php',
    './admin/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        primary: '#b30ce6'
      }
    }
  },
  plugins: []
};
