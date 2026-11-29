---
name: gen-html
argument-hint: '[数据文件 / 页面需求] [--out <file>] [--theme <theme>]'
description: 用固定 Eta 模板 + JSON Schema 白名单，把 agent 产出的结构化数据渲染成自包含静态 HTML 单页（CSS 内联、构建期 SVG 图表、Mermaid 图与数学/化学/物理公式、零外部请求，运行时零依赖，开启目录时仅一段高亮脚本）。技能自带 schema、组件模板库、渲染与校验脚本。当用户要生成静态报告页、说明页、数据页面、调研或对比报告（工具选型、方案优缺点、知识点对比学习），或需要排版数学公式、化学方程式、物理符号（TeX），或要在页面里画流程图、时序图、状态图、ER 图、时间线、思维导图，或要把模型输出稳定地变成可发布页面（而不是让模型直接写 HTML），或反馈模型写 HTML 结构飘、样式乱、体积大，或页面文案空泛、读起来像 AI 写的时使用。
---

# Gen HTML

一次搭好管线，之后只喂数据：模型产出 JSON，schema 校验通过，Eta 模板渲染成单个 HTML 文件。

每次渲染产出两个文件：HTML，以及同目录同名的 `.json`（校验通过的数据快照，图片保留原始路径，可直接再渲染或交给别的程序）。schema、模板、输入 `data.json` 是过程材料。

想看组件与当前样式：直接打开 `assets/gallery/theme-emerald.html`（默认主题；同目录另有 `theme-golden.html`、`theme-orbit.html`，同一份内容换主题）。

## 何时用 / 何时不用

