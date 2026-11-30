---
name: gen-html
argument-hint: '[数据文件 / 页面需求] [--out <file>] [--theme <theme>]'
description: 生成单文件静态 HTML 报告页：agent 只写 JSON，技能用固定 Eta 模板和 schema 白名单渲染成自包含页面（CSS 内联、构建期 SVG，零外链、零运行时依赖）。用于静态报告、说明页、数据页、学习笔记、调研/对比报告（工具选型、方案优缺点、知识对比），需要 TeX 公式（数学/化学/物理）、Mermaid 图（流程图/时序图/ER/时间线/思维导图）、函数曲线图（y=f(x)，gnuplot 构建期采样）、物理矢量图（受力分析/光路/电场磁场，Asymptote 构建期渲染），或要让模型输出稳定变成可发布页面、避免模型直接写 HTML 导致结构飘/样式乱/体积大，或页面文案空泛读起来像 AI 写的场合。
---

# Gen HTML

模型只产出 JSON：schema 校验通过后，Eta 模板把它渲染成**自包含页**——CSS、图片、图表、图与公式全部在构建期内联，零外链；运行时 JS 只在开 `toc` 时出现。每次渲染产出 HTML 和同名 `.json`（校验快照，图片保留原始路径）。schema、模板、输入 `data.json` 是过程材料。

看组件与当前样式：打开 `assets/gallery/theme-emerald.html`（默认主题；同目录另有 `theme-golden.html`、`theme-orbit.html`，同一份内容换主题）。

## 何时用 / 何时不用

**用**：报告、说明、学习笔记、数据展示等静态页面；模型负责内容、页面结构必须固定；产物要双击可开、可直接发出去或丢上静态站。

**不用**：页面加载后 agent 还要继续改 UI（那是运行时生成 UI，考虑 A2UI）；需要表单、复杂交互、图表联动（用前端框架或图表库）。默认不写脚本；开启 `toc` 时会附带一段约 55 行的目录高亮脚本，其余交互要自己评估是否值得。

## 确定性从哪来

三层各归各管，互不越界：

| 层 | 谁定 | 约束位置 |
| --- | --- | --- |
| 结构 | 组件模板 | `components/b-<type>.eta`，白名单 |
| 数据 | 模型 | `page.schema.json`，校验不过就不渲染 |
| 样式 | 设计 token | `theme.css`，与数据无关 |

模型**只产出 JSON**。不产出 HTML，更不产出模板——Eta 模板会编译成 JS，让模型写模板等于让它在构建机上执行任意代码。模型写 HTML 则结构和样式都不可控，这类输出既不稳定也没法批量复用。

## 工作流

### 0. 初始化（每个 workspace 一次）

```bash
cp -r <本技能目录>/assets/scaffold/. <workspace>/
cd <本技能目录>/tools && npm install   # 仅首次，依赖 eta / ajv / ajv-formats / highlight.js / mathjax（含 mhchem）/ pele
gnuplot --version                      # 只在页面含 plot 时需要；没装会在渲染时报错并给出安装命令
asy --version && latex --version && dvisvgm --version   # 只在页面含 asy 时需要；缺任一个渲染时报错并给安装命令
```

workspace 结构固定为：

```text
page.schema.json         # 数据契约，$defs.Block 即组件白名单
components/              # page.eta + blocks.eta + b-<type>.eta
theme.css                # 组件样式 + 固定 code 色板（不随主题变）
themes/                  # 主题 token：theme-emerald.css（默认）、theme-golden.css、theme-orbit.css
data.json                # 模型产出的数据（scaffold 不带，由第 3 步写入）
sample-report.json       # 报告示例（可删）
sample-comparison.json   # 对比调研示例（可删）
sample-research.json     # 调研报告示例（可删）
sample-study-notes.json  # 学习笔记示例（可删）
sample.svg               # 图片组件的示例素材，可删
dist/page.html           # 渲染产物
dist/page.json           # 同一次渲染导出的数据快照
```

scaffold 自带四个可直接渲染的示例，先用它们确认管线通不通：

```bash
for name in sample-report sample-comparison sample-research sample-study-notes; do
  node <本技能目录>/tools/render.mjs <workspace> --data <workspace>/$name.json --out <workspace>/dist/$name.html
done
```

- `sample-report.json`：交付报告（图表、表格、时间线、步骤）
- `sample-comparison.json`：方案对比调研（结论、stats、compare、概念对照表）
- `sample-research.json`：调研报告（结论、关键发现、方法、边界、成本口径）
- `sample-study-notes.json`：学习笔记（概念、对比、公式、图示、worked example、自测、速查）

