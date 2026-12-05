import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ekvant: {
          navy: '#0A1F44',
          navyDark: '#061530',
          royal: '#1546A0',
          royalLight: '#1E5CD1',
          cyan: '#00D2FF',
          cyanSoft: '#E0F9FF',
          surface: '#F4F7FB',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        logoReveal: {
          '0%': { opacity: '0', transform: 'scale(0.88) translateY(8px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        cyanSweep: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(200%)' },
        },
      },
      animation: {
        logoReveal: 'logoReveal 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        cyanSweep: 'cyanSweep 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
