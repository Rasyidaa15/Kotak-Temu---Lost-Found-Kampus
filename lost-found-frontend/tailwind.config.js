/** @type {import('tailwindcss').Config} */
function withOpacity(variable) {
  return `rgb(var(${variable}) / <alpha-value>)`;
}

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: withOpacity('--c-ink-700'),
          50: withOpacity('--c-ink-50'),
          100: withOpacity('--c-ink-100'),
          400: withOpacity('--c-ink-400'),
          600: withOpacity('--c-ink-600'),
          700: withOpacity('--c-ink-700'),
          900: withOpacity('--c-ink-900'),
        },
        paper: {
          DEFAULT: withOpacity('--c-paper'),
          dim: withOpacity('--c-paper-dim'),
        },
        surface: withOpacity('--c-surface'),
        amber: {
          DEFAULT: withOpacity('--c-amber'),
          600: withOpacity('--c-amber-600'),
          700: withOpacity('--c-amber-700'),
        },
        moss: {
          DEFAULT: withOpacity('--c-moss'),
          100: withOpacity('--c-moss-100'),
          600: withOpacity('--c-moss-600'),
        },
        rust: {
          DEFAULT: withOpacity('--c-rust'),
          100: withOpacity('--c-rust-100'),
        },
        // Fixed (non theme-reactive) tones for surfaces/text that must stay put
        // regardless of light/dark mode, e.g. dark text on a bright accent button,
        // or a solid neutral button that always pairs with white text.
        brand: '#1B2417',
        onaccent: '#26311F',
        solid: { DEFAULT: '#3E4C38', 600: '#4E5E46' },
      },
      fontFamily: {
        display: ['"Fraunces"', 'ui-serif', 'Georgia', 'serif'],
        body: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        ticket: '6px',
      },
      keyframes: {
        'stamp-in': {
          '0%': { opacity: '0', transform: 'rotate(-10deg) scale(0.9)' },
          '100%': { opacity: '1', transform: 'rotate(-3deg) scale(1)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'stamp-in': 'stamp-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        rise: 'rise 0.5s ease-out both',
      },
    },
  },
  plugins: [],
};
