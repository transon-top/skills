---
name: gen-html
argument-hint: '[数据文件 / 页面需求] [--out <file>] [--theme <theme>]'
description: 生成单文件静态 HTML 报告页：模型只写 JSON，技能用固定 Eta 模板和 schema 白名单渲染成自包含页面（CSS 内联、构建期 SVG，零外链、零运行时依赖）。用于静态报告、说明页、数据页、学习笔记、技术博客、技术史、科普、落地页、调研/对比报告（工具选型、方案优缺点、知识对比），需要 TeX 公式（数学/化学/物理）、Mermaid 图（流程图/时序图/ER/时间线/思维导图）、函数曲线图（y=f(x)，gnuplot 采样）、电路图（串并联/交流/电表，CircuiTikZ 渲染）、教材式受力/滑轮/弹簧图（TikZ 渲染）、复杂物理矢量图（受力/光路/电磁场，Asymptote 渲染），或要让模型输出稳定变成可发布页面、避免模型直接写 HTML 导致结构飘/样式乱/体积大，或页面文案空泛读起来像 AI 写的场合，或要打印/导出成 A4 纸质文档风格 PDF。
---

# Gen HTML

模型只产出 JSON：schema 校验通过后，Eta 模板把它渲染成**自包含页**——CSS、图片、图表、图与公式全部在构建期内联，零外链；运行时 JS 只有目录高亮/推挤抽屉与打印页眉/站点徽标取域名两段固定脚本（徽标仅 HTTP(S) 显示，file:// 单文件查看隐藏）。每次渲染产出 HTML 和同名 `.json`（校验快照，图片保留原始路径）。schema、模板、样式都在技能自带 `assets/scaffold/` 里，直接拿来用，不复制、不初始化。

看组件与当前样式：打开 `assets/gallery/theme-throughline.html`（默认主题；同目录另有 `theme-forest.html`、`theme-blue.html`，同一份内容换主题与版式）。

## 何时用 / 何时不用

**用**：报告、说明、学习笔记、数据展示等静态页面；模型负责内容、页面结构必须固定；产物要双击可开、可直接发出去或丢上静态站。

**不用**：页面加载后 agent 还要继续改 UI（那是运行时生成 UI，考虑 A2UI）；需要表单、复杂交互、图表联动（用前端框架或图表库）。默认不写业务脚本；开启 `toc` 时附带约 240 行固定脚本（高亮、脊柱与推挤抽屉），打印页眉附带一段固定小脚本读取当前域名，其余交互要自己评估是否值得。

## 只写 JSON

结构由组件模板定（`assets/scaffold/components/`，白名单），数据由 `page.schema.json` 校验，样式由主题 token 定，三层互不越界。模型只写 `data.json`；长文严格模式多一份中间产物 `outline.json`（见工作流），HTML、模板与样式都由技能生成，输出才稳定、可批量复用。分层理由与安全边界见 `references/maintaining.md`。

## 安装与检测

渲染前先查构建依赖。全部通过就直接渲染，不要读 `references/install/`；缺了只读对应的那一份。

基础依赖（所有页面）：

```bash
node --version                                  # 需要 v24 或更高
cd <本技能目录>/tools && npm ls --depth=0
```

`npm ls` 输出里没有 `missing` / `UNMET DEPENDENCY` 才算依赖齐全。首次安装或依赖不全时跑 `cd <本技能目录>/tools && npm install`；仍失败读 `references/install/node.md`。

按页面用到的块追加检查：

| 块 | 检测 | 缺失时读 |
| --- | --- | --- |
| `plot` | `gnuplot --version` | `references/install/gnuplot.md` |
| `tikz` | `latex --version`、`dvisvgm --version`、`kpsewhich circuitikz.sty` | `references/install/tex.md` |
| `asy` | `asy --version`、`latex --version`、`dvisvgm --version` | `references/install/asymptote.md` |

页面不含某个块就不查、不装对应工具。`formula`、`diagram`、`chart` 只依赖基础 npm 包。

## 工作流

### 1. 判体裁

读 `references/genres.md`，用一个问句判家族：读者挂着的问句是「选哪个 / 怎么学会 / 后来呢」。产出 `family`、`genre`、`promise` 三项。判断型与学习型的骨架见 `references/content-design.md`；叙事型与 `tutorial` 只读 `genres.md` 索引里命中的那一份节拍表。

完成标准：三项写定；`promise` 以「能说出 / 能判断 / 能复述 / 能做出」开头。

### 2. 定节拍与块计划

