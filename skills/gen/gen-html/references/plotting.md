# 函数图（plot）

`plot` 块把 `y=f(x)` 交给 gnuplot，在构建期采样成内联 SVG。产物里没有 gnuplot、没有脚本、没有字体文件；曲线、坐标轴、网格的颜色在渲染时换成主题 token，亮暗模式与打印自动跟随。坐标轴默认在原点正交，也可切回左边与下边的边框式布局。图表是一张卡片：顶栏左侧放标题、右侧放图例，底栏左侧放描述；图例公式用 `tex` 交给页面已有的 MathJax 排版。

生成页面时按本文件操作；改 `tools/plot.mjs` 或表达式白名单前，先读完「安全边界」。

## 何时用

| 需求 | 用 |
| --- | --- |
| 连续函数曲线、坐标系、多条曲线对比 | `plot` |
| 有限数据点的柱状图、折线图、饼图 | `chart` |
| 只排公式，不画图 | `formula` |
| 流程图、时序图、关系图 | `diagram` |
| 坐标系里的散点/实验数据 | `chart` 的 line，或先把数据整理成表 |

判定标准：内容是「表达式 + 定义域」就用 `plot`；是「有限个 `(label, value)`」就用 `chart`。`plot` 不做符号计算，也不替代公式排版：公式本身用 `formula` 块放在图上方。

## 安装与检测

gnuplot 只在页面含 `plot` 块时才会被调用。没有 `plot` 的页面不需要安装，示例页和普通报告不受影响。

```bash
gnuplot --version
# gnuplot 6.0 patchlevel 6
```

未安装时渲染直接失败，报错原文：

```text
错误: 未找到 gnuplot，plot 组件需要它把函数曲线转成 SVG。安装 gnuplot：macOS 用 `brew install gnuplot`；Debian/Ubuntu 用 `sudo apt install gnuplot`；Fedora 用 `sudo dnf install gnuplot`；Windows 从 https://gnuplot.sourceforge.io 下载安装包。
```

