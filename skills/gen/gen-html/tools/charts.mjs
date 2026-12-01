// Build-time SVG charts. Every model-provided string is escaped here, so the
// templates can inline the result with Eta's raw tag.
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const nf = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2});
export const fmt = (n) => nf.format(Number(n) || 0);

// Round the axis top to a 1/2/2.5/5/10 step so labels stay readable.
function niceScale(max, ticks = 4) {
  if (!(max > 0)) return {step: 1, top: ticks};
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  return {step, top: step * ticks};
}

const clip = (text, width) => {
  const chars = [...String(text ?? '')];
  return chars.length > width ? chars.slice(0, Math.max(1, width - 1)).join('') + '…' : chars.join('');
};

const open = (label, width = 760, height = 300) =>
  `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg"><title>${esc(label)}</title>`;

const empty = () => '<p class="chart-empty">暂无数据</p>';

function axes(svg, {ml, mr, mt, ih, step, ticks, y}) {
  for (let i = 0; i <= ticks; i++) {
    const value = step * i;
    const yy = y(value);
    svg.push(`<line x1="${ml}" y1="${yy.toFixed(1)}" x2="${760 - mr}" y2="${yy.toFixed(1)}" class="grid"/>`);
    svg.push(`<text x="${ml - 8}" y="${(yy + 4).toFixed(1)}" text-anchor="end" class="axis">${esc(fmt(value))}</text>`);
  }
  svg.push(`<line x1="${ml}" y1="${mt + ih}" x2="${760 - mr}" y2="${mt + ih}" class="axis-line"/>`);
}

export function barChart(block) {
  const data = (block.data ?? []).filter((d) => Number.isFinite(d.value));
  if (!data.length) return empty();

  const W = 760;
  const H = 300;
  const ml = 52;
  const mr = 12;
  const mt = 20;
  const mb = 48;
  const iw = W - ml - mr;
  const ih = H - mt - mb;
  const steps = 4;
  const max = Math.max(...data.map((d) => d.value), 0);
  const {step, top} = niceScale(max, steps);
  const y = (v) => mt + ih - (v / top) * ih;
  const band = iw / data.length;
  const barW = Math.min(64, band * 0.62);
  const fontSize = data.length > 14 ? 10 : 12;
  const labelWidth = Math.max(3, Math.floor(band / (fontSize * 1.05)));

  const parts = [open(block.title || '柱状图', W, H)];
  axes(parts, {ml, mr, mt, ih, step, ticks: steps, y});

  data.forEach((d, i) => {
    const cx = ml + band * i + band / 2;
    const height = Math.max(0, (d.value / top) * ih);
    const topY = mt + ih - height;
    // Bars measure one series, so one color; categorical hues are for pie.
    parts.push(
      `<rect class="bar" x="${(cx - barW / 2).toFixed(1)}" y="${topY.toFixed(1)}" width="${barW.toFixed(1)}" height="${height.toFixed(1)}" rx="3" fill="var(--chart-1)"/>`,
    );
    if (data.length <= 12) {
      parts.push(
        `<text x="${cx.toFixed(1)}" y="${(topY - 6).toFixed(1)}" text-anchor="middle" class="val">${esc(fmt(d.value))}</text>`,
      );
    }
    parts.push(
      `<text x="${cx.toFixed(1)}" y="${H - mb + 20}" text-anchor="middle" class="axis" font-size="${fontSize}">${esc(clip(d.label, labelWidth))}</text>`,
    );
  });

  parts.push('</svg>');
  return parts.join('');
}

export function lineChart(block) {
  const data = (block.data ?? []).filter((d) => Number.isFinite(d.value));
  if (!data.length) return empty();

  const W = 760;
  const H = 300;
  const ml = 52;
  const mr = 16;
  const mt = 20;
  const mb = 48;
  const iw = W - ml - mr;
  const ih = H - mt - mb;
  const steps = 4;
  const max = Math.max(...data.map((d) => d.value), 0);
  const {step, top} = niceScale(max, steps);
  const y = (v) => mt + ih - (v / top) * ih;
  const x = (i) => (data.length === 1 ? ml + iw / 2 : ml + (i / (data.length - 1)) * iw);
  const fontSize = data.length > 14 ? 10 : 12;
  const labelWidth = Math.max(3, Math.floor(iw / data.length / (fontSize * 1.05)));

  const parts = [open(block.title || '折线图', W, H)];
  axes(parts, {ml, mr, mt, ih, step, ticks: steps, y});

  const points = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  parts.push(`<polyline points="${points}" class="line"/>`);
  data.forEach((d, i) => {
    parts.push(`<circle cx="${x(i).toFixed(1)}" cy="${y(d.value).toFixed(1)}" r="4" class="dot"/>`);
    if (data.length <= 12) {
      parts.push(
        `<text x="${x(i).toFixed(1)}" y="${(y(d.value) - 10).toFixed(1)}" text-anchor="middle" class="val">${esc(fmt(d.value))}</text>`,
      );
    }
    parts.push(
      `<text x="${x(i).toFixed(1)}" y="${H - mb + 20}" text-anchor="middle" class="axis" font-size="${fontSize}">${esc(clip(d.label, labelWidth))}</text>`,
    );
  });

  parts.push('</svg>');
  return parts.join('');
}

const polar = (cx, cy, r, angle) => [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];

export function pieChart(block) {
  const data = (block.data ?? []).filter((d) => Number.isFinite(d.value) && d.value > 0);
  if (!data.length) return empty();

  const W = 760;
  const H = 300;
  const cx = 190;
  const cy = H / 2;
  const r = 96;
  const total = data.reduce((sum, d) => sum + d.value, 0);

  const parts = [open(block.title || '饼图', W, H)];
  let angle = -Math.PI / 2;

  data.forEach((d, i) => {
    const next = angle + (d.value / total) * Math.PI * 2;
    const color = `var(--chart-${(i % 6) + 1})`;
    if (data.length === 1) {
      parts.push(`<circle class="pie-fill" cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`);
    } else {
      const [x0, y0] = polar(cx, cy, r, angle);
      const [x1, y1] = polar(cx, cy, r, next);
      const large = next - angle > Math.PI ? 1 : 0;
      parts.push(
        `<path class="pie-fill" d="M${cx},${cy} L${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 ${large} 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${color}"/>`,
      );
    }

    const share = d.value / total;
    if (share >= 0.07) {
      const [lx, ly] = polar(cx, cy, r * 0.62, (angle + next) / 2);
      parts.push(
        `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" class="slice">${Math.round(share * 100)}%</text>`,
      );
    }

    const legendY = 64 + i * 26;
    parts.push(
      `<rect class="pie-key" x="410" y="${legendY - 10}" width="10" height="10" rx="2" fill="${color}"/>` +
        `<text x="430" y="${legendY}" class="axis">${esc(clip(d.label, 16))} · ${esc(fmt(d.value))}</text>`,
    );
    angle = next;
  });

  parts.push('</svg>');
  return parts.join('');
}

export function renderChart(block) {
  if (block.kind === 'line') return lineChart(block);
  if (block.kind === 'pie') return pieChart(block);
  return barChart(block);
}
