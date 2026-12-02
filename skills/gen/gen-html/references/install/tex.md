# TeX 排版链安装与检测（tikz）

只在主 SKILL.md 的 `latex` / `dvisvgm` / `circuitikz` 检测失败时读本文件。页面没有 `tikz` 块就不需要这条链。

## 检测

```bash
latex --version              # TeX Live
dvisvgm --version            # 3.2.1 以上
kpsewhich circuitikz.sty     # 应输出路径
```

三个都要有。`tikz` 块直接用 LaTeX 排版正文，再由 dvisvgm 把 DVI 转成 SVG。

## 安装

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install texlive dvisvgm` |
| Debian / Ubuntu | `sudo apt install texlive-latex-base texlive-pictures dvisvgm` |
| Fedora | `sudo dnf install texlive-scheme-full dvisvgm` |
| Windows | 从 <https://tug.org/texlive/acquire-netinstall.html> 下载 `install-tl-windows.exe` 安装 TeX Live；dvisvgm 随发行版附带 |
| 已有 TeX Live | `tlmgr install pgf circuitikz` |

TeX Live 完整发行版自带 pgf、circuitikz 与 dvisvgm；Debian 的精简安装要补 `texlive-pictures`。

官方站点：TeX Live <https://tug.org/texlive/>；dvisvgm <https://dvisvgm.de/>；CircuiTikZ <https://circuitikz.github.io/>。

## 判断

- **`kpsewhich` 没有输出**：TeX 在，但宏包缺；用 `tlmgr install pgf circuitikz` 补，Debian 装 `texlive-pictures`。
- **Windows**：TeX Live 安装体积大，装完新开终端再查 `latex --version`。
- **报错对照**：
  - `未找到 latex` / `未找到 dvisvgm`：二进制不在 `PATH`。
  - `未找到 TeX 宏包 circuitikz`：只缺宏包，按上面补。
  - `dvisvgm 超时`：图过大或 TeX 卡住，先简化 `source` 重试。
