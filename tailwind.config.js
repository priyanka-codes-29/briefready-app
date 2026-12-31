/** @type {import('tailwindcss').Config} */
tailwind.config = {
  // Note: If you switch from the Tailwind CDN to a build tool (Vite/PostCSS),
  // replace `tailwind.config =` above with `module.exports =` and uncomment `content`.
  // content: ["./index.html", "./app.js"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        slateTeal: '#141413',
        sageMint: '#C85A32',
        terracotta: '#9E3B1E',
        warmSand: '#F5EFE6',
        sandBorder: '#DFD5C5',
        amberWarm: '#B45309',
      },
    },
  },
};