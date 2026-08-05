/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4A90E2',
          light: '#6BA5E7',
          dark: '#357ABD',
          50: 'rgba(74, 144, 226, 0.15)',
          100: 'rgba(74, 144, 226, 0.25)',
        },
        accent: {
          DEFAULT: '#4A90E2',
          muted: '#6BA5E7',
        },
        surface: {
          bg: '#FFFFFF',
          card: '#F5F5F7',
          input: '#F0F0F2',
          muted: '#E5E5EA',
        },
        dark: {
          bg: '#0F1419',
          card: '#1E293B',
          border: '#334155',
          input: '#253041',
          elevated: '#253041',
        },
        border: {
          DEFAULT: '#E5E5EA',
          dark: '#334155',
        },
        text: {
          primary: '#1A1A1A',
          secondary: '#3A3A3C',
          hint: '#8E8E93',
          disabled: '#475569',
        },
        error: {
          DEFAULT: '#E74C3C',
          dark: '#DC2626',
          light: '#FF6B6B',
          bg: 'rgba(231, 76, 60, 0.15)',
        },
        success: {
          DEFAULT: '#00C851',
          light: '#00E676',
          bg: 'rgba(0, 200, 81, 0.15)',
          text: '#065F46',
        },
        warning: {
          DEFAULT: '#FFBB33',
          light: '#FFC947',
          dark: '#92600A',
          bg: 'rgba(255, 187, 51, 0.15)',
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
        'button': '0 4px 12px rgba(74, 144, 226, 0.4)',
        'xl': '0 12px 24px rgba(0, 0, 0, 0.5)',
      },
    },
  },
  plugins: [],
};
