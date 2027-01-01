/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#111111',
        card: '#181818',
        borderSubtle: '#2a2a2a',
        accent: '#f5d565',
      },
    },
  },
  plugins: [],
};
