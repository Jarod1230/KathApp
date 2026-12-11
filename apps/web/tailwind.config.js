/**
 * Colours live in tokens.css as plain hex per theme. color-mix() lets
 * Tailwind's opacity modifiers (`bg-danger/10`) work on top of them.
 */
const withAlpha = (token) =>
  `color-mix(in srgb, var(${token}) calc(<alpha-value> * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        bg: withAlpha('--color-bg'),
        surface: withAlpha('--color-surface'),
        'surface-sunken': withAlpha('--color-surface-sunken'),
        text: withAlpha('--color-text'),
        muted: withAlpha('--color-text-muted'),
        accent: withAlpha('--color-accent'),
        'accent-text': withAlpha('--color-accent-text'),
        // Gold for decorative, aria-hidden line work only (Ornament.tsx). Not
        // for text: as text it fails contrast on the light ground, which is
        // what test/contrast.spec.ts guards against with `text-accent`.
        ornament: withAlpha('--color-accent'),
        'on-accent': withAlpha('--color-on-accent'),
        focus: withAlpha('--color-focus'),
        border: withAlpha('--color-border'),
        'border-strong': withAlpha('--color-border-strong'),
        ink: withAlpha('--color-ink'),
        'on-ink': withAlpha('--color-on-ink'),
        'on-ink-muted': withAlpha('--color-on-ink-muted'),
        'ink-accent': withAlpha('--color-ink-accent'),
        'ink-border': withAlpha('--color-ink-border'),
        danger: withAlpha('--color-danger'),
        success: withAlpha('--color-success'),
        warning: withAlpha('--color-warning'),
      },
      spacing: {
        1: 'var(--space-1)',
        2: 'var(--space-2)',
        3: 'var(--space-3)',
        4: 'var(--space-4)',
        5: 'var(--space-5)',
        6: 'var(--space-6)',
        7: 'var(--space-7)',
        8: 'var(--space-8)',
        9: 'var(--space-9)',
        10: 'var(--space-10)',
        11: 'var(--space-11)',
        12: 'var(--space-12)',
        13: 'var(--space-13)',
        14: 'var(--space-14)',
        15: 'var(--space-15)',
        16: 'var(--space-16)',
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        xl: 'var(--radius-xl)',
      },
      boxShadow: {
        'elev-0': 'var(--elev-0)',
        'elev-1': 'var(--elev-1)',
        'elev-2': 'var(--elev-2)',
      },
      fontFamily: {
        sans: 'var(--font-sans)',
        serif: 'var(--font-serif)',
        display: 'var(--font-display)',
      },
      fontSize: {
        xs: 'var(--text-xs)',
        sm: 'var(--text-sm)',
        base: 'var(--text-base)',
        lg: 'var(--text-lg)',
        xl: 'var(--text-xl)',
        '2xl': 'var(--text-2xl)',
        '3xl': 'var(--text-3xl)',
        '4xl': 'var(--text-4xl)',
        display: 'var(--text-display)',
        hero: 'var(--text-hero)',
      },
      lineHeight: {
        tight: 'var(--leading-tight)',
        snug: 'var(--leading-snug)',
        prose: 'var(--leading-prose)',
      },
      letterSpacing: {
        label: 'var(--tracking-label)',
      },
      maxWidth: {
        measure: 'var(--measure)',
      },
    },
  },
  plugins: [],
};
