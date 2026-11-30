// Build-time Asymptote -> inline SVG for physics figures (force diagrams,
// ray optics, field lines). Like plot and diagrams, the page ships the
// drawing only: no Asymptote, TeX, scripts or fonts.
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

const run = promisify(execFile);

const INSTALL_HINT =
  '安装 Asymptote 与 TeX 排版链：macOS 用 `brew install asymptote texlive dvisvgm`；' +
  'Debian/Ubuntu 用 `sudo apt install asymptote texlive-latex-base dvisvgm`；' +
  'Fedora 用 `sudo dnf install asymptote texlive-latex dvisvgm`。' +
  'asy 的标签由 LaTeX 排版，缺 asy、latex 或 dvisvgm 都画不出带文字的图。';

const MAX_SOURCE = 6000;

// Asymptote is a full language, so unlike gnuplot expressions there is no
// safe whitelist. The real boundary is asy's own -safe mode plus a temp cwd
// with -noglobalread; this list only rejects the obvious file/system calls
// before they reach the interpreter.
const FORBIDDEN = /\b(system|getenv|setenv|input|output|write|file|delete|rename|mktemp|stdin|stdout|_eval)\b/;

// TeX emits a small, known element set. Anything else (script, style, image,
// a, foreignObject, animation) is a build failure rather than a warning.
const TAGS = new Set([
  'svg', 'g', 'defs', 'use', 'symbol', 'path', 'rect', 'circle', 'ellipse',
  'line', 'polyline', 'polygon', 'text', 'tspan', 'title', 'desc', 'clippath',
  'mask', 'marker', 'pattern', 'lineargradient', 'radialgradient', 'stop',
  'filter', 'feimage', 'fecomposite', 'fegaussianblur', 'feoffset', 'feblend',
  'fecolormatrix', 'feflood', 'femerge', 'femergenode', 'fetile',
]);

const XML_ESCAPE = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const escapeXml = (text) => String(text ?? '').replace(/[&<>"']/g, (c) => XML_ESCAPE[c]);

let available = false;
let sandbox = false;

export async function ensureAsymptote() {
  if (available) return;
  for (const command of ['asy', 'latex', 'dvisvgm']) {
    try {
      await run(command, ['--version'], {timeout: 10000});
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`未找到 ${command}，asy 组件需要它在构建期把矢量图转成 SVG。${INSTALL_HINT}`);
      }
      throw new Error(`无法运行 ${command}：${(error.stderr || error.message).trim()}`);
    }
  }
  // macOS sandbox-exec confines the TeX read hole: TeX Live 2026 made
  // openin_any a no-op, so labels could otherwise pull local files into the
  // figure. Other platforms fall back to the interpreter flags and env.
  try {
    await run('sandbox-exec', ['-p', '(version 1)(allow default)', '/usr/bin/true'], {timeout: 5000});
    sandbox = true;
  } catch {
    sandbox = false;
  }
  if (!sandbox) {
    console.warn('警告: 未找到 sandbox-exec，asy 的 TeX 步骤没有文件系统隔离；只对可信来源启用 asy。');
  }
  available = true;
}

function checkSource(source, where) {
  if (!source.trim()) throw new Error(`${where}: source 不能为空`);
  if (source.length > MAX_SOURCE) {
    throw new Error(`${where}: source 超过 ${MAX_SOURCE} 字符，把图拆成两块或抽公共函数`);
  }
  const hit = source.match(FORBIDDEN);
  if (hit) {
    throw new Error(`${where}: 不允许使用「${hit[1]}」；源码只能画图，不能读写文件或取环境变量`);
  }
}