完成判据：命令退出码都是 0，`dist/` 下出现 8 个文件（4 个 HTML + 4 个 JSON）。

### 1. 按需裁剪 schema

默认保留全部 20 个组件，这步可跳过。要收窄时：从 `$defs.Block.oneOf` 删掉不用的分支、对应的 `b-<type>.eta`，以及只被这些分支引用的 `$defs`（如 `Href`、`ImageSrc`）。schema 越窄，模型越不容易乱造字段；`additionalProperties` 保持 `false`。

剪完，保留下来的示例仍要退出码 0：示例里被剪掉组件的字段一并删，用不上的示例文件直接删，删掉的不再验。

### 2. 调整组件与样式

配色、字号、页宽都是 `themes/theme-<name>.css` 里的 token；`theme.css` 放组件样式，外加一套固定的代码块色板（Ayu，只随系统明暗切换，不随主题变）。改组件样式时颜色一律走 token。新增主题就复制一份主题文件改值；`--theme` 的取值规则见第 4 步。需要新组件时见 `references/maintaining.md`。

用户用自然语言说主题时（如「用翡翠主题」），按这张表换成文件名再传给 `--theme`，不要把描述原样传进去：

| 用户说法（示例） | `--theme` |
| --- | --- |
| 金色、金、黄金、golden | `theme-golden` |
| 暖纸、米色、赤陶、衬线、orbit | `theme-orbit` |
| 翡翠、墨黑、深色、黑底绿、emerald | `theme-emerald`（默认） |

描述对不上任何一套时，选最接近的并在交付时说明；不要为一次需求新建主题，除非用户要求。新增主题时把这一行补上。

### 3. 产出数据（含 SEO 字段）

模型输出必须满足 `page.schema.json`。动笔前先读 `references/content-design.md`：判体裁、定主排序、写标题；再读 `references/anti-ai-writing.md` 管句级文案。schema 只保证结构，不保证可读。两份 reference 的分工：内容设计 vs 句子。

关键字段按这张表写：

| 字段 | 约束 |
| --- | --- |
| `title` | 必填，schema ≤60 字符；同时输出为 `<title>` 和正文 h1 |
| `description` | 必填，schema 40–160 字符；同时输出为 meta description 与 og:description |
| `meta` | 可选，≤6 组 `{label, value}`；`label` 写字段名（日期、团队、密级），`value` 写具体值，标题下按「标签 / 值」两行排列 |
| `lang` | 中文页可省略（默认 `zh-CN`）；其它语言必须写，如 `en`、`zh-TW` |
| `image.alt` | 必填，一句话描述图里是什么（schema 已要求） |

模板固定输出 og:type/title/description、twitter:card 和内联 SVG favicon；页面没有外链，发布后控制台不会有 favicon 404，Lighthouse SEO 一项应保持 100。页面没有固定 URL，也没有稳定的发布日期，所以不输出 canonical 与 JSON-LD；要进搜索引擎索引时由发布方在站点侧补。链接只来自 `card.links` 和自动目录，协议限 http/https/mailto/#/相对路径，label 写清点开是什么。

接线方式按场景选：

- 模型在外部：把 schema 作为 structured output / tool 的输入 schema，或直接贴进 prompt
- 模型就是当前会话：直接写 `data.json`，写完立刻跑渲染

校验失败时把 `render.mjs` 的报错原文回给模型重试一次。报错已定位到 `/blocks/<i>`，能直接指出是哪个块、哪个字段。

### 4. 渲染

```bash
node <本技能目录>/tools/render.mjs <workspace> [--data <file>] [--out <file>] [--schema <file>] [--theme <name|file>]
```

默认读 `<workspace>/data.json`，写 `<workspace>/dist/page.html` 和 `<workspace>/dist/page.json`。退出码 0 即渲染完成。

`--theme`：选 `themes/<name>.css`（名字可带可不带 `.css`），也可给相对 workspace 的路径。省略时用 `theme-emerald`；workspace 没有 `themes/` 时退回只读 `theme.css`，兼容 token 还写在里面的旧 workspace。显式指定但文件不存在会直接失败。主题是构建期选择，产物里没有切换脚本。

JSON 侧写：文件名跟随 `--out`（`dist/page.html` → `dist/page.json`），内容是校验通过时的快照，图片保持原始路径、不写 base64，方便再次渲染或给别的程序用。

渲染器另外做三件事：

