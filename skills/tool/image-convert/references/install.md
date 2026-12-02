# libvips 安装与检测

只在主技能「安装与检测」命令失败时读本文件。已装好不用看。

## 检测

```bash
vips --version
vipsheader --version
```

两条都打印 `vips-x.y.z` 才算装好。脚本还调用 `vipsheader` 判断动图与透明通道，只查 `vips` 不够。

## 安装

| 系统 | 安装命令 |
| ---- | ---- |
| macOS | `brew install vips` |
| Debian / Ubuntu | `sudo apt install libvips-tools` |
| Fedora | `sudo dnf install vips-tools` |
| Arch | `sudo pacman -S libvips` |
| Alpine | `sudo apk add vips-tools` |
| Windows | 下载 <https://www.libvips.org/install.html> 的 `vips-dev-w64-all-*.zip`，解压后把 `bin` 加入 `PATH`；或 `scoop install libvips` |

官方站点：<https://www.libvips.org/>。

## 判断

- **PATH**：装完新开终端；`command -v vips` 有路径才算生效。
- **Windows**：脚本是 Bash，需在 Git Bash 或 WSL 里运行；PowerShell 检测用 `Get-Command vips`。官方 `web` 包只带常用格式，需要 HEIC 输入或 AVIF 输出时用 `all` 包。
- **编码能力取决于构建**：目标格式报 `unknown suffix`、源文件报 `unable to load`，都是该构建缺对应编解码器，换发行版包或官方完整构建，不是脚本问题。
- **版本**：技能在 libvips 8.18（Homebrew）验证；AVIF / HEIC 是否可用看 libheif 是否编入。