按节拍表给每一拍写 `purpose`（读者的反应）和主块。块怎么排按 `references/page-grammar.md`：语用表、节奏常量、相邻规则。超过 2000 字先把 `outline.json` 落盘（契约见 `genres.md`），再逐拍写 blocks；800–2000 字只落 `beats`。

完成标准：每拍主块在 schema 里；相邻同型块不超限；块计划定稿后，写文案阶段不增删块。

### 3. 写 data.json

模型输出必须满足 `assets/scaffold/page.schema.json`（或用 `--schema` 传入的那份）。文案按 `references/anti-ai-writing.md` 管句级；schema 只保证结构，不保证可读。页面用到 `text.notes`、`formula`、`diagram`、`flow`、`toc`、`plot`、`tikz`、`asy` 时，先读「组件目录」选块表指向的 reference，再写那个块。

数据文件放哪都行；`image.src` 的相对路径按 data.json 所在目录解析。

关键字段按这张表写：

| 字段 | 约束 |
| --- | --- |
| `title` | 必填，schema ≤60 字符；同时输出为 `<title>` 和正文 h1 |
| `description` | 必填，schema 40–160 字符；同时输出为 meta description 与 og:description |
| `layout` | 可省略（默认报告页）。落地页写 `"landing"`，启用大区块外壳与落地页专属块；报告页用了会被 schema 拒绝 |
| `header` | 仅 `layout: "landing"`，可选：`brand` 必填，`href`、`nav`（≤4 条页内链接）、`cta` 可选；渲染成吸顶页头，外观随主题 |
| `hero` | 仅 `layout: "landing"` 必填：`cta`（唯一主按钮）、`secondary`（可选文字链）、`proof`、`width` |
| `subtitle` | 落地页必填，渲染在 h1 下；报告页可选 |
| `meta` | 可选，≤6 组 `{label, value}`；`label` 写字段名（日期、团队、密级），`value` 写具体值，标题下按「标签 / 值」两行排列。落地页不输出 meta |
| `lang` | 中文页可省略（默认 `zh-CN`）；其它语言必须写，如 `en`、`zh-TW` |
| `image.alt` | 必填，一句话描述图里是什么（schema 已要求） |

模板固定输出 og:type/title/description、og:site_name（默认 `labs.ggbun.com`，可用 `siteName` 覆盖）、twitter:card、随主题换图、并在支持的浏览器里跟随系统深浅色的内联 SVG favicon，以及隐藏的来源标记 `html-created`（数据文件创建日）与 `html-updated`（本次渲染日）；页面没有外链，发布后控制台不会有 favicon 404，Lighthouse SEO 一项应保持 100。页面没有固定 URL，也没有稳定的发布日期，所以不输出 canonical 与 JSON-LD；要进搜索引擎索引时由发布方在站点侧补。链接只来自 `card.links` 和自动目录，协议限 http/https/mailto/#/相对路径，label 写清点开是什么。

接线方式按场景选：

- 模型在外部：把 schema 作为 structured output / tool 的输入 schema，或直接贴进 prompt
- 模型就是当前会话：直接写 `data.json`，写完立刻跑渲染

校验失败时把 `render.mjs` 的报错原文回给模型重试一次。报错已定位到 `/blocks/<i>`，能直接指出是哪个块、哪个字段。

### 4. 编排检查

```bash
node <本技能目录>/tools/lint.mjs <data.json> --genre=<narrative|report>
```

`--genre` 填家族：叙事型用 `narrative`，判断型与学习型用 `report`；也接受 `tech-blog` 等具体叙事体裁名。`layout: "landing"` 的页面自动按落地页规则检查（section 数、proof、cta 位置、嵌套 heading、连续同侧重心的视觉平衡），不受 `--genre` 影响。有 warn 即退出 1，视为生成失败；按 `/blocks/<i>` 定点修，不重写整页。规则与修法见 `page-grammar.md` 的「结构检查」与 `genres/landing.md`。

完成标准：退出码 0。info 项按提示确认或调整。

### 5. 渲染

```bash
node <本技能目录>/tools/render.mjs --data <file> [--out <file>] [--theme <name|file>] [--schema <file>]
```

依赖按「安装与检测」先查：基础 npm 依赖齐全，页面用到的 `plot` / `tikz` / `asy` 工具都在，就直接渲染；缺了才读对应的安装文档。

默认用技能自带 `assets/scaffold/` 的 schema、模板与样式，不需要复制 scaffold 或初始化工作区。`--out` 省略时写 `<data 所在目录>/<data 名>.html`，同名 `.json` 跟 HTML 放同一目录；`.json` 就是源数据文件本身时跳过，不改动源文件。给了 `<workspace>` 时默认写 `<workspace>/page.html`。退出码 0 即渲染完成。

