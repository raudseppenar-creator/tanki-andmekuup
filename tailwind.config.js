/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        olive: {
          50: '#f6f7f0',
          100: '#ebeddb',
          200: '#d8dbc0',
          300: '#bcc49b',
          400: '#a0ab77',
          500: '#85915c',
          600: '#67744a',
          700: '#505a3c',
          800: '#3d442f',
          900: '#2c3222',
          950: '#181b11',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        cinzel: ['Cinzel', 'serif'],
      },
    },
  },
  plugins: [],
};
