# gnuplot 安装与检测

只在主 SKILL.md 的 `gnuplot --version` 失败时读本文件。页面没有 `plot` 块就不需要 gnuplot。

## 检测

```bash
gnuplot --version
# gnuplot 6.0 patchlevel 6
```

## 安装

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install gnuplot` |
| Debian / Ubuntu | `sudo apt install gnuplot` |
| Fedora | `sudo dnf install gnuplot` |
| Windows | 从 <https://gnuplot.sourceforge.io> 下载安装包，装完把 `bin` 目录加入 `PATH`，新开终端 |

官方站点：<https://gnuplot.sourceforge.io>（下载页、文档与 `svg` 终端说明）。

## 判断

- **版本**：技能在 gnuplot 6.0.6（Homebrew，含 `svg` 终端）验证。更老的版本如果 `terminal svg` 不支持 `textcolor` 或输出格式不同，渲染会报错，升级 gnuplot 即可。
- **PATH**：`gnuplot --version` 必须能直接跑；Windows 装完新开终端，否则旧环境变量里没有它。
- **报错对照**：
  - `未找到 gnuplot`：没装，或装了但不在 `PATH`。
  - `未能替换 gnuplot 的占位颜色`：gnuplot 版本差异，升级。
  - `gnuplot 渲染失败`：看冒号后的原始报错，通常是表达式或终端能力问题。