`--theme`：选 `assets/scaffold/themes/<name>.css`（名字可带可不带 `.css`），也可给文件路径；省略时用 `theme-throughline`。主题是构建期选择，产物里没有切换脚本。用户用自然语言说主题时（如「用森林绿主题」），按这张表换成文件名再传，不要把描述原样传进去：

| 用户说法（示例） | `--theme` |
| --- | --- |
| 贯穿、线条、版式、大胆、社论、throughline | `theme-throughline`（默认） |
| 森林绿、苔原、温室、苔绿、墨黑、深色、黑底绿、emerald、翡翠 | `theme-forest` |
| 蓝、蓝海、晴海、蓝天、天空、像素、blue、sky | `theme-blue` |

三套基础主题：`theme-throughline`（默认）同时改版式——带框块去掉间距、紧贴共享一条边线（stats 与 compare 的并列框格同样无缝拼接），分节线与页眉页脚线从内容列左缘贯穿到视口右缘，目录右侧有一条贯穿视口高度的竖线，当前小节用强调色块和高亮刻度标出；`theme-forest` 保持原有版式；`theme-blue` 也是 token 加屏幕装饰——蓝天纸面、白色面板、墨边与错位硬阴影、等宽标题，页眉页脚用像素横条，深色是夜海配色。描述对不上任何一套时，选最接近的并在交付时说明；不要为一次需求新建主题，除非用户要求。新增主题时把这一行补上。

`layout: "landing"` 时渲染器自动改用 `assets/landing/page.schema.json`，额外拼接 `assets/landing/landing.css`，并从 `assets/landing/components/` 加载落地页模板；报告页的 schema、模板与产物都不含落地页内容。落地页沿用主题 token，section 边框、hero、CTA、页头骨架与竖线由这份样式提供；页头外观（横线、圆角像素卡、透明模糊）在落地页主题文件里。通用块模板仍共用 `assets/scaffold/components/`；渲染器预加载两个模板目录，include 可跨目录解析。

渲染器另外做三件事：

- 本地图片按 data.json 所在目录的路径读入并 base64 内联；限制在白名单扩展名内、单张 ≤ 2 MB，且不许越出该目录（防止模型借页面把本机文件带出去）
- 扫描产物里的 `<script src>`、`<link rel="stylesheet">`、`url(http`，发现外链就告警
- 打印产物大小与块数

### 6. 完成校验

- 体裁：按 `references/genres.md` 的「判定失败的表现」过；`promise` 能复述
- 落地页：按 `references/genres/landing.md` 的节拍与硬规则过；桌面、手机、打印各看一眼，竖线与 section 边框只在屏幕出现
- 编排：`tools/lint.mjs` 退出码 0
- 内容：按 `references/content-design.md` 的「交付前自检」过：体裁唯一、主排序唯一、标题串联、首屏结论、每节自包含
- 文案：按 `references/anti-ai-writing.md` 的「交付前自检」逐条过，硬配额零命中；标题逐个对照模板词清单
- 交付 HTML + 同名 JSON 两份
- 浏览器打开产物：亮色、暗色（`prefers-color-scheme`）、手机宽度、打印预览各看一眼；手机上图表可横向滚动，打印版式见「打印」一节
- 换过主题时：链接、目录高亮、图表在亮暗两种模式下都仍然可读（主题 token 已按对比度配好，新主题要自己验）
- 用了 `text.notes` / `formula` / `diagram` / `flow` / `toc`：按 `references/blocks.md` 各节的「验收」过
- 用了 `plot`：按 `references/plotting.md`「操作流程」第 5 步的验收过
- 用了 `tikz`：按 `references/tikz.md`「验收」过
- 用了 `asy`：按 `references/asymptote.md`「准确性与验收」过
- 源码里搜不到 `<script src`、`<link rel="stylesheet"`、`url(http`
- 体积在 200 KB 以内（内联图片另算）；超出说明该裁组件或压图片

## 打印

页面自带打印样式，屏幕效果不受影响。浏览器「打印 → 另存为 PDF」直接得到 A4 纸质文档版式：衬线正文、白纸黑字、首行缩进、三线表、图题居中、页脚「第 X 页 / 共 Y 页」。纸面不沿用屏幕主题的配色、卡片底色与圆角；图表与 flow 改用高对比打印色板，callout 用淡色。

