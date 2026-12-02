# Asymptote 安装与检测

只在主 SKILL.md 的 `asy` / `latex` / `dvisvgm` 检测失败时读本文件。页面没有 `asy` 块就不需要 Asymptote。

## 检测

```bash
asy --version         # Asymptote 3.16
latex --version       # TeX Live / MacTeX
dvisvgm --version     # 3.2.1 以上
```

三个都要有。Asymptote 的标签由 LaTeX 排版，SVG 由 dvisvgm 从 DVI 转出；缺 latex 时 asy 会报 `Cannot execute latex`，缺 dvisvgm 时转换阶段失败。

## 安装

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install asymptote texlive dvisvgm` |
| Debian / Ubuntu | `sudo apt install asymptote texlive-latex-base dvisvgm` |
| Fedora | `sudo dnf install asymptote texlive-latex dvisvgm` |
| Windows | 从 <https://asymptote.sourceforge.io/> 下载 Windows 安装包；TeX Live 与 dvisvgm 另按 <https://tug.org/texlive/acquire-netinstall.html> 安装 |

官方站点：Asymptote <https://asymptote.sourceforge.io/>；TeX Live <https://tug.org/texlive/>；dvisvgm <https://dvisvgm.de/>。

TeX Live 是完整发行版，体积以 GB 计；只在要生成物理矢量图时装。本技能在 Asymptote 3.16 + TeX Live 2026 + dvisvgm 3.6 上验证。

## 判断

- **依赖是三个一起**：只装 asy 不够，带文字标签的图还需要 latex 与 dvisvgm。
- **和 tikz 共用 TeX 链**：页面同时有 `tikz` 与 `asy` 时，TeX 部分装一次即可，见 `references/install/tex.md`。
- **报错对照**：
  - `未找到 asy`：Asymptote 没装或不在 `PATH`。
  - `Cannot execute latex`：有 asy 没 TeX，装 TeX Live 并确认 `latex` 在 `PATH`。
  - `asy 没有产出 SVG`：dvisvgm 或 TeX 转换失败，看原始报错。
- **版本**：更老的 Asymptote 或 dvisvgm 若输出格式不同，渲染会报错；升级即可。