安装命令：

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install gnuplot` |
| Debian / Ubuntu | `sudo apt install gnuplot` |
| Fedora | `sudo dnf install gnuplot` |
| Windows | 从 <https://gnuplot.sourceforge.io> 下载安装包，确保 `gnuplot` 在 `PATH` 里 |

本技能在 gnuplot 6.0.6（Homebrew，含 `svg` 终端）上验证。更老的版本如果 `terminal svg` 不支持 `textcolor` 或输出格式不同，渲染会报错；升级 gnuplot 即可。

## 数据契约

```json
{
  "type": "plot",
  "title": "阻尼振荡与包络",
  "caption": "xmin/xmax 给定定义域，ymin/ymax 可省略；label/tex 进入图例",
  "xmin": 0,
  "xmax": 10,
  "ymin": -1,
  "ymax": 1,
  "xlabel": "t",
  "ylabel": "y",
  "samples": 200,
  "series": [
    {"expr": "exp(-0.3*x)*sin(2*x)", "tex": "e^{-0.3t}\\sin(2t)"},
    {"expr": "exp(-0.3*x)", "label": "包络线"}
  ]
}
```

| 字段 | 约束 |
| --- | --- |
| `xmin` / `xmax` | 必填，有限数字，`xmin < xmax`，绝对值 ≤ 1e9 |
| `ymin` / `ymax` | 可选；都省略时自动缩放，只给一边时另一边自动 |
| `xlabel` / `ylabel` | 可选，≤20 字符，纯文本；中文会落到查看者系统的中文字体 |
| `axes` | 可选，`origin`（默认，0 不在范围内时自动用 `border`）或 `border`，见「坐标轴」 |
| `samples` | 可选，50–2000，默认 200；每条曲线在定义域内的采样点数 |
| `series` | 1–4 条；`expr` 必填（≤200 字符）；`label` 纯文本图例（≤40 字符），`tex` 公式图例（≤300 字符，优先于 `label`） |
| `title` / `caption` | 可选；`title` 同时写进 SVG 的 `<title>` 与卡片顶栏左侧，`caption` 排在卡片底栏左侧 |

运行时校验：`xmin >= xmax`、`ymin >= ymax`、表达式为空、轴标签含换行或反斜杠，都会让构建失败，报错定位到 `/blocks/<i>`。

## 坐标轴

默认 `origin`：x 轴与 y 轴在 `(0,0)` 正交，像课本插图；刻度贴着零轴，不画外框。

```json
{"type": "plot", "axes": "origin", "xmin": -1, "xmax": 5, "series": [{"expr": "x**2 - 4*x + 3"}]}
```

需要左边与下边的边框式布局时写 `"axes": "border"`。颜色、网格、图例不变，只有轴和刻度的位置不同。

- 这套原点正交、箭头与短刻度只用于二维 `y=f(x)`。3D、极坐标、参数方程等场景未开放；以后扩展时沿用 `border`，不套用这套轴样式
- 默认值会看范围：0 严格落在 `xmin..xmax` 内（给了 y 范围时也要落在里面）才用 `origin`，否则用 `border`，避免第一象限的图出现没有线的页边刻度
- 显式写了 `"axes": "origin"` 但 0 不在某个轴的范围内时，该轴刻度退回页边（y 轴回左边，x 轴回下边），外框仍不画
- 原点处省略 x 轴的 `0` 标签，避免 y 轴竖线穿过数字；y 轴刻度上的 `0` 仍在
- 原点正交时 x 轴右端、y 轴顶端各有一个实心箭头表示正方向，箭头落在轴端刻度线之外并画在最上层；边框模式不画箭头
- 原点正交的刻度线更短（`scale 0.4`），边框模式保持 gnuplot 默认长度
- `xlabel`/`ylabel` 仍排在图的页边（下、左），不跟随零轴
- 原点正交时零轴画实线；边框模式保留原来的虚线零轴

## 图例

图例不画在图里，固定在卡片顶栏右侧，参考代码块标题栏：`title` 在左，图例右对齐；`caption` 占卡片底栏，左对齐。每条曲线前面的短线对应 `--chart-1..4`；没有 `label`/`tex` 的曲线不进图例。

- 顶栏与底栏背景固定为 `#fafafa`（亮色）或 `#0b0e14`（暗色），不跟主题底色走；彩线在有色背景上容易被误判
- `label`：纯文本，HTML 转义后显示，不排 TeX
- `tex`：交给页面已有的 MathJax 渲染器，与 `formula` 块共用安全配置与字形缓存；写了 `tex` 就忽略 `label`
- TeX 只影响图例，不参与 gnuplot 表达式；表达式仍用 `expr`
- 图例公式错误会让构建失败，报错定位到 `/blocks/<i>/series/<j>/tex` 并带原文
- 只有出现 `tex` 才初始化 MathJax；全用 `label` 的页面不增加数学字体开销
- 字形 defs 全页共享，多个 plot 不重复；每条公式图例约增加 2–4 KB
- 手机上图例自动换行；单项公式过长时横向滚动，不撑破页面

## 表达式规则

只接受变量 `x`、数字、空格和这些字符：

```text
+ - * / % ** ( ) . ,
```

- 幂：`x**2`。gnuplot 的 `^` 是按位异或，写 `x^2` 会得到错误结果，工具直接拒绝并提示改用 `**`
- 取模：`x % 3`
- 常量：`pi`；自然常数用 `exp(1)`
- 函数名区分大小写，只用小写（`sin(x)`，`SIN(x)` 会被拒绝）；可用函数白名单：

```text
abs acos acosh airy arg asin asinh atan atan2 atanh
besi0 besi1 besj0 besj1 besy0 besy1 cbrt cdawson ceil
cerf conj cos cosh erf erfc erfi exp expint faddeeva
floor gamma ibeta igamma imag int inverf invibeta
invigamma invnorm lambertw lgamma log log10 norm pi
real round sgn sin sinh sqrt tan tanh uigamma voigt zeta
```

示例：

```text
sin(x)
exp(-x) * cos(5*x)
1 / (1 + exp(-x))
sqrt(abs(x))
x**2 / 4
atan2(sin(x), cos(x))
```

明确拒绝的写法：

- 引号、字符串、`;`、换行、`|`、`!`、`$`、`#`、`^`、方括号、花括号
- 白名单外的函数与变量：`system`、`getenv`、`rand`、`time`、`sprintf`、`t`、`u`、`v`
- 自定义函数、内联数据、`plot '<file>'`、`load` 等 gnuplot 命令

## 教学案例

中学：二次函数。区间要同时包住两个零点与顶点，`ymin`/`ymax` 留出观察余量：

