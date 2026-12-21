import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--ps-bg) / <alpha-value>)',
        surface: { DEFAULT: 'rgb(var(--ps-surface) / <alpha-value>)', 2: 'rgb(var(--ps-surface-2) / <alpha-value>)' },
        border: 'rgb(var(--ps-border) / <alpha-value>)',
        foreground: 'rgb(var(--ps-fg) / <alpha-value>)',
        muted: 'rgb(var(--ps-muted) / <alpha-value>)',
        primary: { DEFAULT: 'rgb(var(--ps-primary) / <alpha-value>)', hover: 'rgb(var(--ps-primary-hover) / <alpha-value>)' },
        accent: 'rgb(var(--ps-accent) / <alpha-value>)',
        success: 'rgb(var(--ps-success) / <alpha-value>)',
        danger: 'rgb(var(--ps-danger) / <alpha-value>)',
        warning: 'rgb(var(--ps-warning) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-sora)', 'var(--font-inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      maxWidth: { content: '1200px' },
      boxShadow: {
        glow: '0 0 0 1px rgba(24,145,183,0.45), 0 10px 32px -10px rgba(24,145,183,0.6)',
        'glow-sm': '0 6px 20px -8px rgba(24,145,183,0.55)',
        card: '0 1px 0 rgba(255,255,255,0.03) inset, 0 12px 32px -16px rgba(0,0,0,0.6)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'scale-in': {
          from: { opacity: '0', transform: 'translateY(8px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-down': {
          from: { opacity: '0', transform: 'translateY(-8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 200ms ease-out both',
        'scale-in': 'scale-in 200ms ease-out both',
        'slide-down': 'slide-down 180ms ease-out both',
        shimmer: 'shimmer 1.8s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
