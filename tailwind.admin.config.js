/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/admin.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        cream: '#F5F3EE',
        obsidian: '#0B0B0D',
        obsidianCard: '#141418',
        accentOrange: '#FF4D2A',
        aryanMid: '#005A9C',
        aryanSky: '#60C1E5',
      },
    },
  },
  plugins: [],
};
