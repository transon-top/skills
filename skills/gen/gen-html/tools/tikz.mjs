// Build-time TikZ / CircuiTikZ -> inline SVG for textbook figures: free-body
// diagrams, pulleys, springs, and circuits. The model writes only the
// tikzpicture body; the preamble is fixed here so packages, libraries and
// security boundaries stay under the skill's control.
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {
  checkSource,
  detectSandbox,
  figureEnv,
  postprocessSvg,
  sandboxProfile,
  summarizeOutput,
} from './svg-figure.mjs';

const run = promisify(execFile);

const INSTALL_HINT =
  '安装 TeX 排版链：macOS 用 `brew install texlive dvisvgm`；' +
  'Debian/Ubuntu 用 `sudo apt install texlive-latex-base texlive-pictures dvisvgm`；' +
  'Fedora 用 `sudo dnf install texlive-scheme-full dvisvgm`；' +
  'Windows 从 https://tug.org/texlive/acquire-netinstall.html 装 TeX Live（含 dvisvgm）。' +
  '已有 TeX Live 时用 `tlmgr install pgf circuitikz`。' +
  '官方站点：TeX Live https://tug.org/texlive/、dvisvgm https://dvisvgm.de/、CircuiTikZ https://circuitikz.github.io/。';

// Only the obvious I/O and preamble escapes are rejected before TeX runs.
// TeX is Turing-complete, so the real boundary stays sandbox-exec plus the
// restricted environment; this list is defence in depth.
const FORBIDDEN =
  /\\(input|include|openin|openout|read|write|immediate|special|usepackage|documentclass|usetikzlibrary|catcode|csname|directlua|latelua|tikzexternalize|pgfimages|includegraphics|bibliography|verbatiminput|lstinputlisting)(?![A-Za-z])/;

// Fixed preamble: the model cannot load packages or libraries. Everything a
// textbook figure needs is preloaded, including CircuiTikZ for circuits.
const PREAMBLE = String.raw`\documentclass[tikz,border=2pt]{standalone}
\usepackage{amsmath}
\usepackage{circuitikz}
\usetikzlibrary{calc,arrows.meta,positioning,angles,quotes,decorations.pathmorphing,decorations.markings,patterns}
\tikzset{>=Latex}
\begin{document}
\begin{tikzpicture}
\input{body.tex}
\end{tikzpicture}
\end{document}
`;

let available = false;

export async function ensureTikz() {
  if (available) return;
  for (const command of ['latex', 'dvisvgm']) {
    try {
      await run(command, ['--version'], {timeout: 10000});
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`未找到 ${command}，tikz 组件需要它在构建期把矢量图转成 SVG。${INSTALL_HINT}`);
      }
      throw new Error(`无法运行 ${command}：${(error.stderr || error.message).trim()}`);
    }
  }
  let circuitikz;
  try {
    circuitikz = await run('kpsewhich', ['circuitikz.sty'], {timeout: 10000});
  } catch (error) {
    throw new Error(`未找到 TeX 宏包 circuitikz。${INSTALL_HINT}\n${(error.stderr || error.message).trim()}`);
  }
  if (!circuitikz.stdout.trim()) {
    throw new Error(`未找到 TeX 宏包 circuitikz。${INSTALL_HINT}`);
  }
  available = true;
}

export async function renderTikz(block, index) {
  const where = 'tikz';
  const source = String(block.source ?? '');
  checkSource(source, where, FORBIDDEN);

  const dir = await mkdtemp(path.join(os.tmpdir(), 'gen-html-tikz-'));
  const realDir = await realpath(dir).catch(() => dir);
  const mainPath = path.join(dir, 'main.tex');
  const bodyPath = path.join(dir, 'body.tex');
  const outPath = path.join(dir, 'out.svg');
  try {
    await writeFile(mainPath, PREAMBLE);
    await writeFile(bodyPath, source.endsWith('\n') ? source : `${source}\n`);

    const sandbox = await detectSandbox();
    const opts = {
      cwd: dir,
      timeout: 30000,
      killSignal: 'SIGKILL',
      maxBuffer: 4 * 1024 * 1024,
      env: figureEnv(dir),
      stdio: ['ignore', 'pipe', 'pipe'],
    };
    const exec = (command, args) =>
      sandbox
        ? run('sandbox-exec', ['-p', sandboxProfile(dir, realDir), command, ...args], opts)
        : run(command, args, opts);

    try {
      await exec('latex', [
        '-interaction=nonstopmode',
        '-halt-on-error',
        '-file-line-error',
        'main.tex',
      ]);
    } catch (error) {
      if (error.killed) throw new Error(`${where}: LaTeX 超时（30 秒）`);
      const text = `${error.stderr ?? ''}\n${error.stdout ?? ''}`;
      const detail = summarizeOutput(text, dir);
      if (/File `[^']*\.sty' not found/i.test(text)) {
        throw new Error(`${where}: TeX 宏包不完整。${INSTALL_HINT}\n${detail}`);
      }
      const line = text.match(/body\.tex:(\d+):/);
      const at = line ? `（source 第 ${line[1]} 行）` : '';
      throw new Error(`${where}: LaTeX 渲染失败${at}:\n${detail}`);
    }

    try {
      await exec('dvisvgm', ['--no-fonts', '--exact-bbox', 'main.dvi', '-o', 'out.svg']);
    } catch (error) {
      if (error.killed) throw new Error(`${where}: dvisvgm 超时（30 秒）`);
      throw new Error(`${where}: SVG 转换失败:\n${summarizeOutput(`${error.stderr ?? ''}\n${error.stdout ?? ''}`, dir)}`);
    }

    const raw = await readFile(outPath, 'utf8').catch(() => {
      throw new Error(`${where}: 没有产出 SVG`);
    });
    return {svg: postprocessSvg(raw, {kind: where, block, index})};
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}