- 每页顶部页眉：左侧标题、中间当前访问域名（本地 `file://` 打开时为空）、右侧日期（取 meta 日期，缺省构建日期；只到日）
- 用 Chrome / Edge 打印并另存 PDF；`@page` 边距框只有 Chromium 131+ 会渲染，页码与页眉才有。Firefox、Safari 版式正确，但没有页码和页眉
- 打印对话框里关掉「页眉和页脚」，否则浏览器自带页眉会和我们这行挤在同一条页边距
- 图表与 flow 在纸上保留彩色，但换成高对比打印色板；callout 保留淡色底与彩色边线；正文仍黑白，深色主题只属于屏幕
- 长代码在纸上自动换行；图与卡片尽量整块分页，长表可跨页且表头重复

## 定制（可选）

默认管线直接用 `assets/scaffold`，多数页面不需要改。要收窄数据契约或换配色，复制单个文件、用参数传入：

- 收窄 schema：复制 `assets/scaffold/page.schema.json`，从 `$defs.Block.oneOf` 删掉不用的分支和只被这些分支引用的 `$defs`（如 `Href`、`ImageSrc`），`additionalProperties` 保持 `false`，用 `--schema <file>` 传入。schema 越窄，模型越不容易乱造字段
- 落地页：默认契约是 `assets/landing/page.schema.json`，样式是 `assets/landing/landing.css`，与报告页分开维护；模板共用 `assets/scaffold/components/`
- 换主题：复制 `assets/scaffold/themes/theme-<name>.css` 改 token，用 `--theme <file>` 传入。组件样式与固定 code 色板（Ayu）在 `theme.css`，颜色一律走 token。落地页的框线、节标记、面板另成文件 `assets/landing/themes/theme-<name>.css`（按主题文件同名），只在落地页拼接；不给就走中性留白版式
- 改组件模板、加组件、重建 gallery：见 `references/maintaining.md`

## 组件目录

高级块（`formula`、`diagram`、`flow`、`toc`、`plot`、`tikz`、`asy`）的完整字段规则与验收收在 references：先按场景选块，再读「细节」列的文件。

| 场景 | 块 | 细节 |
| --- | --- | --- |
| 连续曲线 y=f(x)、坐标系、多条曲线对比（表达式 + 定义域） | `plot` | `references/plotting.md` |
| 柱状图、折线图、饼图、散点/实验数据（有限个 `(label, value)`） | `chart` | — |
| 电路：串并联、交流、电池/电阻/电容/电感/二极管/三极管、电表测量 | `tikz`（CircuiTikZ） | `references/tikz.md` |
| 教材式二维受力：斜面、滑轮、绳索、弹簧、正交分解、速度/加速度矢量 | `tikz` | `references/tikz.md` |
| 复杂矢量图：程序算坐标、3D、场线、光路交点、几何断言 | `asy` | `references/asymptote.md` |
| 流程图、时序图、关系图（ER）、时间线、思维导图（节点 + 箭头） | `diagram` | `references/blocks.md` |
| 照片、截图、外部生成的位图 | `image` | — |
| 阶段卡行内并排、行间下箭头 | `flow` | `references/blocks.md` |
| TeX 公式，不画图 | `formula` | `references/blocks.md` |
| ≥4 个 h2，要自动目录 | `toc` | `references/blocks.md` |
| 引用来源、批注、边注（正文里的一条说明或出处） | `text.notes` | `references/blocks.md` |

组件字段：

