---
name: image-edit
argument-hint: '<图片路径或任务> [输出路径]'
description: 用 Pillow 在本地给图片做「手上的活」：裁剪、缩放、旋转、调色、滤镜、抠图合成、蒙版、绘制图形、写字排版（含中文）、动图与元数据。当用户要改图、P图、做海报/封面/横幅/头像/图标/截图标注、给图片加文字或水印、去掉图上旧字换新文案、把图里文字翻译后重新出图、拼图、加圆角或边框、换背景、调亮度调色、拆帧或做 GIF 动图时使用。识图、OCR、翻译是 agent 自己的事；纯格式互转用 image-convert，压体积用 png-compress。
---

# Image Edit

Pillow 给 agent 一双手，不是眼睛，也不是大脑。

| 角色 | 谁 | 做什么 |
| ---- | ---- | ---- |
| 眼睛 | 你，用 Read 打开图片 | 看原图与成品：文字、布局、颜色、背景、缺陷 |
| 大脑 | 你 | 翻译、文案、版式、配色、取舍 |
| 手 | Pillow | 按你的脚本做确定性的像素操作 |

脚本跑完不等于任务完成。每次产出后都要亲眼看输出图，不合格就改脚本重跑。

## 环境

```bash
python3 -c "import PIL; from PIL import features; print(PIL.__version__, 'raqm', features.check('raqm'))"
```

能打印版本号就直接用。失败就改用 `uv run --with pillow python <脚本>`（临时带依赖，不用先安装），或 `pip install Pillow`。需要 numpy 做像素运算时加 `--with numpy`。字体与复杂文字的限制见 [references/text.md](references/text.md)。

## 先选路径

不是每个任务都要读全套参考。动手前先分诊：

- **轻量路径**：需求一句话说清、步骤单一、没有版式决策。例如批量给多张照片加同一处水印或角标、统一裁剪/缩放到固定尺寸、统一加边框或圆角、套同一组调色或滤镜参数、提取某一张的某一帧。只读本文件就够：`imghelper.py info` 摸底，写一个短脚本，Read 验收。不要打开 `references/` 下的文档。
- **完整路径**：需要重新排版文字、图上改字或翻译重排时读 [references/text.md](references/text.md)；涉及精细合成与蒙版、绘制与渐变、滤镜选型、颜色与像素运算、动图逐帧处理、元数据读写时，按下面能力地图只点开 `references/cookbook.md` 里对应的那一节。拿不准或轻量路径卡住时再查。

## 工作流

1. **看图**：用 Read 打开原图，写清要改什么、保留什么：哪些文字、大致坐标、颜色、对齐、背景。小字看不清就先用 Pillow 裁出放大 2 到 3 倍再看。
2. **摸底**：运行 `python3 scripts/imghelper.py info <图>`，拿格式、尺寸、模式、帧数、EXIF 方向、有无透明。模式决定能不能直接画（P 模式先转 RGB），方向决定坐标可不可信。
3. **写脚本**：一个任务一个独立的 `.py` 文件，路径、文案、坐标、颜色放顶部常量。版式由你看图决定后写进脚本；不要把几十行塞进 `python -c`。
4. **输出新文件**：默认不覆盖原图，写到 `<原名>-edit.<ext>` 或用户指定路径。只在用户明确要求时才覆盖。
5. **验收**：用 Read 打开输出图，逐项核对：文案无漏字、无豆腐块、无截断溢出重叠；位置对齐；颜色与边缘干净；该保留的没丢。不合格就改脚本重跑。
6. **报告**：成品路径、做了什么、还有哪些近似处理或未解决的点（例如补丁色差），照实说。

辅助脚本在 `scripts/imghelper.py`（相对本技能目录），只依赖 Pillow：

```bash
python3 scripts/imghelper.py info in.png out.gif        # 摸底：每张一行 JSON
python3 scripts/imghelper.py fonts --text "你的标题 Abc"  # 找能覆盖这些字的字体字面
```

`fonts` 每行输出 `path  index  family  style`（制表符分隔），直接喂给 `ImageFont.truetype(path, size, index=index)`。它用 Pillow 逐字面探测字形覆盖，缺字（emoji、生僻字）的字体不会列出。别拿 `fc-list` 的 index 给 Pillow 用：同一 `.ttc` 两者字面顺序不同。

## 能力地图

