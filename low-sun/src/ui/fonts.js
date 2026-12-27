// Bundled latin subsets, inlined by esbuild (loader: { '.woff2': 'dataurl' }).
import n7 from '@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-700-normal.woff2';
import n8 from '@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-800-normal.woff2';
import b5 from '@fontsource/saira/files/saira-latin-500-normal.woff2';
import b6 from '@fontsource/saira/files/saira-latin-600-normal.woff2';

export function injectFonts() {
  const face = (family, weight, url) => `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(${url}) format('woff2')}`;
  const s = document.createElement('style');
  s.textContent = face('LS Num', 700, n7) + face('LS Num', 800, n8) + face('LS Text', 500, b5) + face('LS Text', 600, b6);
  document.head.append(s);
}