- 本地图片按相对 workspace 的路径读入并 base64 内联；限制在白名单扩展名内、单张 ≤ 2 MB，且不许越出 workspace（防止模型借页面把本机文件带出去）
- 扫描产物里的 `<script src>`、`<link rel="stylesheet">`、`url(http`，发现外链就告警
- 打印产物大小与块数

### 5. 完成校验

- 内容：按 `references/content-design.md` 的「交付前自检」过：体裁唯一、主排序唯一、标题串联、首屏结论、每节自包含
- 文案：按 `references/anti-ai-writing.md` 的「交付前自检」逐条过，硬配额零命中；标题逐个对照模板词清单
- 交付 HTML + 同名 JSON 两份
- 浏览器打开产物：亮色、暗色（`prefers-color-scheme`）、手机宽度、打印预览各看一眼；手机上图表可横向滚动，打印时标题不应孤零零留在页尾
- 换过主题时：链接、目录高亮、图表在亮暗两种模式下都仍然可读（主题 token 已按对比度配好，新主题要自己验）
- 有 `toc` / `formula` / `plot` / `asy` / `diagram` 时：按对应小节的响应式、打印与外链要求验收
- 有 `plot` 时：构建机已装 gnuplot；曲线在定义域内形状正确，渐近线没有被错误连线；图例在卡片顶栏右侧、公式渲染正确且不压曲线，描述在底栏左侧；坐标轴位置符合 `axes`（默认原点正交，0 不在范围内时自动改用边框）
- 有 `asy` 时：构建机已装 asy、latex、dvisvgm；箭头方向与受力/光线方向一致，光线在透镜/界面内转折；标签没有压线或出界；亮暗两种模式下线条与文字都清楚；手机上图为原尺寸横向滚动、打印缩到页宽
- 源码里搜不到 `<script src`、`<link rel="stylesheet"`、`url(http`
- 体积在 200 KB 以内（内联图片另算）；超出说明该裁组件或压图片

## 组件目录

| type | 关键字段 | 说明 |
| --- | --- | --- |
| `heading` | `text`、`level` 2–4 | 页面标题用 h1，正文最多到 h4 |
| `text` | `text`、`lead` | 纯文本，不解析 markdown |
| `list` | `items`、`ordered` | |
| `table` | `head`、`rows`、`caption` | 每行单元格数需与表头一致，渲染器不补位 |
| `card` | `title`、`text`、`blocks`、`links` | `blocks` 可嵌套任意组件，最多 12 个 |
| `code` | `code`、`language`、`filename` | 构建期语法高亮（bash、css、diff、go、java、js/ts、json、markdown、python、rust、sql、html/xml、yaml）；未注册语言按纯文本转义，颜色跟随明暗主题 |
| `callout` | `tone`、`title`、`text` | `tone`：info / warn / danger / success |
| `image` | `src`、`alt`、`caption` | 本地路径或 http(s)，本地会被内联 |
| `chart` | `kind`、`data`、`title`、`note` | `kind`：bar / line / pie；单系列，1–12 项，值 ≥ 0 |
| `plot` | `series`（`expr`、`label`、`tex`）、`xmin`、`xmax`、`ymin`/`ymax`、`xlabel`/`ylabel`、`axes`、`samples` | gnuplot 构建期画 y=f(x) 函数曲线，见「函数图（plot）」 |
| `asy` | `source`、`title`、`caption` | Asymptote 构建期画自由矢量图（受力/光路/场线），见「矢量图（Asymptote）」 |
| `formula` | `tex`、`caption` | TeX 构建期排成内联 SVG，见「公式」 |
| `diagram` | `source`（Mermaid 文本）、`caption` | 构建期用 pele 渲染成内联 SVG，见「图（Mermaid）」 |
| `compare` | `options`：`name`、`summary`、`pros`、`cons`、`bestFor`；`verdict` | 2–3 个方案并排，结论自动落在下方；超过 3 个方案改用 `table` |
| `stats` | `items`：`label`、`value`、`note` | 1–4 个关键数字；`value` 是字符串，可写「4.2 万」「≤ 120 ms」 |
| `timeline` | `items`：`time`、`title`、`text` | 时间倒序或正序由数据决定 |
| `steps` | `items`：`title`、`text` | 自动编号 |
| `todo` | `items`：`text`、`done`；`title`、`caption` | 待办清单；`done` 打勾划线，标题行显示完成数 |
| `flow` | `title`、`rows`：每行 1–4 个 `{title, points}`，`caption` | 阶段流程卡：行内并排、行间下箭头，见「流程卡片」 |
| `divider` | 无 | |
| `toc` | 页面级 `page.toc`：`title`、`depth` 2/3 | 自动目录，不是块；行为见下节 |

