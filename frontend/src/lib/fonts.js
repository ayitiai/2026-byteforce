/**
 * Attaches the web-font stylesheet that index.html only preloads, so fonts
 * never block the first paint (a CSP-safe replacement for the inline
 * `onload="this.rel='stylesheet'"` trick, which script-src 'self' forbids).
 */
export function loadWebFonts(doc = document) {
  const preload = doc.getElementById('jp-fonts')
  if (!preload || doc.querySelector('link[data-jp-fonts]')) return
  const stylesheet = doc.createElement('link')
  stylesheet.rel = 'stylesheet'
  stylesheet.href = preload.href
  stylesheet.dataset.jpFonts = ''
  doc.head.append(stylesheet)
}
