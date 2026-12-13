/** Design tokens: "Field Intelligence" — colours are CSS variables (see src/index.css) so dark/light switch at runtime. */
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), 'surface-2': v('surface-2'), border: v('border'), text: v('text'), muted: v('muted'),
        primary: v('primary'), accent: v('accent'), healthy: v('healthy'), disease: v('disease'), water: v('water'), warning: v('warning'),
        'on-primary': v('on-primary'), 'on-accent': v('on-accent'),
      },
      fontFamily: { sans: ['Inter', '"Noto Sans Devanagari"', 'system-ui', 'sans-serif'] },
      fontSize: { xs: ['12px', '16px'], sm: ['14px', '20px'], base: ['16px', '24px'], lg: ['20px', '28px'], xl: ['24px', '32px'], '2xl': ['32px', '40px'] },
      borderRadius: { card: '18px' },
      boxShadow: { glow: '0 0 24px rgb(var(--primary) / 0.25)' },
    },
  },
  plugins: [],
};
