# 维护 gen-html

改组件、主题、预览页或安全边界时读；生成页面时不需要。

## 组件列表页

`assets/gallery/` 下的预览页按主题命名：`theme-throughline.html`（默认）、`theme-forest.html`、`theme-blue.html`。同一份数据各生成一份，内容相同，只差 token 与版式。改组件或 token 前后打开对比最直观。

它们和正式页面走同一条管线，workspace 指向 `assets/scaffold`，所以不会出现「文档说一套、实际样式另一套」：

```bash
for theme in theme-throughline theme-forest theme-blue; do
  node <本技能目录>/tools/render.mjs <本技能目录>/assets/scaffold \
    --data <本技能目录>/assets/gallery/data.json \
    --theme "$theme" \
    --out "<本技能目录>/assets/gallery/$theme.html"
done
rm -f <本技能目录>/assets/gallery/theme-*.json   # 渲染附带的 JSON 与 gallery/data.json 相同，不保留
```

新增或修改组件后，同步更新 `assets/gallery/data.json` 并重新生成全部预览；漏了就会在列表里缺项。新增主题时补一份 `theme-<name>.html`，并把它加进上面的循环。

案例页同样走这条管线，数据来自 scaffold 与 landing 的体裁示例；改完案例或模板后重新生成：

```bash
node <本技能目录>/tools/render.mjs <本技能目录>/assets/scaffold \
  --data <本技能目录>/assets/scaffold/sample-research.json \
  --out <本技能目录>/assets/gallery/case-research.html
node <本技能目录>/tools/render.mjs <本技能目录>/assets/scaffold \
  --data <本技能目录>/assets/scaffold/sample-study-notes.json \
  --out <本技能目录>/assets/gallery/case-study-notes.html
# 落地页不传 workspace：图片按 data.json 所在目录解析，模板仍默认走 scaffold。
node <本技能目录>/tools/render.mjs \
  --data <本技能目录>/assets/landing/sample.json \
  --out <本技能目录>/assets/gallery/case-landing.html
for theme in theme-forest theme-blue; do
  node <本技能目录>/tools/render.mjs \
    --data <本技能目录>/assets/landing/sample.json \
    --theme "$theme" \
    --out "<本技能目录>/assets/gallery/case-landing-${theme#theme-}.html"
done
rm -f <本技能目录>/assets/gallery/case-*.json
```

案例页默认用贯穿主题；落地页另出 `case-landing-forest.html` 与 `case-landing-blue.html`，同一份 sample 换主题，方便横向对比。落地页案例自动使用 landing schema、模板与样式。组件列表页的「内容设计案例」卡片链接到它们。

`assets/gallery/*.html` 入库，重新生成后 diff 应只有预期改动（`html-updated` 每次重建都会变，属正常）；这也是模板改动的回归检查。gallery 含 `plot`、`tikz` 与 `asy` 示例，构建机需要 gnuplot，以及 asy、latex、dvisvgm、circuitikz。

## 主题

主题文件分两段：颜色/字体 token，以及可选的版式与装饰覆盖。渲染时主题文件先于 `theme.css` 拼接，所以覆盖组件样式只有两条路：只写 `theme.css` 没声明过的属性（追加），或用更具体的选择器（`theme-throughline.css` 用 `.layout ...` 覆盖固定圆角）。新增装饰用新伪元素或新选择器，不受拼接顺序影响。

版式 token 在 `theme.css` 里以 inline fallback 使用，旧主题不写也有当前效果：

| token | 默认 | 作用 |
| --- | --- | --- |
| `--block-gap` | `28px` | 带框块的上下间距；设 `0` 时相邻框架紧贴并共享一条边线 |
| `--frame` | `var(--line)` | 框架描边颜色 |
| `--frame-w` | `1px` | 框架描边宽度；紧贴时也决定共享边线的重叠量 |

`text.notes` 的右侧留白按 `--maxw` 和 1360px 断点算（与目录同一断点）。主题改 `--maxw` 时要同步验证批注仍落在视口右侧留白内，必要时调整 `theme.css` 里的断点与宽度公式。

新增主题至少给一套亮色 token 和 `@media screen and (prefers-color-scheme: dark)` 里的暗色 token；打印色板钉在 `theme.css` 的 `@media print`，主题不要碰。贯穿式全幅线条、目录竖线这类屏幕装饰放在主题文件的 `@media screen` 内，纸面不生效。

