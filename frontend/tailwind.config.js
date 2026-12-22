/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        linen: '#F6F4EE',
        sand: '#EDE9DF',
        surface: '#FFFFFF',
        pine: {
          DEFAULT: '#1D3525',
          soft: '#2A4734',
          muted: '#B8C9BC',
        },
        ink: '#1C1B18',
        muted: '#68645D',
        line: '#E3DED3',
        moss: {
          DEFAULT: '#3E6234',
          soft: '#EAF1E6',
        },
        ochre: {
          DEFAULT: '#B4690E',
          soft: '#FBF1DF',
        },
        brick: {
          DEFAULT: '#BC3F2B',
          soft: '#FCEBE8',
        },
        soil: {
          DEFAULT: '#7A5434',
          soft: '#F4EDE6',
        },
      },
      fontFamily: {
        serif: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'Segoe UI', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28, 27, 24, 0.04)',
        drawer: '-8px 0 32px rgba(28, 27, 24, 0.08)',
        modal: '0 12px 32px rgba(28, 27, 24, 0.14)',
      },
    },
  },
  plugins: [],
}