```json
{
  "type": "plot",
  "title": "二次函数图像",
  "caption": "开口向上，顶点 (2, -1)，零点 x=1、3",
  "xmin": -1, "xmax": 5, "ymin": -2, "ymax": 8,
  "xlabel": "x", "ylabel": "y",
  "series": [{"expr": "x**2 - 4*x + 3", "tex": "y = x^2 - 4x + 3"}]
}
```

大学：泰勒展开。三条曲线共用同一坐标范围才看得出逼近程度：

```json
{
  "type": "plot",
  "title": "sin x 与泰勒展开",
  "caption": "三次、五次多项式在 x=0 附近逼近 sin x；|x| 越大误差越明显",
  "xmin": -6.283, "xmax": 6.283, "ymin": -2, "ymax": 2,
  "xlabel": "x", "ylabel": "y",
  "series": [
    {"expr": "sin(x)", "tex": "\\sin x"},
    {"expr": "x - x**3/6", "tex": "x - \\frac{x^3}{6}"},
    {"expr": "x - x**3/6 + x**5/120", "tex": "x - \\frac{x^3}{6} + \\frac{x^5}{120}"}
  ]
}
```

两例都用默认 200 采样。中学例看开口、顶点、零点；大学例看原点附近的贴合和远离原点后的发散。这两个例子也在 `assets/gallery/data.json` 里，改完模板可直接重生成对比。

## 操作流程

1. **判断要不要图**：内容是函数关系就用；能用一个公式说清、曲线不增加信息时，只写 `formula`。一条曲线足够时不要凑两条。
2. **先定定义域**：`xmin`/`xmax` 按函数有意义、读者关心的区间写，不要默认 `-10..10`。渐近线、周期、峰值的观察区间决定采样范围。
3. **写块**：每多一条曲线都要有存在理由；图例用 `tex` 排公式，或 `label` 写读者能认出的名字（`阻尼项`），不要照抄表达式。图例在卡片顶栏右侧，`caption` 在底栏左侧；两者都不遮挡曲线。教学图用默认的 `origin`；要固定的报表式外框时写 `"axes": "border"`。
4. **渲染**：

   ```bash
   node <本技能目录>/tools/render.mjs --data <file>
   ```

5. **验收**：
   - 区间内曲线形状正确，峰值、零点、渐近线与手算/已知结论一致
   - 图例公式/文字与 `caption` 对得上；`xlabel`/`ylabel` 写的是物理量或变量名
   - 亮色、暗色、手机宽度、打印预览各看一遍；手机上图内横向滚动，图注不溢出
   - 页面体积仍在预算内（一张 2 曲线、200 采样的图约 20–30 KB）
6. **排错**：按「错误对照」处理，改完重跑；不要把报错吞掉。

## 错误对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| `未找到 gnuplot` | 构建机没装 | 按「安装与检测」安装后重跑 |
| `表达式只能包含数字、x、函数名…` | 有引号、分号、中文或其它符号 | 去掉字符串与命令，只留数学表达式 |
| `^ 是按位异或` | 幂写成了 `x^2` | 改成 `x**2` |
| `不支持「rand」` | 函数不在白名单 | 换白名单函数；确实要新函数时按「扩展」流程改 `tools/plot.mjs` |
| `xmin 必须小于 xmax` | 区间反了 | 交换两个数 |
| `axes 只能是 origin…` | 轴布局写错 | 改成 `"origin"` 或 `"border"` |
| `函数图公式错误` | 图例 `tex` 写错 | 按报错改 `tex`；不需要排版时改用纯文本 `label` |
| `gnuplot 渲染失败` + `line N` | 表达式语法错（括号、运算符） | 按报错行号改 `expr` |
| `SVG 过大` | 曲线或采样太多 | 降 `samples`、减 `series`，或拆成两张图 |
| `未能替换 gnuplot 的占位颜色` | gnuplot 版本输出格式变了 | 升级/降级 gnuplot 到 6.0，或改 `tools/plot.mjs` 的替换规则 |

## 渲染管线

```text
data.json 的 plot 块
  → tools/plot.mjs 校验字段与表达式
  → 临时目录写 gnuplot 脚本，gnuplot -d 运行（15 秒超时）
  → plot.svg
  → 去掉 XML 声明/desc，补 <title> 与 aria-label
  → rgb(204,0,n) 占位色换主题 token；去掉 font-family；black/white/gray 换 token
  → 扫描脚本、事件属性、外部 URL 与外部引用；超 512 KB 失败
  → b-plot.eta 包成卡片：顶栏左标题右图例，底栏左描述；图例公式由 MathJax 排版
```