落地页的版式也归主题，但单独成文件：`assets/landing/themes/theme-<name>.css`，按主题文件同名匹配，只在 `layout = landing` 时拼接（报告页不加载，产物里没有无效的 `.layout-landing` 规则）。`landing.css` 只给中性骨架（section 宽度、节奏、居中，页头吸顶与断行，锚点落位），框线、节标记、面板与页头外观写在落地页主题文件里。贯穿主题把 section 画成全幅横线加左右竖线，页头沿用同样的左右竖线与底线；森林不用线（留白分节，首屏一层强调色光晕），页头是半透明模糊底、无框线；蓝海让正文各节直接浮在海面上、hero 底部压像素浪纹收边，页头是一张墨边圆角白面板、硬阴影，只有收尾 CTA 是一张墨边白面板；新主题不给落地页文件时，落地页就是无框线的留白版式，页头用中性骨架。

主题 logo 在 `components/logo.eta`，只在页面没有 `header.logo` 时用作 favicon（不进页面正文）；给了 `header.logo` 时，它内联进页头并同时用作 favicon。按 `--theme` 文件名（去掉 `theme-` 前缀）选图：贯穿线是左下、右上格填强调色的田字格，森林是松树与草地，蓝天是像素云与海面；不认识的主题回退贯穿线。`tools/render.mjs` 从主题 CSS 解析 token，把图案用到的 `var(--token)` 声明嵌进 SVG 自己的 `<style>`：默认亮色值，`@media (prefers-color-scheme: dark)` 下换主题的暗色值，再编码成 `data:image/svg+xml` 写进 `<link rel="icon">`（图标文档读不到页面变量，所以变量要在图标内声明）。Chromium 与 Firefox 会按系统配色切图标；Safari 等忽略图标内媒体查询的浏览器保持亮色版。新增主题时给 `logo.eta` 补一个分支，优先复用该主题已有的 token。

## 扩展组件

改技能本身时直接编辑 `assets/scaffold`——默认渲染都走它。只给自己的项目用一份定制模板时，把 `assets/scaffold` 复制成 workspace，作为 `render.mjs` 的第一个参数传入；省略时用自带 scaffold。

新增一个组件要改四处，渲染器不动：

1. `page.schema.json`：在 `$defs` 加分支，并加进 `Block.oneOf`
2. `components/b-<type>.eta`：写模板，模型数据一律走 `<%= %>`（自动转义）
3. `theme.css`：加样式
4. `assets/gallery/data.json`：加一个实例，重新生成组件列表页

落地页是独立资产，不和报告页共用契约：

- `assets/landing/page.schema.json`：落地页 schema，`title`/`subtitle`/`hero` 必填，顶层 `header`（品牌、页内导航、小动作）可选。`LandingBlock.oneOf` 定义 `section` / `proof` / `logos` / `quote` / `faq` / `cta`；`section.layout` 管 `stack`/`split`/`flip`/`center`，`split`/`flip` 用 `aside`，`center` 可放一张品牌主视觉 `image`；`section.aside` 与 `hero.media` 放视觉块；通用块通过 `$ref` 引用 `scaffold/page.schema.json` 的 `Block`，不复制定义
- `assets/landing/landing.css`：section 骨架（含 split/flip 两列与居中主视觉）、页头骨架、hero、CTA、FAQ、打印降级；页头外观、框线与节标记在主题文件里；`render.mjs` 只在 `layout: "landing"` 时拼接
- `assets/landing/themes/`：落地页版式，按主题文件同名（`theme-<name>.css`）；页头装饰也在这里；落地页渲染时拼接，报告页不加载
- `assets/landing/sample.json`：落地页回归数据，含 `logos` 块与 `logos/example-0*.svg` 占位标记、`logos/sample-logo.svg` 居中主视觉、`logos/sample-mark.svg` 页头 logo、结构化 `footer`（占位图带虚线边框，仅作 demo 用）
- `assets/landing/components/`：`landing-page.eta` 是完整页面（head、页头、hero、blocks、footer 字符串/结构化对象、打印脚本），`b-section.eta`、`b-logos.eta` 等是落地页块；`header.logo` 由 `render.mjs` 按图片规则内联（与 `image` 块同一路径校验与体积上限），省略时用主题 logo；居中品牌节可省略 `title`/`lead`，`b-section.eta` 会跳过空节头；通用块模板仍在 `scaffold/components/`
- `scaffold/components/page.eta` 保持报告页原样，不 include 任何 landing 模板；渲染器按 `layout` 直接选 `page` 或 `landing-page`，两套页面模板互不引用

