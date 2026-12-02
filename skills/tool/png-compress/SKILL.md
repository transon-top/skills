---
name: png-compress
argument-hint: '<文件或目录>... [--quality 65-80] [--speed 4] [--dry-run] [--backup]'
description: 本地批量压缩 PNG，pngquant 有损量化加 oxipng 无损收尾，不用上传、无额度限制，体积通常降 60-85%，效果对标 TinyPNG。当用户要压缩或减小图片体积、说图片太大太重、提到 tinypng、优化 assets/img/static/public 下的图片、构建前压素材，或要把一批 PNG 压小再上线时使用。
---

# PNG Compress

`pngquant` 把 24/32 位 PNG 量化成 8 位调色板格式，`oxipng` 再无损压结构。全程在本机，无上传、无额度，可以进构建与 CI。

## 安装与检测

```bash
pngquant --version
oxipng --version
```

两条都打印版本号即可直接压缩，不用读安装文档。缺哪个再读 `references/install.md`。

## 使用

脚本在 `scripts/compress-png.sh`。

1. **先预览**：目录较大，或用户没有明确同意改文件时，先跑 `-n` 看收益，把数字给用户。
2. **正式压**：去掉 `-n` 重跑。默认原地替换；目录不在 git 里时建议加 `-b`。
3. **报告**：给处理数、跳过数与节省比例，不要只说"完成了"。

```bash
scripts/compress-png.sh -n assets/            # 预览，不改文件
scripts/compress-png.sh -b assets/            # 原地替换并备份
scripts/compress-png.sh hero.png banner.png   # 单文件或列表
```

## 选项

| 选项 | 默认 | 说明 |
| ---- | ---- | ---- |
| `-q, --quality MIN-MAX` | 65-80 | 低于下限不保存，接近 TinyPNG 的视觉无损定位 |
| `-s, --speed N` | 4 | 1 到 11，越大越快、质量越不稳 |
| `-n, --dry-run` | 关 | 只报告收益，不改文件 |
| `-b, --backup` | 关 | 替换前备份为 `<原名>.bak`，已存在则不覆盖 |

## 质量档位

- 网页素材、背景大图：`65-80`，默认值。
- 截图、图标、含文字的图：`80-90`，避免文字边缘发虚。
- 追求极限、能接受轻微失真：`50-65`。

## 安全与边界

- **有损不可逆**。替换前确认目标在版本控制里，或加 `-b`。用户没提备份时，先在回复里说明这一点。已有 `.bak` 不会被重复运行冲掉，第一次的原图留在那里。
- **元数据被剥离**：pngquant 的 `--strip` 去掉 EXIF 与 ICC，oxipng 再按 `--strip safe` 收尾。宽色域素材（Display P3）失去 ICC 后会向 sRGB 偏移。
- **APNG 自动跳过**。pngquant 处理动图不报错，会静默只留第一帧；脚本检测 `acTL` 块后跳过。动图要压只能单独跑 oxipng，它会保帧。
- **压缩不划算自动跳过**：pngquant 退出码 98 表示压缩后反而更大，99 表示质量低于 `-q` 下限；两种情况原文件都不动。这是跳过，不是失败；想强压就调低 `-q` 下限。
- **只处理 PNG**。JPEG、WebP 需要 mozjpeg、cwebp，不要用这条流程。

## 验证

处理完抽查：文件能打开、体积下降。oxipng 这步无损；pngquant 的损失来自调色板量化，重点看渐变与细节区域有没有色带。
