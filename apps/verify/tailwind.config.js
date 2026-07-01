/** @type {import('tailwindcss').Config} */
// Verify app uses the same monochrome ink scale as the student dashboard.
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
        sans: [
          'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI',
          'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif',
        ],
        mono: [
          'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas',
          '"Liberation Mono"', 'monospace',
        ],
      },
      ringColor: { DEFAULT: ink[300] },
    },
  },
  plugins: [],
};