`tools/render.mjs` 不再依赖 Eta 的单一 `views` 目录：它先把 scaffold 与 landing 的 `.eta` 按文件名预加载进同一个模板表，include 因此能跨两个目录解析，且不复制通用块。新增落地页块时改 `assets/landing/page.schema.json` 与 `LandingBlock.oneOf`，模板放 `assets/landing/components/`，样式写 `landing.css`。落地页的 `section.aside` 与 `hero.media` 也是块：所有构建期遍历（图、公式、图注、inline image、`hasBlockType`）都要能走进 `block.aside` 和 `page.hero.media`，否则 aside 里的图不会渲染。`logos.items` 不是块，`inlineImages` 里有单独分支内联它的 `src`。报告页的 gallery 数据装不下落地页块，回归用 landing sample 单独渲染：

```bash
node <本技能目录>/tools/render.mjs \
  --data <本技能目录>/assets/landing/sample.json \
  --out /tmp/sample-landing.html
node <本技能目录>/tools/lint.mjs <本技能目录>/assets/landing/sample.json --genre=landing
```

落地页样本自带 `logos/` 占位图（含 `sample-logo.svg` / `sample-mark.svg`），不传 workspace，否则相对图片会按 workspace 根解析而找不到文件。

`text.notes` 是 `text` 块的字段扩展，不新增块类型：匹配、编号与 ID 在 `tools/render.mjs` 的 `prepareAnnotations`，模板在 `components/b-text.eta`，版式在 `theme.css`。

组件带底色、圆角、横向滚动或固定尺寸时，还要在 `theme.css` 末尾的 `@media print` 补一条降级：去底色与圆角、`overflow: visible`、按纸宽缩放。线条与色块优先用 `border` 绘制，不要用 `background`——打印可能关闭背景图形。打印样式只写在该块里，不要动屏幕样式。

模板只做固定结构与插值，模型数据只以文本进入；需要新的图表类型才动 `tools/charts.mjs`，需要新的物理宏才动 `tools/math.mjs`（所有项目共用，改动要谨慎）。

块的对外规则（字段、行为、验收）按块分家：`references/blocks.md`（formula / diagram / flow / toc）、`references/plotting.md`、`references/tikz.md`、`references/asymptote.md`。改这些块的字段或验收时，同步对应文件。

编排规则按层分家：家族与节拍在 `references/genres.md` 与 `references/genres/`，块语用、节奏常量与 lint 修法在 `references/page-grammar.md`。新增块必须同时进 `page-grammar.md` 的语用表与 `tools/lint.mjs` 的 `VISUAL` 集合，否则它不会被当作视觉锚，节奏检查失真。

构建期渲染的块除了上面四处，还要在 `tools/` 加渲染器并在 `tools/render.mjs` 按块类型调用；`plot`、`tikz`、`asy` 是这样，`formula`、`diagram` 也是。

函数图走 `tools/plot.mjs`：gnuplot 在构建期出 SVG，表达式白名单是安全边界；图例由 `tools/math.mjs` 用 MathJax 排在 SVG 外，与 `formula` 共用字形缓存。扩展曲线样式、坐标类型或函数白名单时，先读 `references/plotting.md`，并补一个拒绝用例。gallery 的 plot 示例会顺带回归这条管线，构建机需要安装 gnuplot（见 `references/install/gnuplot.md`）。

矢量图走 `tools/asy.mjs`：Asymptote 在构建期出 SVG，标签由 LaTeX 排版、dvisvgm 转格式。Asymptote 是完整语言，安全边界是 `-safe`、`-noglobalread`、临时目录、精简环境与 SVG 标签白名单，不是表达式白名单；扩展参数、后处理或白名单前先读 `references/asymptote.md`，并补一个拒绝用例。gallery 的 asy 示例会顺带回归这条管线，构建机需要 asy、latex、dvisvgm。

电路与教材式二维力学图走 `tools/tikz.mjs`：固定 preamble（tikz + circuitikz + 常用库），模型只写 `tikzpicture` 正文；sandbox、精简环境与 SVG 消毒复用 `tools/svg-figure.mjs`。安全边界是临时目录、`shell_escape=f`、`openin_any=p`、sandbox-exec 与输出标签白名单，源码黑名单只做纵深防御。扩展 preamble 或白名单前先读 `references/tikz.md`，并补一个拒绝用例；gallery 的 tikz 示例会顺带回归，构建机需要 latex、dvisvgm、circuitikz。

## 安全边界

