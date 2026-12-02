# pngquant / oxipng 安装与检测

只在主技能「安装与检测」命令失败时读本文件。已装好不用看。

## 检测

```bash
pngquant --version
oxipng --version
```

两条都打印版本号才算装好，缺哪个装哪个。

## 安装

| 系统 | pngquant | oxipng |
| ---- | ---- | ---- |
| macOS | `brew install pngquant` | `brew install oxipng` |
| Debian / Ubuntu | `sudo apt install pngquant` | 稳定版仓库没有此包；下载 <https://github.com/oxipng/oxipng/releases> 的 `*-linux-musl.tar.gz` 解压进 `PATH`，或 `cargo install oxipng` |
| Fedora | `sudo dnf install pngquant` | `sudo dnf install oxipng` |
| Arch | `sudo pacman -S pngquant` | `sudo pacman -S oxipng` |
| Alpine | `sudo apk add pngquant` | `sudo apk add oxipng` |
| Windows | `scoop install pngquant`，或 <https://pngquant.org/> 的二进制包 | `scoop install oxipng`，或 Releases 里的 `*-pc-windows-msvc.zip` |

官方站点：<https://pngquant.org/>、<https://github.com/oxipng/oxipng>。

## 判断

- **oxipng 不在 Debian / Ubuntu 稳定版仓库**：`apt install oxipng` 会失败，不要给这条命令；用官方静态二进制、`cargo install oxipng`，或 Fedora / Arch / Alpine 的包。
- **Windows shell**：脚本是 Bash，需在 Git Bash 或 WSL 里运行；二进制解压后要放进 `PATH`。
- **PATH**：装完新开终端；`command -v pngquant oxipng` 有路径才算生效。
- **版本**：技能在 pngquant 3.0.3、oxipng 10.2.1 验证；老版本报未知参数时先升级。
