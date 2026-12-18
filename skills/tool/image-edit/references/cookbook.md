# Pillow 配方手册

按能力分节，全部是 Pillow 13 的可用写法。先看 [SKILL.md](../SKILL.md) 的工作流与边界；文字排版与图上改字单独在 [text.md](text.md)。

## 目录

- [环境与读写](#环境与读写)
- [几何变换](#几何变换)
- [合成与蒙版](#合成与蒙版)
- [绘制](#绘制)
- [滤镜与调色](#滤镜与调色)
- [颜色、像素与差异](#颜色像素与差异)
- [动图](#动图)
- [元数据](#元数据)

## 环境与读写

```python
from PIL import Image, ImageOps

with Image.open(src) as im:
    im.load()                          # 立刻解码，别让文件句柄悬着
    im = ImageOps.exif_transpose(im)   # 按 EXIF 方向摆正，同时清掉方向标记
    im = im.convert("RGBA")            # 按任务需要选模式
    ...

out.save(dst)                          # 格式由扩展名决定，必要时传 format="PNG"
```

- Pillow 安装：`pip install Pillow`，或不安装直接 `uv run --with pillow python script.py`；像素运算要 numpy 时加 `--with numpy`。
- `Image.open()` 只读文件头，懒加载。`im.copy()` 或 `im.load()` 之后再关文件。多帧图见动图一节。
- 常用模式：`RGB` 三通道、`RGBA` 带透明、`L` 灰度、`P` 调色板、`1` 二值、`CMYK` 印刷四色、`LA` 灰度加透明、`I;16` 16 位整数、`F` 浮点。`convert()` 换模式。
- 扩展名与内容不符时显式传 `format`：`im.save("out.bin", format="PNG")`。

| 格式 | 适合存什么 | 保存要点 |
| ---- | ---- | ---- |
| PNG | 无损、截图、带透明、文字图 | `optimize=True` 更小更慢；支持 `P` 与 `RGBA`；APNG 用 `save_all=True` |
| JPEG | 照片 | `quality=90`（默认 75，勿超 95）；`optimize=True`、`progressive=True`；不支持透明 |
| WebP | 照片、透明、动图 | `quality=80` 默认；`lossless=True` 无损；支持 RGBA 与动画 |
| GIF | 动图、像素图 | 256 色调色板，透明只有全有或全无；`save_all` 写动图 |
| TIFF | 印刷、存档、多页 | 无损；`compression="tiff_lzw"` 可压体积 |
| BMP、ICO、TGA、PPM | 图标、旧系统 | ICO 可带多尺寸，见 `append_images` |
| PDF | 把图封装成单页或多页 PDF | 写出的是光栅页；读 PDF 要外部 Ghostscript |
| AVIF 等 | 新格式 | 是否可用取决于 Pillow 构建；`features.check("avif")` 为准 |

## 几何变换

```python
w, h = im.size
small = im.resize((w // 2, h // 2), Image.Resampling.LANCZOS)  # 返回新图；照片缩小用 LANCZOS
im.thumbnail((1200, 1200), Image.Resampling.LANCZOS)            # 原地缩小，保持比例，不放大
cropped = im.crop((100, 50, 500, 350))                           # (左, 上, 右, 下)，右下不含
im.rotate(15, expand=True, resample=Image.Resampling.BICUBIC)    # 逆时针度数，expand 防裁角
im.transpose(Image.Transpose.ROTATE_90)                          # 90 的倍数用 transpose，无插值损失
im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)                    # 镜像；FLIP_TOP_BOTTOM 上下翻
```

- 重采样：照片缩小 `LANCZOS`；放大 `BICUBIC` 或 `LANCZOS`；像素画 `NEAREST`；二值图 `NEAREST`。
- `ImageOps` 的现成版式（全部返回新图）：

```python
ImageOps.contain(im, (800, 800))      # 等比缩到框内，不裁切
ImageOps.fit(im, (1200, 630))         # 等比缩放后居中裁切填满，做封面最常用
ImageOps.fit(im, (1200, 630), centering=(0.5, 0.3))  # 裁切重心偏上，保人脸
ImageOps.pad(im, (1200, 630), color="white")         # 等比缩进框，空白补色（留白）
ImageOps.expand(im, border=24, fill="white")         # 四周加纯色边框
ImageOps.expand(im, border=(40, 20), fill="white")   # (左右, 上下) 或四元组
```

- 透视矫正用 `im.transform(size, Image.Transform.PERSPECTIVE, coeffs, Image.Resampling.BICUBIC)`，`coeffs` 是 8 个把输出坐标映射回输入坐标的系数，可用 `ImageTransform` 思路由四对点解方程；简单倾斜旋转用 `rotate` 足够。
- 先 `exif_transpose` 再做几何变换，否则方向标记会让视觉方向和像素方向相反。

## 合成与蒙版

```python
base = Image.new("RGBA", (1200, 630), (15, 23, 42, 255))

# 贴图：带 alpha 的图用 alpha_composite（两者须同为 RGBA 且同尺寸；可先放同尺寸透明层）
layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
layer.paste(logo, (40, 40))                      # logo 可以是 RGBA，按自身 alpha 贴
base = Image.alpha_composite(base, layer)        # 返回新图

# 用 L 蒙版贴：255 完全取源，0 保留底，中间值线性混合
base.paste(color_layer, (0, 0), mask)

# 整体混合
Image.blend(im1, im2, 0.35)                      # im1*(1-0.35) + im2*0.35
Image.composite(top, bottom, mask)               # mask 为 255 处取 top，0 处取 bottom

# 混合模式：multiply 正片叠底压暗，screen 滤色提亮，overlay、soft_light、difference…
ImageChops.multiply(im1, im2)
ImageChops.screen(im1, im2)
```

- 圆角图（抗锯齿：蒙版画大 4 倍再缩回来）：

```python
def round_corners(im, radius):
    im = im.convert("RGBA")
    w, h = im.size
    s = 4
    mask = Image.new("L", (w * s, h * s), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w * s - 1, h * s - 1), radius=radius * s, fill=255)
    im.putalpha(mask.resize((w, h), Image.Resampling.LANCZOS))
    return im
```

- 圆形头像：同上把 `rounded_rectangle` 换成 `ellipse((0, 0, w*s-1, h*s-1), fill=255)`，或先 `ImageOps.fit(im, (n, n))` 再套圆蒙版。
- 给照片压一层暗色渐变让白字可读：做一张同尺寸 RGBA 遮罩，顶部透明、底部黑色半透明，`alpha_composite` 到照片上再写字。渐变可用 `Image.linear_gradient("L")` 生成，见绘制一节。
- 带 alpha 的图缩放后边缘可能发黑或发白：先转 RGBA 在透明底上操作，别直接转 RGB。

## 绘制

```python
im = Image.new("RGB", (800, 400), "#f8fafc")
d = ImageDraw.Draw(im)
d.rectangle((40, 40, 760, 360), fill="#e2e8f0", outline="#94a3b8", width=2)
d.rounded_rectangle((60, 60, 420, 180), radius=24, fill="#2563eb")
d.ellipse((500, 80, 620, 200), fill="#f59e0b", outline="#b45309", width=4)
d.line([(60, 300), (300, 240), (540, 320)], fill="#0f172a", width=6, joint="curve")
d.polygon([(600, 300), (660, 360), (540, 360)], fill="#10b981")
d.arc((60, 200, 180, 320), start=0, end=180, fill="#0f172a", width=4)   # 角度从 3 点钟顺时针
d.pieslice((200, 200, 320, 320), start=0, end=90, fill="#ef4444")
d.regular_polygon((700, 320, 40), 6, fill="#8b5cf6")                    # 六边形，外接圆 (cx, cy, r)
```

- `ImageDraw` 的图形没有抗锯齿，斜线和圆边会发毛。要精致边缘就画在 4 倍画布上，再 `resize` 回目标尺寸用 `LANCZOS` 缩回（坐标、线宽、字号都乘 4）。文字本身由 FreeType 抗锯齿，不用放大。
- 渐变只有两张现成的 256×256 灰度图，放大后当蒙版用：

```python
g = Image.linear_gradient("L").resize((w, h))     # 上黑下白
g = Image.linear_gradient("L").rotate(90, expand=True).resize((w, h))  # 横向
g = Image.radial_gradient("L").resize((w, h))     # 中心黑、四周白
grad = Image.composite(Image.new("RGB", (w, h), "#0ea5e9"), Image.new("RGB", (w, h), "#6366f1"), g)
```

- 多段色标、斜向渐变、噪点、网格底纹用 numpy 逐像素算，见颜色与像素一节。
- 画半透明图形：在 RGB 图上用 `ImageDraw.Draw(im, "RGBA")`，或画到透明 RGBA overlay 再 `alpha_composite`。

## 滤镜与调色

```python
from PIL import ImageFilter, ImageEnhance

im.filter(ImageFilter.GaussianBlur(radius=8))              # 磨皮、背景虚化
im.filter(ImageFilter.BoxBlur(4))                          # 更快更方
im.filter(ImageFilter.UnsharpMask(radius=2, percent=150, threshold=3))  # 锐化
im.filter(ImageFilter.SHARPEN)                             # 轻锐化
im.filter(ImageFilter.MedianFilter(size=3))                # 去椒盐噪点
im.filter(ImageFilter.MinFilter(3))                        # 暗部扩张；MaxFilter(3) 亮部扩张
im.filter(ImageFilter.FIND_EDGES)                          # 描边；EMBOSS、CONTOUR 也可试
im.filter(ImageFilter.Kernel((3, 3), [
    0, -1, 0,
    -1, 5, -1,
    0, -1, 0,
], scale=1, offset=0))                                     # 自定义卷积核

ImageEnhance.Color(im).enhance(0.6)        # 饱和度：<1 降，>1 升
ImageEnhance.Contrast(im).enhance(1.2)     # 对比度
ImageEnhance.Brightness(im).enhance(1.1)   # 亮度
ImageEnhance.Sharpness(im).enhance(1.5)    # 锐度
```

- `ImageOps` 一键修正：`autocontrast(im, cutoff=1)` 拉对比、`equalize(im)` 直方图均衡、`invert(im)` 反色、`grayscale(im)` 转灰度、`posterize(im, 4)` 色调分离、`solarize(im, threshold=128)` 曝光过度效果、`colorize(gray, black="#000", white="#fff", mid="#888")` 给灰度图上色、`mirror(im)` / `flip(im)` 镜像。
- 滤镜对 `P` 模式多数不支持，先 `convert("RGB")`。`FIND_EDGES` 等输出仍是 RGB，想要纯线稿可再 `convert("L")` 并 `point(lambda v: 255 - v)` 反色。
- 给主体以外的背景虚化：复制一层高斯模糊，再把清晰主体按蒙版贴回去。

## 颜色、像素与差异

```python
im.mode                                            # 当前模式
rgb = im.convert("RGB")                            # 去 alpha；透明区变黑，通常先铺底
rgba = im.convert("RGBA")                          # 加不透明 alpha
gray = rgb.convert("L")                            # 亮度灰度
pal = rgb.quantize(colors=64, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
png_rgba_pal = rgba.quantize(colors=128, method=Image.Quantize.FASTOCTREE)  # 带透明用 FASTOCTREE

px = rgb.getpixel((10, 20))                        # (r, g, b)
rgb.getcolors(maxcolors=1 << 20)                   # [(count, color), ...] 统计用色

ImageStat.Stat(rgb).mean                           # 每通道均值 [r, g, b]
ImageStat.Stat(rgb.crop(box)).median               # 每通道中位数，取背景色常用
rgb.histogram()[:256]                              # R 通道 256 桶直方图

diff = ImageChops.difference(a.convert("RGB"), b.convert("RGB"))
mean_abs = sum(ImageStat.Stat(diff).mean) / 3      # 平均每通道绝对差，0 表示像素完全一致
diff.point(lambda v: min(255, v * 8)).save("diff.png")  # 放大差异方便肉眼找茬
```

- 转灰度：`convert("L")` 是亮度加权，不是简单平均。
- `quantize` 之后是 `P` 模式，存 GIF 天然合适；继续画字或滤镜前转回 RGB/RGBA。
- ICC 色彩管理用 `ImageCms`（需要 littlecms，标准轮子里有）：

```python
import io
from PIL import ImageCms

src_cms = ImageCms.ImageCmsProfile(io.BytesIO(im.info["icc_profile"]))
srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
converted = ImageCms.profileToProfile(im, src_cms, srgb, outputMode="RGB")
converted.save(out, icc_profile=srgb.tobytes())
```

- numpy 桥：`arr = np.asarray(im)` 只读，要改先 `arr = arr.astype(np.float32)`。写回用 `Image.fromarray(arr.clip(0, 255).astype(np.uint8))`，形状 `(h, w, 3/4)` 给 RGB/RGBA，`(h, w)` 给灰度。适合多段渐变、噪点、逐像素调色、按通道混合。

## 动图

```python
from PIL import ImageSequence

# 拆帧：逐帧 seek 后必须 copy，convert 成 RGBA 得到合成好的整帧
frames, durations = [], []
with Image.open(src) as anim:
    for i in range(anim.n_frames):
        anim.seek(i)
        frames.append(anim.convert("RGBA").copy())
        durations.append(anim.info.get("duration", 100))

# 逐帧加工（例如加水印）后合回 GIF
frames[0].save(dst_gif, save_all=True, append_images=frames[1:], duration=durations, loop=0, disposal=2)
# WebP 动图：支持真透明与半透明，体积更小
frames[0].save(dst_webp, save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=85)
# APNG：扩展名 .png，同样 save_all
frames[0].save(dst_apng, format="PNG", save_all=True, append_images=frames[1:], duration=durations, loop=0)
```

- `duration` 单位毫秒，可给单个数或每帧列表；`loop=0` 无限循环；`disposal=2` 每帧先复原背景，整帧替换时用它避免残影。
- GIF 只有 256 色且透明是二值，半透明阴影会变硬；要半透明或更平滑选 WebP 或 APNG。
- 只要某一帧：`anim.seek(n); anim.convert("RGB").save(out)`。
- 只取第一帧的坑：不 `seek` 直接 `save` 多帧图，通常只写出第一帧。视频文件（MP4/MOV）不归 Pillow 管。

## 元数据

```python
from PIL import ExifTags, PngImagePlugin

im = Image.open(src)
exif = im.getexif()                          # 字典式，键是数字标签
exif.get(ExifTags.Base.Orientation)          # 274，方向
exif.get(ExifTags.Base.Make), exif.get(ExifTags.Base.Model)
gps = exif.get_ifd(ExifTags.IFD.GPSInfo)     # 只在存在时返回字典
exif.get_ifd(ExifTags.IFD.Exif)              # DateTimeOriginal 等子 IFD

# 写回 JPEG / PNG / WebP
im.save(out, exif=exif, icc_profile=im.info.get("icc_profile"), dpi=im.info.get("dpi", (72, 72)))

# PNG 文本块（作者、标题、说明）
meta = PngImagePlugin.PngInfo()
meta.add_text("Title", "中文标题")
im.save(out_png, pnginfo=meta)
print(Image.open(out_png).text)              # {'Title': '中文标题'}
```

- `save` 默认不写原图的 EXIF、ICC、XMP。需要保留就显式传 `exif=`、`icc_profile=`（JPEG/PNG/WebP 均支持）；JPEG 还可传 `xmp=`。
- `ImageOps.exif_transpose(im)` 会摆正像素并去掉方向标记，其余 EXIF 仍在 `getexif()` 里，保存时传它即可。
- 元数据可能含 GPS 位置等隐私信息；用户要脱敏就别传 EXIF，或只挑需要的标签重建。
- `dpi` 只影响打印尺寸与部分软件的显示，不改变像素数。