export async function renderAsy(block, index) {
  const where = 'asy';
  const source = String(block.source ?? '');
  checkSource(source, where);

  const dir = await mkdtemp(path.join(os.tmpdir(), 'gen-html-asy-'));
  const realDir = await realpath(dir).catch(() => dir);
  const sourcePath = path.join(dir, 'figure.asy');
  const outPath = path.join(dir, 'out.svg');
  try {
    await writeFile(sourcePath, source.endsWith('\n') ? source : `${source}\n`);
    // -safe is the default in current asy, but pass it explicitly: it blocks
    // system(). -noglobalread keeps input() inside the empty temp dir.
    const args = ['-safe', '-noglobalread', '-f', 'svg', '-tex', 'latex', '-o', 'out', 'figure.asy'];
    const command = sandbox ? 'sandbox-exec' : 'asy';
    if (sandbox) args.unshift('-p', sandboxProfile(dir, realDir), 'asy');
    try {
      await run(command, args, {
        cwd: dir,
        timeout: 30000,
        killSignal: 'SIGKILL',
        maxBuffer: 4 * 1024 * 1024,
        env: buildEnv(dir),
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      if (error.killed) throw new Error(`${where}: asy 超时（30 秒）`);
      const lines = `${error.stderr ?? ''}\n${error.stdout ?? ''}`
        .replaceAll(dir, '')
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line) => line.trim());
      // TeX errors start with "!" but sit above pages of package noise, so
      // keep the first one plus the final runtime line.
      const bang = lines.findIndex((line) => line.startsWith('!'));
      const detail = (bang >= 0 ? [...lines.slice(bang, bang + 4), ...lines.slice(-3)] : lines.slice(-6)).join('\n');
      if (/Cannot execute latex|dvisvgm.*not found|texpath/i.test(detail)) {
        throw new Error(`${where}: TeX 排版链不完整。${INSTALL_HINT}\n${detail}`);
      }
      throw new Error(`${where}: asy 渲染失败:\n${detail}`);
    }

    const raw = await readFile(outPath, 'utf8').catch(() => {
      throw new Error(`${where}: asy 没有产出 SVG`);
    });
    return {svg: postprocess(raw, block, index)};
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}

// sandbox-exec applies to asy and every TeX/dvisvgm child. Reads stay inside
// the temp dir plus the documented toolchain locations; writes stay in the
// temp dir; network is off. macOS only, so Linux falls back to the other
// layers (documented in references/asymptote.md).
function sandboxProfile(dir, realDir) {
  return `(version 1)
(allow default)
(deny network*)
(deny file-read* (subpath "/Users") (subpath "/etc") (subpath "/private") (subpath "/Volumes"))
(allow file-read* (subpath "${realDir}") (subpath "${dir}") (subpath "/opt/homebrew") (subpath "/usr/local") (subpath "/usr") (subpath "/System") (subpath "/Library"))
(deny file-write*)
(allow file-write* (subpath "${realDir}") (subpath "${dir}") (literal "/dev/null"))
`;
}

// A minimal environment: HOME inside the temp dir keeps asy from loading
// ~/.asy/config.asy, and the TeX variables deny reads/writes outside that
// dir plus shell escape. Proxy vars point at a closed port so a model-authored
// URL in input() cannot fetch remote content into the page.
function buildEnv(dir) {
  return {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: dir,
    TMPDIR: dir,
    LANG: 'C',
    LC_ALL: 'C',
    openin_any: 'p',
    openout_any: 'p',
    shell_escape: 'f',
    http_proxy: 'http://127.0.0.1:9',
    https_proxy: 'http://127.0.0.1:9',
    HTTP_PROXY: 'http://127.0.0.1:9',
    HTTPS_PROXY: 'http://127.0.0.1:9',
    ALL_PROXY: 'http://127.0.0.1:9',
  };
}

function postprocess(raw, block, index) {
  const start = raw.indexOf('<svg');
  if (start < 0) throw new Error('asy: 输出里没有 <svg>');
  const end = raw.lastIndexOf('</svg>');
  if (end < 0) throw new Error('asy: SVG 没有结束标签');
  let svg = raw.slice(start, end + 6);

  // A raw dvisvgm special in a label could smuggle a closing tag and append
  // HTML after the figure; exactly one closing svg is the whole document.
  if ((svg.match(/<\/svg>/gi) ?? []).length !== 1) {
    throw new Error('asy: SVG 结构异常（出现多个 </svg>），已拒绝内联');
  }

  svg = svg.replace(/<!--[\s\S]*?-->/g, '');
  if (/<!/.test(svg)) throw new Error('asy: SVG 含声明或 CDATA，已拒绝内联');
  for (const match of svg.matchAll(/<\s*\/?\s*([A-Za-z][\w:-]*)/g)) {
    const tag = match[1].toLowerCase();
    if (!TAGS.has(tag)) throw new Error(`asy: SVG 含不允许的标签 <${match[1]}>，已拒绝内联`);
  }
  if (/<[^>]*\son\w+\s*=/i.test(svg)) {
    throw new Error('asy: SVG 含事件属性，已拒绝内联');
  }

  // Namespace every id: two figures on one page would otherwise collide on
  // Asymptote's own Clip1/grad1 names.
  const prefix = `asy${index + 1}-`;
  const ids = new Map();
  for (const match of svg.matchAll(/\sid\s*=\s*(['"])([^'"]+)\1/g)) {
    if (!ids.has(match[2])) ids.set(match[2], prefix + match[2]);
  }
  const lookup = (id) => ids.get(id) ?? prefix + id;
  svg = svg
    .replace(/(\sid\s*=\s*['"])([^'"]+)(['"])/g, (match, open, id, close) => open + lookup(id) + close)
    .replace(/((?:xlink:)?href\s*=\s*['"]#)([^'"]+)/g, (match, open, id) => open + lookup(id))
    .replace(/(url\(\s*['"]?#)([^'")]+)/g, (match, open, id) => open + lookup(id));

  // Default Asymptote ink is black; map it to the page's text token so the
  // figure follows light, dark and print. White fills become the surface.
  svg = svg
    .replace(/(fill|stroke|stop-color|flood-color)=(['"])#0{6}\2/gi, '$1=$2var(--text)$2')
    .replace(/(fill|stroke|stop-color|flood-color)=(['"])#f{6}\2/gi, '$1=$2var(--surface)$2')
    .replace(/(fill|stroke)=(['"])black\2/gi, '$1=$2var(--text)$2')
    .replace(/(fill|stroke)=(['"])white\2/gi, '$1=$2var(--surface)$2');

  const label = block.title || block.caption || '物理示意图';
  // dvisvgm puts glyphs in <use> with no fill, so the SVG default (black)
  // would ignore the theme in dark mode. Paint the root with the text token
  // and let glyphs inherit it; explicit fills still win.
  svg = svg.replace(/<svg\b/, `<svg class="asy-svg" role="img" aria-label="${escapeXml(label)}" fill="var(--text)"`);

  // Defence in depth after the tag allowlist: no external references or
  // scripts, and href/url() must stay internal.
  const local = svg.replace(/xmlns(:[\w-]+)?\s*=\s*['"][^'"]*['"]/g, '');
  if (/https?:\/\/|javascript:|data:/i.test(local)) {
    throw new Error('asy: SVG 含外部 URL，已拒绝内联');
  }
  if (/<\w+[^>]*\b(?:xlink:)?href\s*=\s*['"](?!#)/i.test(svg) || /<\w+[^>]*url\(\s*['"]?(?!#)/i.test(svg)) {
    throw new Error('asy: SVG 含外部引用，已拒绝内联');
  }
  if (Buffer.byteLength(svg) > 512 * 1024) {
    throw new Error(`asy: SVG 过大（${(Buffer.byteLength(svg) / 1024).toFixed(0)} KB），减少线条或拆图`);
  }
  return svg;
}
