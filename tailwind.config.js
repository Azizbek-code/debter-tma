/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          light: '#B5C8DF',
          dark: '#0E1D2B',
          50: 'rgb(var(--color-primary) / 0.15)',
          100: 'rgb(var(--color-primary) / 0.25)',
        },
        accent: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          muted: '#B5C8DF',
        },
        surface: {
          bg: 'rgb(var(--color-surface-bg) / <alpha-value>)',
          card: 'rgb(var(--color-surface-card) / <alpha-value>)',
          input: 'rgb(var(--color-surface-input) / <alpha-value>)',
          muted: 'rgb(var(--color-surface-muted) / <alpha-value>)',
        },
        dark: {
          bg: '#0F1419',
          card: '#1E293B',
          border: '#334155',
          input: '#253041',
          elevated: '#253041',
        },
        border: {
          DEFAULT: 'rgb(var(--color-border) / <alpha-value>)',
          dark: '#334155',
        },
        text: {
          primary: 'rgb(var(--color-text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--color-text-secondary) / <alpha-value>)',
          hint: 'rgb(var(--color-text-hint) / <alpha-value>)',
          disabled: 'rgb(var(--color-text-disabled) / <alpha-value>)',
        },
        error: {
          DEFAULT: 'rgb(var(--color-error) / <alpha-value>)',
          dark: 'rgb(var(--color-error-dark) / <alpha-value>)',
          light: 'rgb(var(--color-error-light) / <alpha-value>)',
          bg: 'rgb(var(--color-error) / 0.15)',
        },
        success: {
          DEFAULT: 'rgb(var(--color-success) / <alpha-value>)',
          light: 'rgb(var(--color-success-light) / <alpha-value>)',
          bg: 'rgb(var(--color-success) / 0.15)',
          text: 'rgb(var(--color-success-text) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--color-warning) / <alpha-value>)',
          light: 'rgb(var(--color-warning-light) / <alpha-value>)',
          dark: 'rgb(var(--color-warning-dark) / <alpha-value>)',
          bg: 'rgb(var(--color-warning) / 0.15)',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '20px',
        '4xl': '24px',
      },
      boxShadow: {
        'card': '0 2px 4px rgba(0, 0, 0, 0.2)',
        'card-hover': '0 4px 8px rgba(0, 0, 0, 0.3)',
        'elevated': '0 8px 16px rgba(0, 0, 0, 0.4)',
        'button': '0 4px 12px rgba(22, 40, 57, 0.35)',
        'xl': '0 12px 24px rgba(0, 0, 0, 0.5)',
      },
    },
  },
  plugins: [],
};