| type | 关键字段 | 说明 |
| --- | --- | --- |
| `heading` | `text`、`level` 2–6 | 页面标题用 h1，正文最多到 h6 |
| `text` | `text`、`lead`、`notes` | 纯文本，不解析 markdown；`notes` 可选 1–3 条批注，桌面挂右侧留白，窄屏与打印落段后 |
| `list` | `items`、`ordered` | |
| `table` | `head`、`rows`、`caption`、`index` | 每行单元格数需与表头一致，渲染器不补位；序号（A/B、1/2）单独成第一列，设 `index: true` 后该列自动收窄，不写进内容格 |
| `card` | `title`、`text`、`blocks`、`links` | `blocks` 可嵌套任意组件，最多 12 个 |
| `code` | `code`、`language`、`filename` | 构建期语法高亮（bash、css、diff、go、java、js/ts、json、markdown、python、rust、sql、html/xml、yaml）；未注册语言按纯文本转义，颜色跟随明暗主题 |
| `callout` | `tone`、`title`、`text` | `tone`：info / warn / danger / success |
| `image` | `src`、`alt`、`caption` | 本地路径或 http(s)，本地会被内联 |
| `chart` | `kind`、`data`、`title`、`note` | `kind`：bar / line / pie；单系列，1–12 项，值 ≥ 0 |
| `plot` | `series`（`expr`、`label`、`tex`）、`xmin`、`xmax`、`ymin`/`ymax`、`xlabel`/`ylabel`、`axes`、`samples` | gnuplot 构建期采样成内联 SVG |
| `tikz` | `source`、`title`、`caption` | TikZ / CircuiTikZ 正文（不含 preamble），构建期渲染成内联 SVG |
| `asy` | `source`、`title`、`caption` | Asymptote 构建期渲染成内联 SVG |
| `formula` | `tex`、`caption` | TeX 构建期排成内联 SVG |
| `diagram` | `source`（Mermaid 文本）、`caption` | 构建期用 pele 渲染成内联 SVG |
| `compare` | `options`：`name`、`summary`、`pros`、`cons`、`bestFor`；`verdict` | 2–3 个方案并排，结论自动落在下方；超过 3 个方案改用 `table` |
| `stats` | `items`：`label`、`value`、`note` | 1–4 个关键数字；`value` 是字符串，可写「4.2 万」「≤ 120 ms」 |
| `timeline` | `items`：`time`、`title`、`text` | 时间倒序或正序由数据决定 |
| `steps` | `items`：`title`、`text` | 自动编号，编号方块之间有连接线 |
| `todo` | `items`：`text`、`done`；`title`、`caption` | 待办清单；`done` 打勾划线，标题行显示完成数 |
| `flow` | `title`、`rows`：每行 1–4 个 `{title, points}`，`caption` | 阶段流程卡 |
| `divider` | 无 | |
| `toc` | 页面级 `page.toc`：`title` | 页面级，不是块；收录标题 H1 与正文 H2–H6，层级固定全收，不可配置 |

### 落地页组件（仅 `layout: "landing"`）

这些块不属于报告页；schema 的 `LandingBlock` 只在落地页顶层的 `blocks` 里放行，通用块必须收进 `section.blocks`。

| type | 关键字段 | 说明 |
| --- | --- | --- |
| `section` | `title`、`lead`、`width`、`layout`、`aside`、`blocks`、`id` | 一个主张一节；`layout` 为 `stack`（默认）/`split`/`flip`/`center`，`split`/`flip` 必带视觉 `aside`；`blocks` 放通用块，1–12 个 |
| `proof` | `items`：`label` / `value` / `note` | 证据条，恰好 3 项；贴齐左右竖线 |
| `logos` | `title`、`items`：`src` / `alt` | 客户 logo 墙，2–8 枚，贴齐左右竖线；`src` 按图片规则内联，没有真实 logo 就删掉这一块 |
| `quote` | `text`、`author`、`role`、`source` | 客户证言；`source` 是 `{label, href}`，没有真实出处就不要写 |
| `faq` | `title`、`lead`、`items`：`q` / `a` | 异议，4–6 条 |
| `cta` | `title`、`text`、`action`、`note` | 收尾动作，只能一个且在最后一个块 |
| 页面 `header` | `brand`、`logo`、`logoOnly`、`href`、`nav`、`cta` | 可选页头。`logo` 是可选品牌图标，按图片规则内联，并同时用作 favicon；省略用主题 logo。`logoOnly: true` 只显示图标，`brand` 只作无障碍名（需同时给 `logo`）。页头打印时隐藏 |
| 页面 `hero` | `cta`、`secondary`、`proof`、`width`、`media` | 首屏；`cta` 唯一主按钮，`secondary` 可选文字链；无 `media` 时居中，有媒体时文左图右 |

`width` 取 640–1600，默认 1120，控制该节内容宽度；外框左右各加 24px 给竖线。整页通常统一宽度，竖线才能连续。字段与节拍见 `references/genres/landing.md`。

品牌主视觉用 `section` 的 `"layout": "center"` 放一张 `image`，`title`/`lead` 可省；它不是独立页面模式，页面仍是常规落地页。

`footer` 可写字符串，也可写 `{ "text": "© 2026 Brand. All rights reserved.", "links": [{"label": "联系我 · transon", "href": "mailto:…"}], "note": "蜀ICP备…号-1" }`；结构化页脚排成居中的版权行、链接行与小字注记，适合放版权、联系方式和备案号。

## 维护技能本身

改组件、主题、gallery 预览、安全边界或设计取舍，见 `references/maintaining.md`。生成页面时不需要读。
