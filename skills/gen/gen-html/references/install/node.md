# Node.js 与 npm 依赖

只在主 SKILL.md 的 `node --version` 或 `npm ls` 失败时读本文件。已装好不用看。

## 检测

```bash
node --version                                  # 需要 v24 或更高
cd <本技能目录>/tools && npm ls --depth=0
```

`npm ls` 正常时列出 eta、ajv、ajv-formats、highlight.js、mathjax、`@mathjax/mathjax-mhchem-font-extension`、pele；出现 `UNMET DEPENDENCY` 或 `missing` 就是没装全。

## 安装

1. 安装 Node.js 24+：从 <https://nodejs.org/en/download> 按系统下载安装包。macOS 也可 `brew install node`；Windows 用官方 `.msi`；Debian / Ubuntu 用 NodeSource 仓库或官方二进制包。版本钉在 `tools/.node-version`（24）。
2. 安装 npm 依赖：

```bash
cd <本技能目录>/tools && npm install
```

依赖装在 `tools/node_modules`，不进全局，不需要管理员权限。macOS / Linux / Windows 命令相同，PowerShell、cmd、Git Bash 都能跑。

## 判断

- `node --version` 低于 24：先升级 Node。`npm install` 可能成功，但渲染会报引擎或语法错误。
- `npm install` 失败先看网络与 registry；国内网络可临时加 `--registry=https://registry.npmmirror.com`，装完恢复默认。
- 只缺个别包也重跑 `npm install`，幂等；不要删 `package-lock.json`。
- `formula`、`diagram`、`chart` 只依赖这里的 npm 包，不需要额外系统工具。
