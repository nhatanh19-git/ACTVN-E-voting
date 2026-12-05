import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F2F6FA',
          100: '#E8EEF5',
          200: '#C5D4E8',
          600: '#1D4B89',
          700: '#163A6B',
          800: '#102B50',
          900: '#0B1F3A',
        },
        gold: {
          100: '#FBF5E6',
          200: '#F3E3BD',
          500: '#C89B3C',
          600: '#A97F27',
        },
      },
      fontFamily: {
        sans: ['"Segoe UI"', 'Arial', 'system-ui', 'sans-serif'],
        mono: ['Consolas', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
