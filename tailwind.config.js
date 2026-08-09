/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#162839',
          light: '#B5C8DF',
          dark: '#0E1D2B',
          50: 'rgba(22, 40, 57, 0.15)',
          100: 'rgba(22, 40, 57, 0.25)',
        },
        accent: {
          DEFAULT: '#162839',
          muted: '#B5C8DF',
        },
        surface: {
          bg: '#FBF9FA',
          card: '#F5F3F4',
          input: '#EFEDEF',
          muted: '#E8E6E7',
        },
        dark: {
          bg: '#0F1419',
          card: '#1E293B',
          border: '#334155',
          input: '#253041',
          elevated: '#253041',
        },
        border: {
          DEFAULT: '#C4C6CD',
          dark: '#334155',
        },
        text: {
          primary: '#162839',
          secondary: '#43474C',
          hint: '#74777D',
          disabled: '#8E8E93',
        },
        error: {
          DEFAULT: '#E74C3C',
          dark: '#C0392B',
          light: '#FF6B6B',
          bg: 'rgba(231, 76, 60, 0.15)',
        },
        success: {
          DEFAULT: '#27AE60',
          light: '#2ECC71',
          bg: 'rgba(39, 174, 96, 0.15)',
          text: '#006D37',
        },
        warning: {
          DEFAULT: '#F39C12',
          light: '#F5B041',
          dark: '#B9770E',
          bg: 'rgba(243, 156, 18, 0.15)',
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
