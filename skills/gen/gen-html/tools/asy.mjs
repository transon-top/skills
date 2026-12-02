// Build-time Asymptote -> inline SVG for physics figures (force diagrams,
// ray optics, field lines). Like plot and diagrams, the page ships the
// drawing only: no Asymptote, TeX, scripts or fonts.
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, realpath, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {
  checkSource as checkFigureSource,
  detectSandbox,
  figureEnv,
  postprocessSvg,
  sandboxProfile,
  summarizeOutput,
} from './svg-figure.mjs';

const run = promisify(execFile);

const INSTALL_HINT =
  '安装 Asymptote 与 TeX 排版链：macOS 用 `brew install asymptote texlive dvisvgm`；' +
  'Debian/Ubuntu 用 `sudo apt install asymptote texlive-latex-base dvisvgm`；' +
  'Fedora 用 `sudo dnf install asymptote texlive-latex dvisvgm`；' +
  'Windows 从 https://asymptote.sourceforge.io/ 装 Asymptote，TeX Live 从 https://tug.org/texlive/acquire-netinstall.html 装。' +
  'asy 的标签由 LaTeX 排版，缺 asy、latex 或 dvisvgm 都画不出带文字的图。' +
  '官方站点：Asymptote https://asymptote.sourceforge.io/、TeX Live https://tug.org/texlive/、dvisvgm https://dvisvgm.de/。';

// Asymptote is a full language, so unlike gnuplot expressions there is no
// safe whitelist. The real boundary is asy's own -safe mode plus a temp cwd
// with -noglobalread; this list only rejects the obvious file/system calls
// before they reach the interpreter.
const FORBIDDEN = /\b(system|getenv|setenv|input|output|write|file|delete|rename|mktemp|stdin|stdout|_eval)\b/;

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
  sandbox = await detectSandbox();
  available = true;
}

function checkSource(source, where) {
  checkFigureSource(source, where, FORBIDDEN);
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
        env: figureEnv(dir),
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      if (error.killed) throw new Error(`${where}: asy 超时（30 秒）`);
      const detail = summarizeOutput(`${error.stderr ?? ''}\n${error.stdout ?? ''}`, dir);
      if (/Cannot execute latex|dvisvgm.*not found|texpath/i.test(detail)) {
        throw new Error(`${where}: TeX 排版链不完整。${INSTALL_HINT}\n${detail}`);
      }
      throw new Error(`${where}: asy 渲染失败:\n${detail}`);
    }

    const raw = await readFile(outPath, 'utf8').catch(() => {
      throw new Error(`${where}: asy 没有产出 SVG`);
    });
    return {svg: postprocessSvg(raw, {kind: where, block, index})};
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
}