**用**：报告、说明、数据展示等静态页面；模型负责内容、页面结构必须固定；产物要双击可开、可直接发出去或丢上静态站。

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
sample.svg               # 图片组件的示例素材，可删
dist/page.html           # 渲染产物
dist/page.json           # 同一次渲染导出的数据快照
```

scaffold 自带两个可直接渲染的示例，先用它们确认管线通不通：

```bash
node <本技能目录>/tools/render.mjs <workspace> --data <workspace>/sample-report.json --out <workspace>/dist/report.html
node <本技能目录>/tools/render.mjs <workspace> --data <workspace>/sample-comparison.json --out <workspace>/dist/compare.html
```

- `sample-report.json`：交付报告（图表、表格、时间线、步骤）
- `sample-comparison.json`：方案对比调研（结论、stats、compare、概念对照表）

### 1. 裁剪 schema

只保留这次用得到的组件：从 `$defs.Block.oneOf` 删掉不用的分支，对应的 `b-<type>.eta`，以及只被这些分支引用的 `$defs`（如 `Href`、`ImageSrc`）一起删。留着不报错，但 schema 越窄，模型越不容易乱造字段。**不要**为了省事把 `additionalProperties` 改成 `true`。

### 2. 调整组件与样式

配色、字号、页宽都是 `themes/theme-<name>.css` 里的 token；`theme.css` 放组件样式，外加一套固定的代码块色板（Ayu，只随系统明暗切换，不随主题变）。换主题渲染时加 `--theme <name>`，不写就是 `theme-emerald`；新增主题就复制一份主题文件改值。改组件样式时不要写死颜色。需要新组件时见「扩展组件」。

用户用自然语言说主题时（如「用翡翠主题」），按这张表换成文件名再传给 `--theme`，不要把描述原样传进去：

| 用户说法（示例） | `--theme` |
| --- | --- |
| 金色、金、黄金、golden | `theme-golden` |
| 暖纸、米色、赤陶、衬线、orbit | `theme-orbit` |
| 翡翠、墨黑、深色、黑底绿、emerald | `theme-emerald`（默认） |

描述对不上任何一套时，选最接近的并在交付时说明；不要为一次需求新建主题，除非用户要求。新增主题时把这一行补上。

### 3. 产出数据

模型输出必须满足 `page.schema.json`。schema 只保证结构，不保证文案可读；动笔前读 `references/anti-ai-writing.md`，写完按其中的「交付前自检」过一遍。接线方式按场景选：

- 模型在外部：把 schema 作为 structured output / tool 的输入 schema，或直接贴进 prompt
- 模型就是当前会话：直接写 `data.json`，写完立刻跑渲染

校验失败时把 `render.mjs` 的报错原文回给模型重试一次。报错已定位到 `/blocks/<i>`，能直接指出是哪个块、哪个字段。

### 4. 渲染

```bash
node <本技能目录>/tools/render.mjs <workspace> [--data <file>] [--out <file>] [--schema <file>] [--theme <name|file>]
```

默认读 `<workspace>/data.json`，写 `<workspace>/dist/page.html` 和 `<workspace>/dist/page.json`。退出码非 0 即失败，不要忽略。

`--theme`：选 `themes/<name>.css`（名字可带可不带 `.css`），也可给相对 workspace 的路径。省略时用 `theme-emerald`；workspace 没有 `themes/` 时退回只读 `theme.css`，兼容 token 还写在里面的旧 workspace。显式指定但文件不存在会直接失败。主题是构建期选择，产物里没有切换脚本。

JSON 侧写：文件名跟随 `--out`（`dist/page.html` → `dist/page.json`），内容是校验通过时的快照，图片保持原始路径、不写 base64，方便再次渲染或给别的程序用。

渲染器另外做三件事：

- 本地图片按相对 workspace 的路径读入并 base64 内联；限制在白名单扩展名内、单张 ≤ 2 MB，且不许越出 workspace（防止模型借页面把本机文件带出去）
- 扫描产物里的 `<script src>`、`<link rel="stylesheet">`、`url(http`，发现外链就告警
- 打印产物大小与块数

### 5. 完成校验

- `render.mjs` 退出码为 0
- 文案：`references/anti-ai-writing.md` 的硬配额零命中；每处评价都有数字或事实支撑；标题连起来读不像模板目录
- 每次渲染固定交付 HTML + 同名 JSON 两份，不多不少
- 浏览器打开产物：亮色、暗色（`prefers-color-scheme`）、手机宽度、打印预览各看一眼；手机上图表可横向滚动，打印时标题不应孤零零留在页尾
- 换过主题时：链接、目录高亮、图表在亮暗两种模式下都仍然可读（主题 token 已按对比度配好，新主题要自己验）
- 有 `toc` 时：≥1360px 看左栏是否 sticky、锚点是否跳对；正文列始终居中，目录在左侧留白里、不挤正文；滚动时当前章节是否高亮、页面底部是否高亮最后一节；1360px 以下看折叠卡片能否展开
- 有 `formula` 时：亮色、暗色下公式与正文同色；手机宽度下宽公式横向滚动、不撑破页面；打印预览不裁切；产物里没有新增外链
- 有 `diagram` 时：亮色、暗色下节点填充、边线、标签都跟主题走且可读；手机宽度下超过 560px 的图在框内横向滚动、页面本身不横向溢出；打印时不裁切；图里没有外链、`<script>` 或外部图片
- 源码里搜不到 `<script src`、`<link rel="stylesheet"`、`url(http`
- 体积在 200 KB 以内（内联图片另算）；超出说明该裁组件或压图片

### 6. SEO 基线

模板已经输出 SEO 需要的 head 元素（viewport、`<title>`、description、`lang`），Lighthouse SEO 一项应保持 100；数据侧按这张表写：

| 字段 | 要求 |
| --- | --- |
| `title` | 必填。一句话说清页面是什么，≤30 汉字（≈60 字母，schema 限 60 字符）；同时输出为 `<title>` 和正文 h1 |
| `description` | 必填，schema 限 40–160 字符。写「对象 + 结论」，70–90 汉字（英文 120–155 字符），不复述 title；输出为 meta description 与 og:description |
| `lang` | 中文页可省略（默认 `zh-CN`）；其它语言必须写，如 `en`、`zh-TW` |
| `image.alt` | 必填，一句话描述图里是什么（schema 已要求）；空 alt 会让 SEO 与无障碍同时扣分 |

- 模板固定输出 `og:type/title/description`、`twitter:card` 和内联 SVG favicon；没有外链，发布后控制台不会有 favicon 404
- 不输出 canonical 与 JSON-LD：单文件产物没有固定 URL，也没有稳定的发布日期；要进搜索引擎索引时由发布方在站点侧补
- 链接只来自 `card.links` 和自动目录，label 必填；不要写「点击这里」这类无描述文字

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
| `formula` | `tex`、`caption` | TeX 构建期排成内联 SVG；支持 mhchem 与 physics 风格宏，见「公式」 |
| `diagram` | `source`（Mermaid 文本）、`caption` | 构建期用 pele 渲染成内联 SVG；颜色跟主题，见「图（Mermaid）」 |
| `compare` | `options`：`name`、`summary`、`pros`、`cons`、`bestFor`；`verdict` | 2–4 个方案并排，结论自动落在下方 |
| `stats` | `items`：`label`、`value`、`note` | 1–4 个关键数字；`value` 是字符串，可写「4.2 万」「≤ 120 ms」 |
| `timeline` | `items`：`time`、`title`、`text` | 时间倒序或正序由数据决定 |
| `steps` | `items`：`title`、`text` | 自动编号 |
| `divider` | 无 | |
| `toc` | 页面级 `page.toc`：`title`、`depth` 2/3 | 自动目录，不是块；滚动高亮；宽屏时挂在正文左侧留白里（正文保持居中），窄屏折叠 |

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

`formula` 块只接收 TeX，渲染器在构建期用 MathJax 排成内联 SVG：产物不带数学字体、不加载脚本，断网可看，打印正常。宽公式横向滚动，打印时缩到页宽。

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

## 图（Mermaid）

`diagram` 块只接收 Mermaid 文本，渲染器在构建期用 pele 排成内联 SVG：产物不带脚本、不带字体、不发外部请求，颜色取自主题 token，亮暗与打印自动跟随。

```json
{"type": "diagram", "source": "flowchart TD\n  A[请求] --> B{校验}\n  B -->|通过| C[渲染]", "caption": "构建流程"}
```

- 推荐类型：flowchart、sequence、class、state、ER、gantt、pie、mindmap、timeline、xychart。pele 另支持 journey、kanban、radar、quadrant、requirement、git、packet、sankey、treemap 等；没用过的类型先渲染看一眼再交付
- 语法目标是 Mermaid 12.1，不是 mermaid.js 全兼容。解析失败会让构建失败，报错定位到 `/blocks/<i>/source` 并带行号与 `^` 指示符，把原文回给模型改写
- 节点标签写完整短语，超宽自动换行；省略号禁用，要手动换行写 `<br/>`。标签不解析 markdown（`**加粗**` 原样显示），也不排 `$...$` 公式——公式单独用 `formula` 块
- 链接与图片在渲染时关闭：`click` 不生成 `<a>`，`@{ img: ... }` 不生成 `<image>`，防止模型借图把外部资源带进单文件页面
- 宽度上限 760px（与 chart 同宽）。自然宽度超过 560px 的图在手机上是框内横向滚动，不缩到看不清；打印时释放宽度、缩到页宽
- 每张图约 2–10 KB。图多时拆成两张小图，不要一张塞满；节点只放一个短语，长路径或长标识符会撑宽整张图
- 独立 `.mmd` 文件、终端文本图或要换主题，用 `gen-diagrams` 技能；本技能只负责页面里的图

## 组件列表页

`assets/gallery/` 下的预览页按主题命名：`theme-emerald.html`（默认）、`theme-golden.html`、`theme-orbit.html`。同一份数据各生成一份，内容相同，只差 token。浏览器直接打开即可，改组件或 token 前后用它对比最直观。

它们和正式页面走同一条管线，workspace 指向 `assets/scaffold`，所以不会出现「文档说一套、实际样式另一套」：

```bash
for theme in theme-golden theme-orbit theme-emerald; do
  node <本技能目录>/tools/render.mjs <本技能目录>/assets/scaffold \
    --data <本技能目录>/assets/gallery/data.json \
    --theme "$theme" \
    --out "<本技能目录>/assets/gallery/$theme.html"
done
rm -f <本技能目录>/assets/gallery/theme-*.json   # 渲染附带的 JSON 与 gallery/data.json 相同，不保留
```

新增或修改组件后，同步更新 `assets/gallery/data.json` 并重新生成全部预览；漏了就会在列表里缺项。新增主题时补一份 `theme-<name>.html`，并把它加进上面的循环。

## 常见页面骨架

调研类页面占多数，按「结论在前、数据在中、行动在后」组织，别把结论埋到最后一节。

**方案 / 工具对比**：`text`（lead，一句说明调研范围）→ `callout`（结论先行）→ `stats`（关键数字）→ `compare`（2–4 个方案的优缺点）→ `table`（逐维度对比）→ `steps`（验证或落地路径）

**概念对比学习**：`table`（熟悉的概念 → 新概念 → 差异）→ 每个概念一节 `heading` + `text` → `compare`（何时用哪个，没有优缺点时只用 `summary` 与 `bestFor`）→ `steps`（练习顺序）

两种骨架都来自实际页面；结构可增删，但先给结论这条不要改。章节多（≥4 个 h2）时在数据顶层加 `toc`，桌面会自动出现左栏目录。

## 文案（去 AI 味）

页面是给人读的报告，不是宣传稿。AI 味来自空泛评价、模板结构、匀速节奏；换同义词没用，删字、补事实、换主语才有用。判断看密度，不看单次命中。标题、列表、表格、被动语态属于报告体裁，不要为了「像人」写成散文。

硬配额表、正向规则、各字段写法、Before/After 示例都在 `references/anti-ai-writing.md`，配额只维护那一份。动笔前读一遍，写完 `data.json` 按文末「交付前自检」过一遍再渲染。最常触发的三条：

- 首句给对象与结论，不铺「在当今」「随着……」的背景
- 评价换成可验证信息：「快」→「P99 96 ms」
- 具体信息只能来自用户材料或可核实来源；缺就省略或标「待确认」

## 扩展组件

新增一个组件要改四处，渲染器不动：

1. `page.schema.json`：在 `$defs` 加分支，并加进 `Block.oneOf`
2. `components/b-<type>.eta`：写模板，模型数据一律走 `<%= %>`（自动转义）
3. `theme.css`：加样式
4. `assets/gallery/data.json`：加一个实例，重新生成组件列表页

规则：模板只做固定结构与插值，不接收模型给的 HTML 片段；需要新的图表类型才动 `tools/charts.mjs`，需要新的物理宏才动 `tools/math.mjs`（所有项目共用，改动要谨慎）。

## 安全边界

- 模板里模型数据**只用** `<%= %>`；`<%~ %>` 只用于 `theme.css`、charts 与 diagrams 生成的 SVG——这三者都由你掌控
- `Href` 已限制协议（http/https/mailto/#/相对路径），`ImageSrc` 限制字符集；不要为了「支持更多链接」放宽成任意字符串
- 不给模型任何字段用于注入原始 HTML、脚本或样式
- 不引入 CDN；除 `toc-script.eta` 外不新增运行时 JS：单文件承诺一旦破了，离线和分发都失去意义
- 公式的 TeX 也按不可信输入对待：MathJax 不加载能注入属性的 TeX 扩展，渲染结果只是 SVG 路径与 MathML
- Mermaid 图源同样不可信：pele 转义标签文本，链接与图片关闭；`tools/diagrams.mjs` 渲染后再扫一遍，SVG 里出现外部 URL、`<script>` 或 `javascript:` 直接让构建失败

## 设计取舍（默认不做，别自行加）

- **不做 markdown 富文本、不做行内公式解析**：解析 + 净化是新的攻击面。需要强调就把内容拆成多个块，公式用 `formula` 块
- **不做标签页、阅读进度条**：先确认用户真的需要，再作为扩展组件加。目录已经有 `toc`，不要另写一套
- **不做运行时主题切换**：主题只在构建期由 `--theme` 决定，产物里没有切换按钮、`data-theme` 或第二份样式
- **图表只有三种、单系列**：多系列或时间轴请换专用图表库，不要把这套 SVG 生成器写成半成品图表框架
- **不做运行时 Mermaid、不做图交互**：不内联 mermaid.js，也不给图加缩放、平移、节点点击。静态 SVG 就是最终形态；需要交互时这不是本技能的页面类型
- **不内置 mermaid-cli**：pele 不支持的语法直接报错，让模型换一种图类型；确实要别的图类型，先用 `gen-diagrams` 技能出 SVG，再当 `image` 内联进来
- **调研页不加雷达图 / 矩阵图**：`compare` + `table` 表达优缺点更清楚，这类图可读性差、打印也糟
- **多页站点**：同一套组件，每个页面一个 data 文件，循环调用 `render.mjs` 即可；不要在模板里做路由
