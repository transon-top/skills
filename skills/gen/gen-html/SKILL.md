---
name: gen-html
argument-hint: '[数据文件 / 页面需求] [--out <file>] [--theme <theme>]'
description: 生成单文件静态 HTML 报告页：模型只写 JSON，技能用固定 Eta 模板和 schema 白名单渲染成自包含页面（CSS 内联、构建期 SVG，零外链、零运行时依赖）。用于静态报告、说明页、数据页、学习笔记、调研/对比报告（工具选型、方案优缺点、知识对比），需要 TeX 公式（数学/化学/物理）、Mermaid 图（流程图/时序图/ER/时间线/思维导图）、函数曲线图（y=f(x)，gnuplot 采样）、物理矢量图（受力/光路/电磁场，Asymptote 渲染），或要让模型输出稳定变成可发布页面、避免模型直接写 HTML 导致结构飘/样式乱/体积大，或页面文案空泛读起来像 AI 写的场合。
---

# Gen HTML

模型只产出 JSON：schema 校验通过后，Eta 模板把它渲染成**自包含页**——CSS、图片、图表、图与公式全部在构建期内联，零外链；运行时 JS 只在开 `toc` 时出现。每次渲染产出 HTML 和同名 `.json`（校验快照，图片保留原始路径）。schema、模板、输入 `data.json` 是过程材料。

看组件与当前样式：打开 `assets/gallery/theme-emerald.html`（默认主题；同目录另有 `theme-golden.html`、`theme-orbit.html`，同一份内容换主题）。

## 何时用 / 何时不用

**用**：报告、说明、学习笔记、数据展示等静态页面；模型负责内容、页面结构必须固定；产物要双击可开、可直接发出去或丢上静态站。

**不用**：页面加载后 agent 还要继续改 UI（那是运行时生成 UI，考虑 A2UI）；需要表单、复杂交互、图表联动（用前端框架或图表库）。默认不写脚本；开启 `toc` 时会附带一段约 55 行的目录高亮脚本，其余交互要自己评估是否值得。

## 只写 JSON

结构由组件模板定（`components/b-<type>.eta`，白名单），数据由 `page.schema.json` 校验，样式由主题 token 定，三层互不越界。模型只写 `data.json`；HTML、模板与样式都由技能生成，输出才稳定、可批量复用。分层理由与安全边界见 `references/maintaining.md`。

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
sample-report.json       # 交付报告示例：图表、表格、时间线、步骤（可删）
sample-comparison.json   # 方案对比调研示例：结论、stats、compare、概念对照表（可删）
sample-research.json     # 调研报告示例：结论、关键发现、方法、边界、成本口径（可删）
sample-study-notes.json  # 学习笔记示例：概念、对比、公式、图示、worked example、自测、速查（可删）
sample.svg               # 图片组件的示例素材（可删）
dist/page.html           # 渲染产物
dist/page.json           # 同一次渲染导出的数据快照
```

scaffold 自带四个可直接渲染的示例，先用它们确认管线通不通：

```bash
for name in sample-report sample-comparison sample-research sample-study-notes; do
  node <本技能目录>/tools/render.mjs <workspace> --data <workspace>/$name.json --out <workspace>/dist/$name.html
done
```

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

模型输出必须满足 `page.schema.json`。动笔前读两份 reference：`references/content-design.md` 判体裁（调研、对比、学习、操作、参考、决策、复盘）、定主排序、写标题；`references/anti-ai-writing.md` 管句级文案。schema 只保证结构，不保证可读。页面用到 `formula`、`diagram`、`flow`、`toc`、`plot`、`asy` 时，先读组件目录对应行指向的 reference，再写那个块。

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
- 用了 `formula` / `diagram` / `flow` / `toc`：按 `references/blocks.md` 各节的「验收」过
- 用了 `plot`：按 `references/plotting.md`「操作流程」第 5 步的验收过
- 用了 `asy`：按 `references/asymptote.md`「准确性与验收」过
- 源码里搜不到 `<script src`、`<link rel="stylesheet"`、`url(http`
- 体积在 200 KB 以内（内联图片另算）；超出说明该裁组件或压图片

## 组件目录

高级块（`formula`、`diagram`、`flow`、`toc`、`plot`、`asy`）的完整字段规则与验收收在 references，选中哪个块就读对应文件；其余组件以表为准。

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
| `plot` | `series`（`expr`、`label`、`tex`）、`xmin`、`xmax`、`ymin`/`ymax`、`xlabel`/`ylabel`、`axes`、`samples` | gnuplot 构建期画 y=f(x) 函数曲线，见 `references/plotting.md` |
| `asy` | `source`、`title`、`caption` | Asymptote 构建期画自由矢量图（受力/光路/场线），见 `references/asymptote.md` |
| `formula` | `tex`、`caption` | TeX 构建期排成内联 SVG，见 `references/blocks.md` |
| `diagram` | `source`（Mermaid 文本）、`caption` | 构建期用 pele 渲染成内联 SVG，见 `references/blocks.md` |
| `compare` | `options`：`name`、`summary`、`pros`、`cons`、`bestFor`；`verdict` | 2–3 个方案并排，结论自动落在下方；超过 3 个方案改用 `table` |
| `stats` | `items`：`label`、`value`、`note` | 1–4 个关键数字；`value` 是字符串，可写「4.2 万」「≤ 120 ms」 |
| `timeline` | `items`：`time`、`title`、`text` | 时间倒序或正序由数据决定 |
| `steps` | `items`：`title`、`text` | 自动编号 |
| `todo` | `items`：`text`、`done`；`title`、`caption` | 待办清单；`done` 打勾划线，标题行显示完成数 |
| `flow` | `title`、`rows`：每行 1–4 个 `{title, points}`，`caption` | 阶段流程卡：行内并排、行间下箭头，见 `references/blocks.md` |
| `divider` | 无 | |
| `toc` | 页面级 `page.toc`：`title`、`depth` 2/3 | 自动目录，不是块；≥4 个 h2 时加，见 `references/blocks.md` |

## 维护技能本身

改组件、主题、gallery 预览、安全边界或设计取舍，见 `references/maintaining.md`。生成页面时不需要读。
