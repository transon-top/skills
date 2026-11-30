// Build-time gnuplot -> inline SVG for y = f(x) curves. Like charts and
// diagrams, the page ships the drawing only: no gnuplot, no scripts, no fonts.
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

const run = promisify(execFile);

const INSTALL_HINT =
  '安装 gnuplot：macOS 用 `brew install gnuplot`；Debian/Ubuntu 用 `sudo apt install gnuplot`；' +
  'Fedora 用 `sudo dnf install gnuplot`；Windows 从 https://gnuplot.sourceforge.io 下载安装包。';

// Numeric, side-effect-free gnuplot functions. Identifiers outside this list
// (system, time, rand, string functions, ...) never reach the script: the
// expression is model-authored and runs on the build machine.
const FUNCTIONS = new Set([
  'abs', 'acos', 'acosh', 'airy', 'arg', 'asin', 'asinh', 'atan', 'atan2', 'atanh',
  'besi0', 'besi1', 'besj0', 'besj1', 'besy0', 'besy1', 'cbrt', 'cdawson', 'ceil',
  'cerf', 'conj', 'cos', 'cosh', 'erf', 'erfc', 'erfi', 'exp', 'expint', 'faddeeva',
  'floor', 'gamma', 'ibeta', 'igamma', 'imag', 'int', 'inverf', 'invibeta',
  'invigamma', 'invnorm', 'lambertw', 'lgamma', 'log', 'log10', 'norm', 'pi',
  'real', 'round', 'sgn', 'sin', 'sinh', 'sqrt', 'tan', 'tanh', 'uigamma', 'voigt',
  'zeta',
]);

// gnuplot's svg terminal prints `rgb(204, 0, n)`; n only ever comes from this
// map, which turns generated sentinel colors into theme tokens after the run.
const TOKENS = {
  1: 'var(--chart-1)',
  2: 'var(--chart-2)',
  3: 'var(--chart-3)',
  4: 'var(--chart-4)',
  10: 'var(--muted)', // border and zero axes
  11: 'var(--line)', // grid
  12: 'var(--muted)', // tick labels
  13: 'var(--text)', // legend text
  14: 'var(--text)', // axis labels
};

const EXPR_CHARS = /^[0-9A-Za-z_+\-*/%()., \t]+$/;
const IDENTIFIER = /\b[A-Za-z_][A-Za-z0-9_]*\b/g;
const XML_ESCAPE = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const escapeXml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => XML_ESCAPE[c]);

let available = false;

export async function ensureGnuplot() {
  if (available) return;
  try {
    await run('gnuplot', ['--version'], {timeout: 5000});
    available = true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`未找到 gnuplot，plot 组件需要它把函数曲线转成 SVG。${INSTALL_HINT}`);
    }
    throw new Error(`无法运行 gnuplot：${(error.stderr || error.message).trim()}`);
  }
}

function checkExpression(expr, where) {
  // gnuplot parses ^ as bitwise XOR, so a model writing x^2 would silently get
  // a boolean result; point at ** instead of letting it through.
  if (expr.includes('^')) {
    throw new Error(`${where}: gnuplot 的 ^ 是按位异或，幂请写 **（如 x**2）`);
  }
  if (!EXPR_CHARS.test(expr)) {
    throw new Error(`${where}: 表达式只能包含数字、x、函数名、空格与 + - * / % ** ( ) . ,`);
  }
  for (const name of expr.match(IDENTIFIER) ?? []) {
    // gnuplot identifiers are case-sensitive: SIN() would pass a lowercased
    // whitelist and then fail in gnuplot, so only lowercase names are allowed.
    if (name !== 'x' && !FUNCTIONS.has(name)) {
      throw new Error(`${where}: 不支持「${name}」；变量只有 x，函数名区分大小写且只用小写，可用函数见 references/plotting.md`);
    }
  }
}

function quoteText(text, where) {
  if (/[\r\n\\]/.test(text)) throw new Error(`${where}: 不能含换行或反斜杠`);
  return `'${text.replace(/'/g, "''")}'`;
}

function checkRange(value, where) {
  if (!Number.isFinite(value)) throw new Error(`${where}: 必须是有限数字`);
}

