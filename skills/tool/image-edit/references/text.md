# 文字、排版与图上改字

Pillow 的文字能力是「按坐标把字形栅格化」，不是排版软件。字体、断行、字号、位置都由你决定。

## 选字体

- `ImageFont.load_default()` 是约 10px 的位图字体，没有中文，正式产出不要用。
- 用 `ImageFont.truetype(path, size, index=index)`。`.ttc` / `.otc` 是字体集合：同一文件里装着多个字重和地区变体（SC、TC、JP、KR），`index` 选哪一个字面。加载后可 `font.getname()` 看 `(family, style)` 确认没选错。
- 用辅助脚本找字体，输出的 `index` 就是 Pillow 的字面索引：

```bash
python3 scripts/imghelper.py fonts --text "你的工作被 AI 烤到几成熟了？"
python3 scripts/imghelper.py fonts --text "Hello 2026" --limit 8
```

- 字重靠换字面（Regular / Medium / Bold / Black），不靠描边伪造加粗。标题用重字重，正文用 Regular。中文没有真斜体，别硬斜。
- 字体路径因机器而异。写成脚本顶部常量，找不到时先看 `fonts` 输出里有什么可用，再挑最接近的；不要静默回退到默认位图字体。
- `PIL.features.check("raqm")` 为 False 时只有基本布局：中文、英文、数字可用，阿拉伯文、希伯来文、天城文等需要连写整形的文字不可靠。需要 `direction`、`features`、`language` 参数的功能都依赖 libraqm。
- 彩色 emoji 属于彩色字形字体（COLR / CBDT / SBIX），要 `embedded_color=True` 且字体本身支持；普通中文字体里没有 emoji，写了就是豆腐块。先用 `fonts --text` 验证，或干脆不在图里放 emoji。

## 测量与绘制

```python
from PIL import Image, ImageDraw, ImageFont

im = Image.new("RGB", (800, 300), "white")
draw = ImageDraw.Draw(im)
font = ImageFont.truetype(FONT_PATH, 64, index=FONT_INDEX)

# 量：textbbox 是墨迹包围盒，相对传入的 xy
l, t, r, b = draw.textbbox((0, 0), "中文 Title 2026", font=font)
w, h = r - l, b - t          # 实际墨迹宽高
ink_left, ink_top = l, t     # 从 (0,0) 画时墨迹左上角不在 (0,0)，而在 (l,t)

# 画：anchor 定位，TrueType 字体才支持
draw.text((400, 150), "居中标题", font=font, fill="#111827", anchor="mm")

# 描边：文字压在花背景上时保证可读
draw.text((20, 220), "描边文字", font=font, fill="white", stroke_width=3, stroke_fill="#0f172a")
```

- `anchor` 两个字母。水平：`l` 左、`m` 中、`r` 右、`s` 基线。垂直：`a` ascender 顶、`t` 顶部、`m` 中部、`s` 基线、`b` 底部、`d` descender 底。常用：`la` 默认左上、`mm` 正中、`mt` 顶部居中、`ra` 右上、`rb` 右下。
- `textlength(text, font=font)` 是排版步进宽度，用于算行宽、折行；`textbbox` 给墨迹外框，用于居中、擦除、检测溢出。两者可能不等，选跟目的匹配的。
- 多行：文本含 `\n` 时 `text` 自动走 `multiline_text`。`spacing` 是行间像素，大字号要给大值（默认 4 太挤）；`align="left" | "center" | "right" | "justify"`。整体尺寸用 `multiline_textbbox(xy, text, font=font, spacing=..., align=...)` 量。
- 颜色可写 `"#1f2937"`、`(r, g, b)`、`(r, g, b, a)`。半透明字：在 RGB 图上 `ImageDraw.Draw(im, "RGBA")` 直接混；或在 RGBA 图上另开透明 overlay 写字，再 `alpha_composite`。

## 自动折行与缩字号

Pillow 不折行、不断词、不缩字号。放不下时由你按像素宽度断行，或降字号，或改文案。拉丁词不从中间劈开，CJK 可以逐字断行：