页面承诺**自包含**：CSS、图片、SVG、字体全部构建期内联；外链和模型注入的 HTML 进不来。运行时 JS 只有两段固定代码：`toc-script.eta` 的目录高亮与推挤抽屉，以及 `page.eta` / `landing-page.eta` 里打印页眉读取 `location.hostname` 的脚本。

- 模型数据只用 `<%= %>`，由 Eta 自动转义；`<%~ %>` 仅用于 `theme.css`、charts、diagrams 生成的 SVG——这三处由技能自身掌控
- `Href` 限协议（http/https/mailto/#/相对路径），`ImageSrc` 限字符集；要支持更多链接形态时扩这两个 `$defs`，保持白名单写法
- 模型可写的字段只承载文本，没有注入原始 HTML、脚本或样式的入口；打印页眉把标题与日期放进 `data-*`，固定脚本只把它们序列化成 CSS 字符串
- 所有资源构建期内联；运行时 JS 只有 `toc-script.eta` 与 `page.eta` / `landing-page.eta` 的打印页眉脚本，均为固定代码
- 公式的 TeX 按不可信输入处理：MathJax 不加载可注入属性的扩展，输出只有 SVG 路径与 MathML
- Mermaid 源同样不可信：pele 转义标签文本、链接与图片关闭；`tools/diagrams.mjs` 渲染后再扫 SVG，出现外部 URL、`<script>` 或 `javascript:` 就让构建失败
- 函数表达式同样不可信：`tools/plot.mjs` 先做字符与函数名双白名单，再以 `-d`、临时目录、15 秒超时运行 gnuplot；SVG 产出后再扫外部引用与脚本。没有 gnuplot safe 模式，白名单就是边界
- Asymptote 源码不可信且是完整语言：`tools/asy.mjs` 用 `-safe`、`-noglobalread`、临时目录、精简环境（HOME、shell escape 关闭、网络代理指向关闭端口）隔离；macOS 再用 `sandbox-exec` 限制 asy、TeX 与 dvisvgm 只能读写临时目录和工具链目录，网络关闭。产出 SVG 先过标签白名单，再扫脚本、事件属性与外部引用。黑名单只做纵深防御，不要把它当边界；没有 sandbox-exec 的平台只对可信来源启用 asy
- TikZ 源码同样不可信：`tools/tikz.mjs` 固定 preamble，只把模型正文作为 `body.tex` 引入临时目录，禁止 `\input`、`\write`、`\usepackage` 等文件与 preamble 入口；`tools/svg-figure.mjs` 统一提供 sandbox、精简环境与 SVG 消毒。TeX 是图灵完备语言，正则黑名单不是边界，隔离层与 asy 相同

## 设计取舍

这些决定页面的形态，要改先和用户确认，再动：

- 模型只写 JSON：Eta 模板会编译成 JS，让模型写模板等于让它在构建机上执行任意代码；让模型写 HTML 则结构和样式都不可控，输出既不稳定也没法批量复用。组件白名单、字段校验与主题 token 是这条边界的实现
- 公式用 MathJax 在构建期转成 SVG 路径，不引 KaTeX：KaTeX 的 HTML 输出要内联约 400 KB woff2 字体才能离线显示，破体积预算
- 文本字段只承载纯文本，需要强调就拆块，公式走 `formula` 块：解析和净化是新的攻击面
- 目录由 `toc` 承担；标签页、阅读进度条属于新组件，先确认需求
- 主题在构建期由 `--theme` 定死，产物里只有一份样式
- 打印不复用屏幕主题：纸面固定 A4、正文黑白、衬线字体、三线表与页脚页码；图表与 flow 用独立的打印色板（高对比、色相差大），callout 用淡色底与彩色边线。页码与页眉靠 Chromium 的 `@page` 边距框（页眉左标题、中当前域名、右日期），其它浏览器没有页码和页眉但版式不变
- 图表保持三种、单系列；多系列或时间轴是专用图表库的活
- 连续函数曲线走 `plot`（gnuplot 构建期采样），不引入运行时图表库；只开放笛卡尔坐标与线性轴
- 图是静态 SVG；需要缩放、平移、节点点击时，这页不该用本技能
- Mermaid 走 pele；不支持的语法让模型换图型，或用 `gen-diagrams` 技能出 SVG 再当 `image` 内联
- 调研页用 `compare` + `table` 表达优缺点；雷达图、矩阵图可读性差、打印也糟
- 多页站点：每页一个 data 文件，循环调用 `render.mjs`；模板不做路由
