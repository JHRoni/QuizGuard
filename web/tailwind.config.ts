import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        brand: {
          50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8',
          500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81', 950: '#1e1b4b',
        },
        ink: { 800: '#151726', 850: '#0f111d', 900: '#0b0d18', 950: '#070811' },
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15,23,42,.04), 0 8px 24px -12px rgba(15,23,42,.10)',
        card: '0 0 0 1px rgba(15,23,42,.06), 0 1px 2px rgba(15,23,42,.04), 0 12px 32px -16px rgba(15,23,42,.14)',
        lift: '0 0 0 1px rgba(15,23,42,.06), 0 2px 4px rgba(15,23,42,.04), 0 24px 48px -20px rgba(15,23,42,.25)',
        glow: '0 0 0 1px rgba(99,102,241,.25), 0 10px 40px -10px rgba(99,102,241,.55)',
        'glow-lg': '0 0 0 1px rgba(129,140,248,.25), 0 30px 80px -20px rgba(99,102,241,.6)',
        button: 'inset 0 1px 0 rgba(255,255,255,.22), 0 1px 2px rgba(30,27,75,.3), 0 8px 20px -8px rgba(79,70,229,.75)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        'pulse-ring': { '0%': { boxShadow: '0 0 0 0 rgba(34,197,94,.5)' }, '100%': { boxShadow: '0 0 0 8px rgba(34,197,94,0)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
      },
      animation: {
        'fade-up': 'fade-up .45s cubic-bezier(.2,.7,.2,1) both',
        'pulse-ring': 'pulse-ring 1.6s ease-out infinite',
        float: 'float 6s ease-in-out infinite',
        shimmer: 'shimmer 6s linear infinite',
      },
    },
  },
  plugins: [],
};
export default config;
