/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sentinel: {
          bg: '#060911',
          surface: '#0c1220',
          panel: '#11192b',
          elevated: '#162036',
          border: '#1e2c48',
          borderStrong: '#2c3f66',
          text: '#e6edf7',
          muted: '#8ea0bc',
          subtle: '#5d6f8e',
          blue: '#3b82f6',
          cyan: '#06b6d4',
          violet: '#8b5cf6',
          healthy: '#10b981',
          warning: '#f59e0b',
          critical: '#ef4444',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      boxShadow: {
        panel: '0 1px 2px 0 rgba(0, 0, 0, 0.45), inset 0 1px 0 0 rgba(255, 255, 255, 0.03)',
        elevated: '0 12px 32px -8px rgba(0, 0, 0, 0.65)',
      },
    },
  },
  plugins: [],
};
