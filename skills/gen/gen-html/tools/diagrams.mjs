// Build-time Mermaid -> SVG. pele has no runtime dependencies and renders
// synchronously in Node, so no browser or headless Chrome is involved.
import {render} from 'pele';

// Links and images stay off: model-authored Mermaid source must not pull
// external resources into a page that promises to work offline.
export function renderDiagram(source, index) {
  const {svg, width, height} = render(source, {
    links: false,
    images: false,
    // Matches the root font size in theme.css so diagram text sits on the
    // page's type scale; pele's own default is 16.
    fontSize: 14,
    maxWidth: 760,
    idPrefix: `dg${index}`,
  });

  // Defence in depth for future pele versions: the tag list is small enough
  // that a stray URL or script is a build failure, not a warning.
  const local = svg.replace(/xmlns(:[\w-]+)?="http:\/\/www\.w3\.org\/[^"]*"/g, '');
  if (/https?:\/\//i.test(local) || /<script|javascript:/i.test(svg)) {
    throw new Error('图的 SVG 含外部资源或脚本，已拒绝内联');
  }

  return {svg, width: Math.round(width), height: Math.round(height)};
}
