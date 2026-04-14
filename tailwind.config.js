/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'anthropic-dark': '#141413',
        'anthropic-light': '#faf9f5',
        'anthropic-gray': '#b0aea5',
        'anthropic-light-gray': '#e8e6dc',
        'anthropic-orange': '#d97757',
        'anthropic-blue': '#6a9bcc',
        'anthropic-green': '#788c5d',
      },
      fontFamily: {
        'poppins': ['Poppins', 'Arial', 'sans-serif'],
        'lora': ['Lora', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