### toc（页面级，不是块）

```json
"toc": {"title": "目录", "depth": 3}
```

- 自动收集页面里所有 `heading`（含 card 内嵌套的），按 `depth` 过滤，不需要写条目
- 标题 anchor 按文档顺序生成为 `section-N`，中文标题和重名标题都不会冲突
- 响应式：≥1360px 是正文左侧留白里的 sticky 栏（正文列仍居中，目录不占正文宽度），超出视口高度时栏内滚动，可滚的那一端用背景色渐变淡出；更窄时收进标题下方的折叠行（`<details>`，默认收起）
- 滚动时高亮当前章节（`is-active` + `aria-current`），滚到页面底部自动高亮最后一节。这是技能里唯一的内联脚本（`toc-script.eta`，约 55 行、无依赖），只在开启 toc 时输出
- 打印时隐藏；页面没有 heading 时整个目录不渲染

## 公式

`formula` 块只接收 TeX，渲染器在构建期用 MathJax 排成内联 SVG：产物不带数学字体、不加载脚本，断网可看；颜色随正文，亮暗一致。宽公式横向滚动、手机不撑破页面，打印时缩到页宽、不裁切。

```json
{"type": "formula", "tex": "x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}", "caption": "求根公式"}
```

- 数学：标准 TeX + AMS。需要编号就在 TeX 里写 `\tag{1}`
- 化学：mhchem 的 `\ce{}` 写反应式，`\pu{}` 写单位，如 `\ce{2H2 + O2 -> 2H2O}`、`\pu{298 K}`
- 物理：内置 LaTeX `physics` 包的常用宏——`\abs`、`\norm`、`\dd`、`\dv`、`\pdv`、`\vb`、`\va`、`\bra`、`\ket`、`\braket`、`\ev`；自动定界 `\qty` 没有实现，用 `\left( \right)`
- 中文不要放进公式：`\text{中文}` 会落到查看者系统的衬线字体，字形因机器而异；说明文字放 `caption` 或 `text`
- `text` 块不解析 `$...$` 行内公式，公式一律单独成块
- TeX 错误（未知命令、缺参数）直接让构建失败，报错定位到 `/blocks/<i>/tex`，把原文回给模型重写
- 安全：TeX 的 `html`、`require`、`autoload` 扩展不加载，`\href`、`\style`、`\require` 会被当作未知命令拒绝；产物 SVG 里没有脚本和外链
- 无障碍：每个公式附带屏幕阅读器用的 MathML，可视 SVG 标记 `aria-hidden`
- 为什么不用 KaTeX：它的 HTML 输出要内联约 400 KB 的 woff2 字体才能离线显示，破体积预算；MathJax 在构建期把字形转成路径，整页只多一份共享 `<defs>`，无字体依赖

## 函数图（plot）

`plot` 块把 `y=f(x)` 交给 gnuplot 在构建期采样成内联 SVG：产物不含 gnuplot、脚本或字体，曲线、坐标轴、网格的颜色换成主题 token，亮暗与打印自动跟随。卡片顶栏左侧放标题、右侧放图例，底栏左侧放描述；图例公式用 `tex` 交给页面已有的 MathJax。只在页面含 `plot` 时调用 gnuplot，其它页面不需要安装。

```json
{"type": "plot", "title": "阻尼振荡", "xmin": 0, "xmax": 10,
 "ymin": -1, "ymax": 1, "xlabel": "t", "ylabel": "y",
 "series": [{"expr": "exp(-0.3*x)*sin(2*x)", "tex": "e^{-0.3t}\\sin(2t)"},
            {"expr": "exp(-0.3*x)", "label": "包络线"}]}
```

