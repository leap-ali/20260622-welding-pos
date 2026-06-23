/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        'bg-dark': '#0f1419',
        'bg-panel': '#1a2129',
        'bg-surface': '#252d37',
        'bg-hover': '#2f3946',
        'steel': {
          50: '#f4f6f8',
          100: '#d9dee4',
          200: '#b3bdc8',
          300: '#8d9ca9',
          400: '#6a7c8c',
          500: '#506171',
          600: '#3d4b58',
          700: '#2c3741',
          800: '#1f2730',
          900: '#141a22',
        },
        'weld': {
          400: '#ffa64d',
          500: '#ff8a1a',
          600: '#e67200',
          700: '#b35800',
        },
      },
      fontFamily: {
        'sans': ['"Source Sans 3"', 'system-ui', 'sans-serif'],
        'mono': ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'weld-glow': '0 0 16px 2px rgba(255, 138, 26, 0.4)',
        'weld-glow-lg': '0 0 32px 4px rgba(255, 138, 26, 0.35)',
      },
      animation: {
        'pulse-weld': 'pulseWeld 2s ease-in-out infinite',
      },
      keyframes: {
        pulseWeld: {
          '0%, 100%': { boxShadow: '0 0 12px 2px rgba(255, 138, 26, 0.3)' },
          '50%': { boxShadow: '0 0 24px 4px rgba(255, 138, 26, 0.55)' },
        },
      },
    },
  },
  plugins: [],
};
