/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        panel: '#111827',
        ink: '#e5eefc',
        accent: '#22d3ee',
        signal: '#f59e0b',
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(34, 211, 238, 0.15), 0 20px 45px rgba(3, 7, 18, 0.45)',
      },
    },
  },
  plugins: [],
};