| 你要做的事 | 用这些 | 细节 |
| ---- | ---- | ---- |
| 裁剪、缩放、旋转、翻转、透视、补边、缩略图 | `Image.resize/crop/rotate/thumbnail/transform`，`ImageOps.fit/contain/pad/expand/exif_transpose` | [cookbook · 几何](references/cookbook.md#几何变换) |
| 拼图、贴图、叠加、圆角、圆形头像、渐变遮罩、水印 | `paste(mask=)`、`alpha_composite`、`composite`、`Image.blend`、`ImageChops`、`putalpha` | [cookbook · 合成与蒙版](references/cookbook.md#合成与蒙版) |
| 从零画海报、卡片、图标、色块、线条、圆、多边形、渐变 | `Image.new`、`ImageDraw`、`Image.linear_gradient/radial_gradient` | [cookbook · 绘制](references/cookbook.md#绘制) |
| 写字、标题排版、多行、描边、对齐、中英混排、图上换字、翻译重排 | `ImageFont.truetype`、`ImageDraw.text/multiline_text`、`textbbox/textlength` | [references/text.md](references/text.md) |
| 模糊、锐化、降噪、找边缘、提亮、对比度、饱和度、自动增强 | `ImageFilter`、`ImageEnhance`、`ImageOps`（autocontrast、equalize、colorize 等） | [cookbook · 滤镜与调色](references/cookbook.md#滤镜与调色) |
| 换模式、透明背景、调色板量化、ICC、像素统计、找差异 | `convert`、`quantize`、`ImageCms`、`ImageStat`、`ImageChops.difference`、`histogram` | [cookbook · 颜色、像素与差异](references/cookbook.md#颜色像素与差异) |
| 拆帧、逐帧加工、拼 GIF / WebP / APNG 动图 | `ImageSequence`、`seek`、`save_all`、`append_images`、`duration`、`loop` | [cookbook · 动图](references/cookbook.md#动图) |
| 读写 EXIF / GPS、PNG 文本块、DPI、ICC、XMP | `getexif`、`ExifTags`、`PngInfo`、`save(exif=, icc_profile=, dpi=)` | [cookbook · 元数据](references/cookbook.md#元数据) |
| 任意像素级运算：自定义渐变、噪点、逐像素调色、模板合成 | numpy `asarray` 读、`Image.fromarray` 写 | [cookbook · 颜色、像素与差异](references/cookbook.md#颜色像素与差异) |

## 边界

出手前先确认这是手的活。不是的一律交给别人：

- **识图、OCR、描述、翻译、审美好坏**：你来做。Pillow 不认字、不理解语义，没有 OCR。它不会告诉你图里写了什么，只会按你给的坐标画东西。
- **生成式修补不做**：去物体、扩图、脑补纹理。Pillow 只能覆盖、克隆邻近像素、插值。复杂纹理上只能近似；动手前告诉用户这是近似，验收后如实说明残留。
- **矢量不做**：不解析 SVG、不导出矢量，产物都是光栅。要 SVG 图表找 `gen-diagrams` 或其他工具。
- **视频不做**：只有 GIF / WebP / APNG 动图，没有 MP4 / MOV 编解码。
- **排版引擎有限**：没有自动换行、富文本、HTML/CSS、字体回退。复杂脚本（阿拉伯文、希伯来文、天城文等）依赖 libraqm；`features.check("raqm")` 为 False 时不要承诺可靠渲染，连写与 RTL 会错。中文、英文、数字用基本布局没问题。
- **批量转格式、压体积**：交给 `image-convert`（libvips）或 `png-compress`。单张顺带另存不在此限。

## 容易翻车的地方

- **先 `exif_transpose`**：手机照片常带 EXIF Orientation 6 或 8。不先 `ImageOps.exif_transpose(im)`，你量到的坐标和导出方向对不上。
- **RGBA 存 JPEG 会崩**：`OSError: cannot write mode RGBA as JPEG`。先铺底或 `convert("RGB")`。
- **P 模式不能直接画字或套滤镜**：先 `convert("RGB")` 或 `convert("RGBA")`。
- **多帧图默认只动第一帧**：逐帧 `seek` 或 `ImageSequence`，再 `save_all`。
- **半透明要合成**：在 RGBA 图上直接画半透明色是替换像素的 alpha，不会叠在已有像素上。用独立 RGBA overlay 再 `alpha_composite`；RGB 图上可用 `ImageDraw.Draw(im, "RGBA")` 直接混半透明色。
- **文字不是写了就完**：默认字体是极小位图字体，没有中文。用 `imghelper.py fonts --text` 找字体；自己断行、量宽、缩字号；成品逐字核对。
- **`Image.open` 是懒加载**：`copy()` 或 `load()` 之后再关文件；逐帧取图必须 `copy()`，否则全指向最后一帧。
- **默认不保留元数据**：`save` 不带原 EXIF/ICC 就丢了。用户在意时显式传，见 cookbook 元数据一节。
