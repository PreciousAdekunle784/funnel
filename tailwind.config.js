/** Brand tokens for the Sofia Kakkava funnel.
 *  Palette comes from her own material: warm daylight photography,
 *  the cream/white editorial pages, and the yellow of The Freedom Office cover. */
module.exports = {
  content: ['./*.html', './assets/js/*.js'],
  theme: {
    extend: {
      colors: {
        ink: '#141414',      // text + primary buttons
        cream: '#FFFCF8',    // page background (existing brand cream)
        sand: '#F6F1EA',     // alternate warm section background
        line: '#E8E2D9',     // hairlines, card borders
        muted: '#5F5A54',    // body copy on light backgrounds (AA on cream)
        sun: '#FDC108',      // single accent, from the book cover; never for text on white
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
