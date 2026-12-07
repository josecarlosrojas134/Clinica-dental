/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#00685f',
          container: '#008378',
          dark: '#005049',
          soft: '#e6f7f4',
        },
        surface: {
          DEFAULT: '#f8f9ff',
          low: '#eff4ff',
          container: '#e5eeff',
          high: '#dce9ff',
          highest: '#d3e4fe',
          lowest: '#ffffff',
        },
        ink: '#0b1c30',
        muted: '#565e74',
        outline: '#6d7a77',
        'outline-soft': '#bcc9c6',
        mint: '#10b981',
        'mint-dark': '#047857',
        'mint-soft': '#ecfdf5',
        coral: '#f43f5e',
        'coral-dark': '#be123c',
        'coral-soft': '#fff1f2',
        sky: '#0284c7',
        violet: '#8b5cf6',
        amber: '#f59e0b',
        'amber-dark': '#b45309',
        'amber-soft': '#fffbeb',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'ui-sans-serif', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.05), 0 1px 2px -1px rgba(15, 23, 42, 0.03)',
        lift: '0 8px 16px -4px rgba(15, 23, 42, 0.08), 0 2px 4px -1px rgba(15, 23, 42, 0.04)',
        modal: '0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.06)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'fade-up': 'fade-up 180ms ease-out both',
        'fade-in': 'fade-in 150ms ease-out both',
      },
    },
  },
  plugins: [],
};
