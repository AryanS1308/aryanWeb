/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        body: ['Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F9FC',
        surface: '#EBF1F8',
        ink: '#1B365D',
        inkDark: '#0F2340',
        muted: '#4F627A',
        accent: '#005A9C',
        accentSky: '#60C1E5',
        accentDeep: '#1B365D',
      },
      boxShadow: {
        pill: '0 8px 30px -12px rgba(27, 54, 93, 0.22), 0 2px 6px rgba(0, 90, 156, 0.06)',
        card: '0 14px 40px -22px rgba(27, 54, 93, 0.20), 0 2px 10px -2px rgba(0, 90, 156, 0.05)',
        cardHover: '0 24px 60px -24px rgba(0, 90, 156, 0.26), 0 4px 14px -4px rgba(27, 54, 93, 0.08)',
        heroCard: '0 28px 65px -20px rgba(15, 35, 64, 0.24), 0 8px 20px -8px rgba(0, 90, 156, 0.10)',
      },
    },
  },
  plugins: [],
};
