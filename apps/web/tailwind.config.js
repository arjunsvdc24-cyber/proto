/** @type {import('tailwindcss').Config} */
// Monochrome design system — every color comes from the ink scale below.
// Custom colors are restricted so `bg-blue-500` / `text-red-600` etc. cannot compile.
// Status is conveyed by icon + text label, not by hue.
const ink = {
  0:   '#ffffff',
  50:  '#fafafa',
  100: '#f5f5f5',
  200: '#e5e5e5',
  300: '#d4d4d4',
  400: '#a3a3a3',
  500: '#737373',
  600: '#525252',
  700: '#404040',
  800: '#262626',
  900: '#171717',
  950: '#0a0a0a',
  1000:'#000000',
};
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    // Replace (don't extend) so only ink + a tiny set of utility tokens exist.
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      black: ink[1000],
      white: ink[0],
      ink,
    },
    extend: {
      fontFamily: {
        mono: [
          'Geist Mono', 'JetBrains Mono', 'ui-monospace', 'SFMono-Regular',
          'Menlo', 'Consolas', '"Liberation Mono"', 'monospace',
        ],
        serif: [
          'Instrument Serif', 'Georgia', 'Cambria', '"Times New Roman"', 'serif',
        ],
        logo: [
          'Geist Mono', 'JetBrains Mono', 'ui-monospace',
          'SFMono-Regular', 'Menlo', 'Consolas', 'monospace',
        ],
      },
      ringColor: { DEFAULT: ink[300] },
    },
  },
  plugins: [],
};
