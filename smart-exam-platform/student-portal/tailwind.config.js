/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#061744',
        coral: '#F26345',
        'light-gray': '#EEEEEE',
        white: '#FFFFFF',
        charcoal: '#252525',
        'muted-gray': '#8A8A8A',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}