- 构建机没有 gnuplot 时渲染直接失败，报错带安装命令；安装：macOS `brew install gnuplot`，Debian/Ubuntu `sudo apt install gnuplot`，Fedora `sudo dnf install gnuplot`
- `xmin`/`xmax` 必填且 `xmin < xmax`；`ymin`/`ymax` 可省略，也可只给一边（另一边自动）
- 坐标轴默认在原点正交、不画外框，正方向轴端带实心箭头，刻度线较短；0 不在给定范围内时自动改用左边与下边的边框式布局。要强制任一种写 `"axes": "origin"` / `"axes": "border"`。上面示例的 x 从 0 开始，所以自动用边框布局。原点正交只用于二维 `y=f(x)`，3D 等场景不套用
- 图例在卡片顶栏右侧、描述在底栏左侧，都不遮挡坐标系；顶栏与底栏固定 `#fafafa`/`#0b0e14`，不跟主题底色，避免彩线颜色误判；`label` 是纯文本，`tex` 交给 MathJax 排版并优先于 `label`，只有出现 `tex` 才加载 MathJax
- `series` 1–4 条；表达式只有变量 `x`，可用白名单函数（`sin`、`cos`、`exp`、`log`、`sqrt`、`abs`、`atan2` 等，完整表见 `references/plotting.md`）；引号、字符串、`system`、`rand` 一律拒绝
- 采样默认 200 点，`samples` 可调 50–2000；渐近线（如 `tan`）会跨采样点连线，增大采样仍不保证分开，必要时拆区间
- 只画笛卡尔坐标的连续函数：离散数据用 `chart`，公式排版用 `formula`；对数轴、参数方程、3D 未开放，需要时先扩展 `tools/plot.mjs`
- 轴标签是纯文本；图例公式用 `tex`，正式推导仍放相邻的 `formula` 块
- 报错按 `/blocks/<i>` 定位；安装、表达式规则、错误对照与安全边界见 `references/plotting.md`
- 中学二次函数、大学泰勒展开的完整用例见 `references/plotting.md` 的「教学案例」和 gallery

## 矢量图（Asymptote）

`asy` 块把一小段 Asymptote 源码在构建期画成内联 SVG：产物不含 Asymptote、TeX、脚本或字体，黑色线条与文字换成正文色，亮暗与打印自动跟随。只画自由矢量图——受力分析、光路、电场/磁场线、几何示意；函数曲线用 `plot`，流程与结构用 `diagram`，照片用 `image`。

```json
{"type": "asy", "title": "斜面受力", "caption": "斜面与倾角 θ=30°",
 "source": "size(8cm, 0);\nreal a = 30;\npair T = 5*dir(a);\ndraw((0,0)--T--(5*cos(a),0)--cycle);\nlabel(\"$\\theta$\", 0.9*dir(a/2));"}
```

- 构建机需要 asy、latex、dvisvgm；缺任一个渲染直接失败并给安装命令。macOS 用 `brew install asymptote texlive dvisvgm`，Debian/Ubuntu 用 `sudo apt install asymptote texlive-latex-base dvisvgm`
- 标签写 `"$F$"`，交给 LaTeX 排数学；LaTeX 没有中文字体，中文只放 `caption`
- `size(8cm, 0)` 定宽度、高度自适应；桌面最大占满内容列宽，手机上保持原尺寸横向滚动，打印缩到页宽
- 默认黑色映射 `--text`、白色映射 `--surface`；自定义颜色要自己验暗色对比
- 按描述、真题或截图重绘时，先调用 `accurate-diagram` 技能（`../accurate-diagram/SKILL.md`）走读图 → 定坐标 → 对账；本组件只管渲染与样式
- 透镜孔径、极板长度必须盖过所有光线作用点；标签不压线，发布前亮暗各目检一次
- Asymptote 是完整语言，不建表达式白名单：边界是 `asy -safe`、`-noglobalread`、临时目录、精简环境（HOME 指向临时目录，shell escape 与网络关闭）与 SVG 标签白名单；macOS 另用 `sandbox-exec` 限制文件读取。源码里不要读写文件、取环境变量或执行系统命令
- 文件系统隔离只在 macOS 生效；其它平台渲染会警告，只对可信来源启用 asy
- 只支持二维图元；3D、外部图片、`graphic()` 未开放。报错按 `/blocks/<i>/source` 定位
- 受力分析、凸透镜光路、平行板电场、直导线磁场四个教学用例，以及 2019 全国Ⅱ卷 24 高考真题用例与错误对照见 `references/asymptote.md`

## 图（Mermaid）

`diagram` 块只接收 Mermaid 文本，渲染器在构建期用 pele 排成内联 SVG：产物不带脚本、不带字体、不发外部请求，颜色取自主题 token，亮暗与打印自动跟随。

```json
{"type": "diagram", "source": "flowchart TD\n  A[请求] --> B{校验}\n  B -->|通过| C[渲染]", "caption": "构建流程"}
```

