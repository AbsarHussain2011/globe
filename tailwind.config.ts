import type { Config } from 'tailwindcss';

// Palette: green-black charcoal, bone text, one phosphor-green accent.
// Severity colours (danger/warn/caution/info) are for data only, never decoration.
export default {
  content: ['./client/index.html', './client/src/**/*.ts'],
  theme: {
    extend: {
      colors: {
        ink: '#0B0C0A',
        surface: '#10120E',
        raised: '#161913',
        line: '#252A21',
        'line-strong': '#3A4134',
        fg: '#DADCCF',
        mute: '#868D7E',
        dim: '#5A6153',
        accent: '#8BD17C',
        'accent-ink': '#0B0C0A',
        danger: '#E5534B',
        warn: '#E3883A',
        caution: '#D7BE4A',
        info: '#6A9BC4',
        ok: '#8BD17C',
      },
      fontFamily: {
        sans: ['"Instrument Sans"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        serif: ['Newsreader', 'Georgia', 'serif'],
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(3px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-up': 'fade-up .12s ease-out both',
      },
    },
  },
  plugins: [],
} satisfies Config;
