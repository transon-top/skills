# 区块：formula / diagram / flow / toc

`SKILL.md` 组件目录的补充：这四个块的完整规则与验收。`plot` 见 `plotting.md`，`tikz` 见 `tikz.md`，`asy` 见 `asymptote.md`。

## formula（TeX 公式）

`formula` 块只接收 TeX，渲染器在构建期用 MathJax 排成内联 SVG：产物不带数学字体、不加载脚本，断网可看；颜色随正文，亮暗一致。宽公式横向滚动、手机不撑破页面，打印时缩到页宽、不裁切。

依赖安装：MathJax（npm 包 `mathjax` 与 `@mathjax/mathjax-mhchem-font-extension`）随 `cd <本技能目录>/tools && npm install` 一次装好，macOS / Linux / Windows 命令相同；`npm install` 需要 Node.js 24+（见 `tools/.node-version`，<https://nodejs.org/en/download>）。MathJax 官方站点：<https://www.mathjax.org/>。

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

验收：亮色、暗色、手机、打印各看一眼，公式都完整可读；宽公式横向滚动、不撑破页面；源码里没有数学字体与脚本外链；屏幕阅读器能读到 MathML。

## diagram（Mermaid 图）

`diagram` 块只接收 Mermaid 文本，渲染器在构建期用 pele 排成内联 SVG：产物不带脚本、不带字体、不发外部请求，颜色取自主题 token，亮暗与打印自动跟随。

依赖安装：pele（npm 包）随 `cd <本技能目录>/tools && npm install` 一次装好，macOS / Linux / Windows 命令相同；共用前面公式一节的 Node.js 24+ 要求。pele 官方站点：<https://pele.run/>。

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

验收：宽图在手机上框内横向滚动；亮暗两种模式下文字与线条可读；产物里没有脚本、外部 URL 或 `javascript:`；解析错误只出现在构建期，带行号。

## flow（流程卡片）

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

验收：手机上堆成一列；打印时底色换成描边；卡片文字不溢出。

## toc（页面级，不是块）

```json
"toc": {"title": "目录"}
```

- 自动收集页面标题（H1）和所有 `heading`（H2–H6，含 card 内嵌套的），按 `depth`（1–6，默认 6 即全部）过滤，不需要写条目
- 标题 anchor 按文档顺序生成为 `section-N`，页面标题为 `page-title`，中文标题和重名标题都不会冲突
- 响应式：≥1360px 是正文左侧留白里的 sticky 栏（宽度随视口增大，最多 260px；正文列仍居中，目录不占正文宽度），超出视口高度时栏内滚动，可滚的那一端用背景色渐变淡出；更窄时收进标题下方的折叠行（`<details>`，默认收起）
- 滚动时高亮当前章节（`is-active` + `aria-current`），滚到页面底部自动高亮最后一节。目录脚本（`toc-script.eta`，约 55 行、无依赖）只在开启 toc 时输出；打印页眉另有一段固定小脚本，与目录无关
- 打印时隐藏；页面没有正文 heading 时整个目录不渲染（只有页面标题也不渲染）

验收：≥1360px 出现左栏 sticky 目录（宽屏最多 260px）、窄屏收成折叠行；H1–H6 全部出现在目录里；滚动高亮跟随；打印时隐藏。