```python
import re
from PIL import ImageFont

_TOKEN = re.compile(r"[A-Za-z0-9_\-'’.,:;!?%/@#&()\[\]]+|\s+|.", re.S)


def wrap_text(draw, text, font, max_width):
    """按像素宽度折行：拉丁词整体换行，CJK 逐字可断，保留显式换行。"""
    lines = []
    for para in text.split("\n"):
        if not para:
            lines.append("")
            continue
        cur = ""
        for tok in _TOKEN.findall(para):
            if tok.isspace():
                if cur:
                    cur += " "
                continue
            cand = cur + tok
            if cur and draw.textlength(cand.rstrip(), font=font) > max_width:
                lines.append(cur.rstrip())
                cur = tok
            else:
                cur = cand
        lines.append(cur.rstrip())
    return lines


def draw_fitted(draw, box, text, font_path, index=0, max_size=64, min_size=10,
                fill="black", align="left", line_spacing=0.28, stroke_width=0):
    """在 box=(x, y, w, h) 内从 max_size 逐级缩小，直到折行后墨迹整体放得下。"""
    x, y, w, h = box
    for size in range(max_size, min_size - 1, -1):
        font = ImageFont.truetype(font_path, size, index=index)
        lines = wrap_text(draw, text, font, w)
        spacing = round(size * line_spacing)
        body = "\n".join(lines)
        l, t, r, b = draw.multiline_textbbox((0, 0), body, font=font, spacing=spacing, align=align)
        if r - l <= w and b - t <= h:
            draw.multiline_text((x - l, y - t), body, font=font, fill=fill, spacing=spacing,
                                align=align, stroke_width=stroke_width)
            return font, lines, size
    raise ValueError("最小字号也放不下：改文案、加框或降 min_size")
```

- `wrap_text` 不拆超长单个词或 URL；真遇到就先截断或手动断。
- `draw_fitted` 把墨迹左上角对齐到 `box` 左上角；要水平居中，先用返回的 `lines` 或另量宽度再调 `x`。
- 同一组标签（例如图表刻度）字号要统一：先按最长的一条定字号，其余跟随；某条太长就换更短译法，不要让每条各自缩得忽大忽小。

## 图上改字、翻译重排

流程：你读懂原图并翻译，Pillow 盖旧字、画新字，你再读成品验收。

1. **逐项盘清原图文字**。内容、外框、颜色、字重、对齐、背景材质。小字先裁出放大再看，别猜。英文译中文通常变短，中文译英文通常变长，提前算占位。
2. **盖掉旧字**。Pillow 不会修补，按背景选办法：
   - 纯色或近似纯色：取周围干净背景色铺矩形盖住，外扩 2 到 4 像素盖掉抗锯齿和 JPEG 晕边。
   - 平滑渐变：逐行取文字框左右两侧的干净像素做线性插值铺满（见下），比单色补丁自然。
   - 纹理、照片、曲线穿过：克隆邻近同类背景的一块贴过来，或重绘被盖住的线；只能近似，验收时检查残影与接缝。
3. **重画新字**。颜色从原图取，字重对齐原层级，锚点对齐原来的左 / 中 / 右。译文变长就缩字号、折行或微调位置；别压到旁边的图、线、其他标签。
4. **逐字验收**。Read 打开成品；密集区域裁出放大看：旧字残留、豆腐块、缺字、溢出、重叠、裁剪。有问题改参数重跑。

取背景色与渐变填充的参考实现：

```python
from PIL import Image, ImageStat
import numpy as np


def median_bg(im, box, pad=6):
    """文字框外扩一圈的中位色；整圈里背景像素要占多数才准。"""
    l, t, r, b = box
    ring = im.convert("RGB").crop((l - pad, t - pad, r + pad, b + pad))
    return tuple(int(v) for v in ImageStat.Stat(ring).median)


def fill_horizontal_gradient(im, box, inset=2):
    """用 box 左右外侧各一列干净像素逐行插值，铺满 box。适合横向平滑渐变背景。"""
    arr = np.asarray(im.convert("RGB")).astype(np.float32)
    l, t, r, b = box
    left = arr[t:b, l - inset]
    right = arr[t:b, r - 1 + inset]
    ramp = np.linspace(0.0, 1.0, r - l)[None, :, None]
    arr[t:b, l:r] = left[:, None, :] * (1 - ramp) + right[:, None, :] * ramp
    return Image.fromarray(np.clip(arr, 0, 255).astype("uint8"))
```

- `median_bg` 只适合背景占多数的区域；文字密的地方改在字缝或框外取样。
- 渐变填充假设背景在水平方向线性过渡；径向、斜向或带噪点的背景会留下痕迹，改克隆或重绘。
- 改字量大、背景又复杂时，整张重画往往比打几十块补丁干净。用 Pillow 重建同尺寸新图也算这条路，验收看成品是否自然完整。