- 推荐类型：flowchart、sequence、class、state、ER、gantt、pie、mindmap、timeline、xychart。pele 另支持 journey、kanban、radar、quadrant、requirement、git、packet、sankey、treemap 等；没用过的类型先渲染看一眼再交付
- 语法目标是 Mermaid 12.1，不是 mermaid.js 全兼容。解析失败会让构建失败，报错定位到 `/blocks/<i>/source` 并带行号与 `^` 指示符，把原文回给模型改写
- 节点标签写完整短语，超宽自动换行；省略号禁用，要手动换行写 `<br/>`。标签不解析 markdown（`**加粗**` 原样显示），也不排 `$...$` 公式——公式单独用 `formula` 块
- 链接与图片在渲染时关闭：`click` 不生成 `<a>`，`@{ img: ... }` 不生成 `<image>`，防止模型借图把外部资源带进自包含页面
- 宽度上限 760px（与 chart 同宽）。自然宽度超过 560px 的图在手机上是框内横向滚动，不缩到看不清；打印时释放宽度、缩到页宽
- 每张图约 2–10 KB。图多时拆成两张小图，不要一张塞满；节点只放一个短语，长路径或长标识符会撑宽整张图
- 独立 `.mmd` 文件、终端文本图或要换主题，用 `gen-diagrams` 技能；本技能只负责页面里的图

## 流程卡片（flow）

`flow` 把流程排成一列阶段，每个阶段是一张带底色的卡：同一行 1–4 张并排，行间用下箭头连接。卡里是标题加 0–6 行短句。适合流水线、分层架构、检查门禁这类「阶段 + 组成项」的内容，也是聊天里常见的那种彩色流程块。

```json
{"type": "flow", "title": "构建流水线", "rows": [
  [{"title": "构建项目", "points": ["Vite / React"]}],
  [{"title": "SEO 检测", "points": ["Lighthouse"]},
   {"title": "性能检测", "points": ["Lighthouse CI", "sitespeed.io"]}],
  [{"title": "生成报告", "points": ["发现问题 → 修复 → 复测"]}]
]}
```

- 每行 1–4 张卡，2–7 行；单卡行整行居中，多卡行左对齐，手机上全部堆成一列
- 卡片底色按出现顺序循环取 `--chart-1…6`，不能指定颜色；底色只在屏幕上显示，打印时换成描边
- 与 `diagram` 的分工：有分支、环、跨行连线时用 Mermaid（`diagram`）；只是顺序阶段、每阶段有若干条目时用 `flow`，信息密度更高，手机不横向滚动

## 常见页面骨架

先判体裁，再选骨架。一份页面只服务一种主要用途；体裁决定顺序与标题句式。完整规则、7 类骨架、块顺序与自检见 `references/content-design.md`。

| 体裁 | 骨架 | 主排序 | 标题 |
| --- | --- | --- | --- |
| 调研报告 | 结论与建议 → 证据 → 方法 → 边界 | 重要性 | 判断句 |
| 方案对比 | 结论 → 标准 → 对比 → 条件化建议 | 重要性 | 判断句 |
| 学习笔记 | 目标/前置 → 模型 → 分概念 → 练习/自测 | 认知依赖 | 概念名/问题 |
| 操作指南 | 目标 → 前置 → 步骤 → 验证 → 排错 | 执行顺序 | 动词短语 |
| 参考/数据页 | 一句说明 → 事实表 → 口径 | 对象结构 | 名词短语 |

决策备忘、复盘/周报的骨架见 reference。章节多（≥4 个 h2）时在数据顶层加 `toc`，桌面会自动出现左栏目录。

## 文案（去 AI 味）

结构、顺序、标题层级先按 `references/content-design.md`；这里只管句子。页面是给人读的报告，不是宣传稿。AI 味来自空泛评价、模板结构、匀速节奏；换同义词没用，删字、补事实、换主语才有用。判断看密度，不看单次命中。标题、列表、表格、被动语态属于报告体裁，不要为了「像人」写成散文。

硬配额表、正向规则、各字段写法、Before/After 示例都在 `references/anti-ai-writing.md`，配额只维护那一份。动笔前读一遍，写完 `data.json` 按文末「交付前自检」过一遍再渲染。最常触发的三条：

- 首句给对象与结论，不铺「在当今」「随着……」的背景
- 评价换成可验证信息：「快」→「P99 96 ms」
- 具体信息只能来自用户材料或可核实来源；缺就省略或标「待确认」

## 维护技能本身

改组件、主题、gallery 预览、安全边界或设计取舍，见 `references/maintaining.md`。生成页面时不需要读。
