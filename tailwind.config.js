/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          light: '#3B82F6',
          dark: '#1D4ED8',
          50: '#EFF6FF',
          100: '#DBEAFE',
        },
        accent: {
          DEFAULT: '#2563EB',
          muted: '#93C5FD',
        },
        surface: {
          bg: '#FFFFFF',
          card: '#F5F5F7',
          input: '#F0F0F2',
          muted: '#E5E5EA',
        },
        dark: {
          bg: '#0F1115',
          card: '#1C1E24',
          border: '#2A2D35',
          input: '#23262E',
        },
        border: {
          DEFAULT: '#E5E5EA',
          dark: '#2A2D35',
        },
        text: {
          primary: '#1A1A1A',
          secondary: '#3A3A3C',
          hint: '#8E8E93',
        },
        error: {
          DEFAULT: '#EF4444',
          dark: '#DC2626',
          bg: '#FEF2F2',
        },
        success: {
          DEFAULT: '#10B981',
          bg: '#ECFDF5',
          text: '#065F46',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '20px',
        '4xl': '24px',
      },
      boxShadow: {
        'card': '0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)',
        'card-hover': '0 4px 12px rgba(0,0,0,0.06)',
        'elevated': '0 8px 24px rgba(0,0,0,0.08)',
        'button': '0 2px 8px rgba(37,99,235,0.25)',
      },
    },
  },
  plugins: [],
};
