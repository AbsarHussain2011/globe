import type { Config } from 'tailwindcss';

export default {
  content: ['./client/index.html', './client/src/**/*.ts'],
  theme: {
    extend: {
      colors: {
        ink: '#050a18',
        panel: 'rgba(8,20,44,0.78)',
        line: '#12507a',
        glow: '#19d3ff',
        fg: '#e6f4ff',
        mute: '#7fa3c4',
        danger: '#ff4d5e',
        warn: '#ff9a2e',
        caution: '#ffd93d',
        info: '#3ea6ff',
        ok: '#37e08b',
        violet: '#b46bff',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Rajdhani', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 0 14px rgba(25,211,255,.12) inset, 0 0 10px rgba(25,211,255,.08)',
        glow: '0 0 12px rgba(25,211,255,.45)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        blink: { '0%,80%,100%': { opacity: '.2' }, '40%': { opacity: '1' } },
        'orb-pulse': { '0%,100%': { boxShadow: '0 0 14px #19d3ff' }, '50%': { boxShadow: '0 0 26px #19d3ff' } },
      },
      animation: {
        'fade-up': 'fade-up .25s ease-out both',
        blink: 'blink 1.2s infinite both',
        'orb-pulse': 'orb-pulse 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
