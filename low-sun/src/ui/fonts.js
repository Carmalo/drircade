// Two families, inlined so nothing loads from outside: Anybody for lettering and figures, Archivo for reading.
import wide from '@fontsource-variable/anybody/files/anybody-latin-standard-normal.woff2';
import text from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2';

export function injectFonts() {
  const s = document.createElement('style');
  s.textContent = `
@font-face{font-family:'LS Wide';font-weight:100 900;font-stretch:50% 150%;font-display:swap;src:url(${wide}) format('woff2')}
@font-face{font-family:'LS Text';font-weight:100 900;font-display:swap;src:url(${text}) format('woff2')}`;
  document.head.append(s);
}
