// Build-time TeX -> SVG via MathJax. The page gets inline <svg> with path
// outlines, so it needs no math fonts, no MathJax JS, and no network.
import MathJax from 'mathjax';

// Common notation from LaTeX's physics package, which MathJax does not ship.
// Auto-sizing \qty is left out: it needs delimiter parsing, use \left( \right).
const MACROS = {
  abs: [String.raw`\left|#1\right|`, 1],
  norm: [String.raw`\left\|#1\right\|`, 1],
  dd: [String.raw`\mathrm{d}#1`, 1],
  dv: [String.raw`\frac{\mathrm{d}#1}{\mathrm{d}#2}`, 2],
  pdv: [String.raw`\frac{\partial #1}{\partial #2}`, 2],
  vb: [String.raw`\mathbf{#1}`, 1],
  va: [String.raw`\vec{#1}`, 1],
  bra: [String.raw`\langle #1|`, 1],
  ket: [String.raw`|#1\rangle`, 1],
  braket: [String.raw`\langle #1\rangle`, 1],
  ev: [String.raw`\langle #1\rangle`, 1],
};

const ENTITIES = {'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'"};
const decode = (text) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m]);

export async function createMathRenderer() {
  await MathJax.init({
    loader: {load: ['input/tex', 'output/svg', '[tex]/mhchem', 'ui/safe', 'a11y/assistive-mml']},
    // No require/autoload: they would pull in the html extension, whose \href
    // and \style can inject links and CSS from model-authored TeX.
    tex: {packages: {'[+]': ['mhchem'], '[-]': ['require', 'autoload', 'noundefined']}, macros: MACROS},
    // One shared <defs> of glyph paths for the whole page; each formula then
    // references it. Much smaller than repeating the paths per formula.
    svg: {fontCache: 'global'},
  });

  const adaptor = MathJax.startup.adaptor;
  const fontCache = MathJax.startup.document.outputJax.fontCache;

  return {
    render(tex, {display = true} = {}) {
      const svg = adaptor.serializeXML(MathJax.tex2svg(tex, {display}));
      // MathJax typesets errors inline unless asked; fail the build instead so
      // a bad command cannot ship as red text in the page.
      const error = /data-mjx-error="([^"]*)"/.exec(svg);
      if (error) throw new Error(decode(error[1]));
      return svg;
    },

    defs() {
      if (!fontCache.cache.size) return '';
      return `<svg xmlns="http://www.w3.org/2000/svg" style="display: none" aria-hidden="true">${adaptor.serializeXML(fontCache.defs)}</svg>`;
    },
  };
}