export async function renderPlot(block) {
  const where = 'plot';
  const xmin = Number(block.xmin);
  const xmax = Number(block.xmax);
  checkRange(xmin, `${where}/xmin`);
  checkRange(xmax, `${where}/xmax`);
  if (xmin >= xmax) throw new Error(`${where}: xmin 必须小于 xmax`);
  if (block.ymin !== undefined) checkRange(block.ymin, `${where}/ymin`);
  if (block.ymax !== undefined) checkRange(block.ymax, `${where}/ymax`);
  if (block.ymin !== undefined && block.ymax !== undefined && block.ymin >= block.ymax) {
    throw new Error(`${where}: ymin 必须小于 ymax`);
  }

  if (block.axes !== undefined && block.axes !== 'origin' && block.axes !== 'border') {
    throw new Error(`${where}: axes 只能是 origin（原点正交）或 border（左边与下边）`);
  }
  // Default to crossing axes only when the origin is inside the known ranges;
  // a first-quadrant plot keeps the border layout instead of labels floating
  // without a frame.
  const originOutside =
    xmin >= 0 || xmax <= 0 ||
    (block.ymin !== undefined && block.ymin >= 0) ||
    (block.ymax !== undefined && block.ymax <= 0);
  const axes = block.axes ?? (originOutside ? 'border' : 'origin');

  const series = (block.series ?? []).map((item, i) => {
    checkExpression(item.expr, `${where}/series/${i}/expr`);
    return {
      expr: item.expr,
      label: item.label === undefined ? '' : quoteText(item.label, `${where}/series/${i}/label`),
    };
  });
  if (!series.length) throw new Error(`${where}: series 不能为空`);

  const samples = block.samples ?? 200;
  const lines = [
    `set terminal svg size 760,320 font 'sans,12' noenhanced`,
    `set output '__OUT__'`,
  ];
  if (axes === 'origin') {
    // Axes cross at (0,0) like a textbook figure. gnuplot still places tics
    // on the border when 0 is outside a range, so this degrades to a
    // border-less version of the old layout instead of failing.
    const xAxisAtZero =
      xmin < 0 && xmax > 0 &&
      !(block.ymin !== undefined && block.ymin >= 0) &&
      !(block.ymax !== undefined && block.ymax <= 0);
    lines.push(`set border 0 lc rgb '#CC000A'`);
    // axis tics carry their labels below the tick marks, which leaves too
    // large a gap on the middle axis; nudge them closer.
    lines.push(`set xtics ${xAxisAtZero ? 'axis offset 0,0.5' : 'nomirror'} scale 0.4 textcolor rgb '#CC000C'`);
    // The y axis would otherwise run through the centered "0" label at the
    // origin; the y tick's own "0" still marks the point.
    if (xAxisAtZero) lines.push(`set xtics add ("" 0)`);
    lines.push(`set ytics axis scale 0.4 textcolor rgb '#CC000C'`);
    lines.push(`set xzeroaxis lt 1 lw 1 lc rgb '#CC000A'`);
    lines.push(`set yzeroaxis lt 1 lw 1 lc rgb '#CC000A'`);
    // Arrowheads mark the positive direction and sit in front of the border
    // tick. The endpoint overshoots the plot by about one head length so the
    // whole head lands past the tick; y needs a larger graph fraction because
    // the canvas is shorter than it is wide.
    if (xAxisAtZero) {
      lines.push(`set arrow 1 from graph 0.95, first 0 to graph 1.02, first 0 front head filled size 0.12,15 lc rgb '#CC000A' lw 1`);
    }
    if (xmin < 0 && xmax > 0) {
      lines.push(`set arrow 2 from first 0, graph 0.95 to first 0, graph 1.05 front head filled size 0.12,15 lc rgb '#CC000A' lw 1`);
    }
  } else {
    lines.push(`set border 3 lc rgb '#CC000A'`);
    lines.push(`set xzeroaxis lc rgb '#CC000A'`);
    lines.push(`set yzeroaxis lc rgb '#CC000A'`);
    lines.push(`set xtics nomirror textcolor rgb '#CC000C'`);
    lines.push(`set ytics nomirror textcolor rgb '#CC000C'`);
  }
  lines.push(`set grid xtics ytics lc rgb '#CC000B'`);
  lines.push(`set xrange [${xmin}:${xmax}]`);

  if (block.ymin !== undefined || block.ymax !== undefined) {
    const lo = block.ymin ?? '*';
    const hi = block.ymax ?? '*';
    lines.push(`set yrange [${lo}:${hi}]`);
  }
  if (block.xlabel) lines.push(`set xlabel ${quoteText(block.xlabel, `${where}/xlabel`)} textcolor rgb '#CC000E'`);
  if (block.ylabel) lines.push(`set ylabel ${quoteText(block.ylabel, `${where}/ylabel`)} textcolor rgb '#CC000E'`);
  if (series.some((item) => item.label)) lines.push(`set key top right textcolor rgb '#CC000D'`);
  else lines.push('unset key');
  lines.push(`set samples ${samples}`);
  lines.push(
    'plot ' +
      series
        .map((item, i) => `${item.expr} lc rgb '#CC000${i + 1}' lw 2${item.label ? ` title ${item.label}` : ' notitle'}`)
        .join(', '),
  );

  const dir = await mkdtemp(path.join(os.tmpdir(), 'gen-html-plot-'));
  const scriptPath = path.join(dir, 'plot.gp');
  const outPath = path.join(dir, 'plot.svg');
  try {
    await writeFile(scriptPath, lines.join('\n').replace('__OUT__', escapeSvgPath(outPath)) + '\n');
    try {
      await run('gnuplot', ['-d', scriptPath], {cwd: dir, timeout: 15000, maxBuffer: 4 * 1024 * 1024});
    } catch (error) {
      if (error.killed) throw new Error(`${where}: gnuplot 超时（15 秒）`);
      const detail = String(error.stderr || error.message)
        .replaceAll(dir, '')
        .trim()
        .split('\n')
        .filter(Boolean)
        .slice(-4)
        .join('\n');
      throw new Error(`${where}: gnuplot 渲染失败:\n${detail}`);
    }

    const raw = await readFile(outPath, 'utf8').catch(() => {
      throw new Error(`${where}: gnuplot 没有产出 SVG`);
    });
    return {svg: postprocess(raw, block)};
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}

// gnuplot quotes output paths itself; the temp path is ASCII, so only a quote
// character could break the command.
function escapeSvgPath(file) {
  return file.replace(/'/g, "''");
}

function postprocess(raw, block) {
  const start = raw.indexOf('<svg');
  if (start < 0) throw new Error('plot: gnuplot 输出里没有 <svg>');
  let svg = raw.slice(start);

  const label = block.title || block.caption || '函数曲线图';
  svg = svg
    .replace(/<desc>[^<]*<\/desc>/, '')
    .replace(/<title>Gnuplot<\/title>/, `<title>${escapeXml(label)}</title>`)
    // The page supplies its own font stack; keeping gnuplot's "sans" would opt
    // Chinese labels out of the CJK fallbacks the theme defines.
    .replace(/font-family="[^"]*"/g, '')
    .replace(/rgb\(\s*204\s*,\s*0\s*,\s*(\d+)\s*\)/g, (match, n) => TOKENS[n] ?? match)
    .replace(/\b(fill|stroke)=["']black["']/g, '$1="var(--text)"')
    .replace(/\bcolor=["']black["']/g, 'color="var(--text)"')
    .replace(/\bcolor="white"/g, 'color="var(--surface)"')
    .replace(/\bcolor="gray"/g, 'color="var(--muted)"')
    .replace(/<svg /, `<svg class="plot-svg" role="img" aria-label="${escapeXml(label)}"`);

  // The token swap depends on gnuplot's current rgb() formatting; if a future
  // version prints colors differently, fail instead of shipping sentinel colors.
  if (/rgb\(\s*204\s*,\s*0\s*,\s*\d+\s*\)/.test(svg)) {
    throw new Error('plot: 未能替换 gnuplot 的占位颜色（可能是 gnuplot 版本差异），检查 tools/plot.mjs');
  }

  // Defence in depth: gnuplot output is generated from validated input, but a
  // stray external reference must fail the build rather than break the page's
  // offline promise. Internal fragment refs (#gpPt1) are gnuplot's own symbols.
  if (/https?:\/\//i.test(svg.replace(/xmlns(:\w+)?="[^"]*"/g, ''))) {
    throw new Error('plot: SVG 含外部 URL，已拒绝内联');
  }
  if (/<script|<foreignObject|javascript:/i.test(svg) || /<\w+[^>]*\son\w+\s*=/i.test(svg)) {
    throw new Error('plot: SVG 含脚本或事件属性，已拒绝内联');
  }
  if (/<\w+[^>]*\b(?:xlink:)?href\s*=\s*['"](?!#)/i.test(svg) || /<\w+[^>]*url\(\s*['"]?(?!#)/i.test(svg)) {
    throw new Error('plot: SVG 含外部引用，已拒绝内联');
  }
  if (Buffer.byteLength(svg) > 512 * 1024) {
    throw new Error(`plot: SVG 过大（${(Buffer.byteLength(svg) / 1024).toFixed(0)} KB），减少曲线或采样数`);
  }
  return svg;
}
