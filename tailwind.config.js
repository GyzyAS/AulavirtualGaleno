/** @type {import('tailwindcss').Config} */
export default {
  content: ['./views/**/*.ejs', './src/**/*.js', './public/js/**/*.js'],
  theme: {
    extend: {
      colors: {
        galeno: {
          950: '#06152D',
          900: '#081E3A',
          800: '#0A3158',
          700: '#0B4F7A',
          600: '#0E6BA8',
          500: '#00A6D6',
          100: '#DDF6FC'
        },
        gold: { 500: '#F5C518', 400: '#FFD84D', 100: '#FFF6CC' },
        surface: { DEFAULT: '#F5F7FB', secondary: '#EEF3F8' },
        ink: { DEFAULT: '#102A43', muted: '#52667A' },
        line: '#D9E2EC'
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        card: '0 8px 28px rgba(6, 21, 45, 0.08)',
        lift: '0 12px 32px rgba(6, 21, 45, 0.12)'
      }
    }
  },
  plugins: []
};