- gnuplot 以 `-d` 运行，不读用户的 `~/.gnuplot`；工作目录是每次新建的临时目录，结束后删除
- 画布固定 760×320；桌面缩放到内容列宽，手机上保持 680px 最小宽度并在框内横向滚动，打印时缩到页宽
- `axes: origin` 时用 `set xtics axis`/`set ytics axis` 把刻度移到零轴，轴端箭头用 `set arrow ... head filled`；0 不在范围内由 gnuplot 自动退回页边
- 原点正交模式的刻度线用 `scale 0.4` 缩短；边框模式保持 gnuplot 默认长度
- `unset key`：图例不进入 gnuplot。`label` 由 Eta 转义成文本；`tex` 交给 `tools/math.mjs` 排成内联 SVG，与 `formula` 共用 MathJax 字形缓存
- gnuplot 的字号固定 12px；字体族被移除，由页面的 `--font` 继承，中文走系统 CJK 回退
- 颜色占位：`1..4` 对应 `--chart-1..4`，`10/12` 对应 `--muted`，`14` 对应 `--text`，`11` 对应 `--line`

## 安全边界

表达式是模型产出的不可信输入，gnuplot 没有 safe 模式，所以白名单就是边界：

- 字符白名单拦掉引号、命令分隔符、换行与文件路径，`system()`、`load`、`plot '<file>'` 无法拼出来
- 标识符白名单只留数值函数与 `x`、`pi`；`rand`、`time`、`getenv`、字符串函数一律拒绝
- 脚本由本技能生成，表达式只作为 `plot` 的一行参数；`label`/`tex` 不进入 gnuplot 脚本，`tex` 走与 `formula` 相同的 MathJax safe 配置
- 子进程 15 秒超时，stdout/stderr 有上限；SVG 再扫一遍 `<script>`、事件属性、外部 `href`/`url()`，命中就让构建失败
- 输出上限 512 KB，避免异常表达式撑爆页面

改白名单、改脚本拼接、放宽字符集都等于改安全边界，要同时更新本文件并补一个拒绝用例。

## 已知限制

- 只画笛卡尔坐标的 `y=f(x)`；对数轴、参数方程、极坐标、3D、多子图都没有暴露。确实需要时先扩展 `tools/plot.mjs`（并补安全用例），或改用专用图表库/静态图片
- 原点正交、轴端箭头、短刻度都是二维专用；以后扩 3D 时用默认 `border` 布局，不要套用这套轴样式
- 不做符号计算：极值、零点、导数要自己算好再决定区间
- 渐近线会跨采样点连线（如 `tan(x)`、`1/x`）；增大 `samples` 只能减轻，不能保证分开。必要时把定义域拆成两段，或换一个连续函数说明问题
- 图例固定在卡片顶栏右侧，不能放图内；`caption` 固定在底栏左侧。`tex` 排公式，`label` 仍是纯文本
- `xlabel`/`ylabel` 固定在图的页边；原点正交模式下它们不会贴到零轴端点
- 采样是均匀的；窄峰、剧烈振荡可能漏掉，按峰值位置缩小 `xmin`/`xmax` 或提高 `samples`
- gnuplot 的输出颜色格式是替换占位色的前提；升级 gnuplot 后先重渲染 gallery 验证
- 图是静态 SVG：没有缩放、平移、悬浮读数；需要交互时这页不该用本技能

## 扩展与维护

- 新的曲线样式/坐标能力：改 `tools/plot.mjs` 的脚本生成与 `page.schema.json` 的 `PlotBlock`，同步 `assets/gallery/data.json` 的示例
- 主题颜色：只改 `themes/theme-*.css` 的 `--chart-*`、`--text`、`--muted`、`--line`，不要改 SVG 里的 token 名
- 组件样式：`assets/scaffold/theme.css` 的 `.plot`、`.plot-head`、`.plot-scroll`、`.plot-legend`、`.plot-foot`，以及手机与打印媒体查询
- 改完按 `references/maintaining.md` 重新生成三份主题 gallery 与两份案例页；`plot` 示例会顺带回归 gnuplot 管线
