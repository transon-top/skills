---
name: image-convert
argument-hint: '<文件或目录>... --to png|jpg|webp|avif|tif|bmp [--quality N] [--out DIR] [--dry-run] [--force]'
description: 用 libvips 在本地批量转换图片格式（JPG/JPEG/PNG/WebP/AVIF/TIFF/BMP 互转，可读取 HEIC/HEIF 输入），速度快、内存占用低、不用上传。当用户要转换图片格式、把设计给的 jpg/jpeg 转成 png、批量导出 webp 或 avif、统一素材后缀，或要把一批图片在格式之间互转时使用。
---

# Image Convert

libvips 做批量格式转换：读一次源图，写一次目标格式。比 ImageMagick 快、内存低，整目录跑不吃力。

## 安装与检测

```bash
vips --version
vipsheader --version
```

两条都打印版本号即可直接转换，不用读安装文档。任一失败再读 `references/install.md`，按系统安装；脚本还会调用 `vipsheader` 判断动图与透明通道。

## 使用

脚本在 `scripts/convert-image.sh`。

1. **先预览**：目录大，或用户没有明确同意写文件时，先跑 `-n` 给计划。
2. **正式转**：去掉 `-n` 重跑。
3. **报告**：转换数、跳过数、失败数，以及每张前后的体积。

```bash
scripts/convert-image.sh --to png assets/            # 目录内全部图片 -> PNG
scripts/convert-image.sh --to webp -q 80 hero.jpg    # 单文件
scripts/convert-image.sh --to avif -o dist/ assets/  # 输出到指定目录
```

## 选项

| 选项 | 默认 | 说明 |
| ---- | ---- | ---- |
| `-t, --to FORMAT` | 必填 | png / jpg / webp / avif / tif / bmp |
| `-q, --quality N` | jpg 85、webp 80、avif 60 | 编码质量；png / tif / bmp 忽略 |
| `-o, --out DIR` | 源文件同目录 | 输出目录，只取文件名，不保留子目录结构 |
| `-n, --dry-run` | 关 | 只打印计划，不改文件 |
| `-f, --force` | 关 | 覆盖已存在的同名输出 |

## 先判断要格式还是要体积

用户没明说要哪种格式时，先问清目的再动手：

- **需要 PNG**（构建链要求、要透明通道）：转过去，体积变大是正常的。
- **只是要变小**：转 PNG 是最差的选择。照片类素材转 PNG 会先涨 50-80%，比直接重压 JPEG 或转 WebP 大几倍。这时应转 WebP（`--to webp`）或留在原格式重压，并告诉用户原因。

## 边界

- **动图跳过**：GIF / 动画 WebP 是多帧，转换只保留第一帧。脚本检测到多页直接跳过，不静默丢帧。
- **透明转 JPEG 铺白底**：JPEG 没有 alpha 通道。脚本检测到 alpha（2 通道灰度+透明，或 4 通道 RGBA）时先 `flatten` 到白色背景；普通 RGB 图直接编码，不会被误判。
- **元数据默认剥离**：`strip` 去掉 EXIF 与 ICC。libvips 读入时已按 EXIF 方向自动旋转，方向不会错；宽色域素材（Display P3）剥掉 ICC 后颜色会向 sRGB 偏移，介意就手动跑 `vips copy` 并去掉 `strip`。
- **不覆盖同名文件**：输出已存在时跳过，需要时加 `-f`。这样 `logo.jpg` 与 `logo.png` 并存时不会误伤已有的 PNG。
- **同编码只改扩展名**：`jpeg` 转 `jpg`、`tiff` 转 `tif` 时直接复制，不重新编码，字节与画质都不变。
- **AVIF 输出与 HEIC 输入取决于 libvips 构建**：brew 版带 libheif，Windows 用 `all` 包；报 `unknown suffix` 或 `unable to load` 说明该构建没启用对应编解码器。

## 验证

转完抽查：目标文件能打开、尺寸与原图一致、透明区域与颜色没有明显变化。批量时看汇总的失败数，失败项会带 vips 原始报错。
