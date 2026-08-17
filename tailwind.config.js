/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        teal: {
          900: '#0F3D48',
          700: '#14505E',
          500: '#1F6E7D',
          300: '#5A9DAB',
          100: '#E7F1F0',
          50: '#F3F9F8',
        },
        saffron: {
          700: '#8A6120',
          600: '#B8802A',
          500: '#D9A441',
          300: '#E8C06E',
          100: '#FBEED2',
          50: '#FDF6E8',
        },
        owed: {
          DEFAULT: '#C1483A',
          bg: '#FBE6E2',
        },
        paid: {
          DEFAULT: '#3E8E5A',
          bg: '#E4F2E7',
        },
        paper: '#F7F6F1',
        ink: {
          DEFAULT: '#1E2A2C',
          soft: '#5C6B6C',
          faint: '#98A3A3',
        },
        surface: {
          bg: '#EDEAE0',
          card: '#FFFFFF',
          input: '#F0EDE4',
          muted: '#E8E5DB',
        },
        border: {
          DEFAULT: '#E4E1D6',
          dark: '#3A3A5E',
        },
        primary: {
          DEFAULT: '#14505E',
          light: '#E7F1F0',
          dark: '#0F3D48',
          50: '#14505E26',
          100: '#14505E40',
        },
        accent: {
          DEFAULT: '#D9A441',
          muted: '#E8C06E',
        },
        error: {
          DEFAULT: '#C1483A',
          dark: '#A03830',
          light: '#FBE6E2',
          bg: '#FBE6E2',
        },
        success: {
          DEFAULT: '#3E8E5A',
          light: '#E4F2E7',
          bg: '#E4F2E7',
          text: '#2D6E42',
        },
        warning: {
          DEFAULT: '#D9A441',
          light: '#FBEED2',
          dark: '#B8802A',
          bg: '#FBEED2',
        },
        text: {
          primary: '#1E2A2C',
          secondary: '#5C6B6C',
          hint: '#98A3A3',
          disabled: '#B5B0A6',
        },
        dark: {
          bg: '#1A1A2E',
          card: '#23233F',
          border: '#3A3A5E',
          input: '#2D2D4D',
          elevated: '#2D2D4D',
        },
      },
      fontFamily: {
        display: ['Sora', '-apple-system', 'sans-serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        'card': '16px',
        'pill': '999px',
        'xl': '16px',
        '2xl': '24px',
        '3xl': '20px',
      },
      boxShadow: {
        'card': '0 1px 4px rgba(30, 42, 44, 0.06)',
        'card-hover': '0 4px 12px rgba(30, 42, 44, 0.1)',
        'elevated': '0 8px 24px rgba(15, 61, 72, 0.18)',
        'button': '0 2px 8px rgba(20, 80, 94, 0.25)',
        'fab': '0 8px 24px rgba(185, 128, 42, 0.35)',
      },
    },
  },
  plugins: [],
};
