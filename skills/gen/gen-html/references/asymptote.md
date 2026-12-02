# 矢量图（Asymptote）

`asy` 块把一小段 Asymptote 源码交给 `asy`，在构建期画成内联 SVG。产物里没有 Asymptote、TeX、脚本或字体；默认黑色线条与文字换成正文色，亮暗模式与打印自动跟随。它填补 `plot`、`diagram`、`chart` 都画不了的一类图：受力分析、光路、电场/磁场线、几何示意——自由摆放的线条、箭头与数学标注。

电路图与教材式二维力学图优先用 `tikz`（`tikz.md`）；本文件用于需要程序算坐标、3D、场线或几何断言的图。

生成页面时按本文件操作；改 `tools/asy.mjs` 或安全边界前，先读完「安全边界」。

## 安装与检测

只在页面含 `asy` 块时调用，其它页面不需要安装。

```bash
asy --version         # Asymptote 3.16
latex --version       # TeX Live / MacTeX
dvisvgm --version     # 3.2.1 以上
```

三个都要有。Asymptote 的标签由 LaTeX 排版，SVG 由 dvisvgm 从 DVI 转出；缺 latex 时 asy 会报 `Cannot execute latex`，缺 dvisvgm 时转换阶段失败。

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install asymptote texlive dvisvgm` |
| Debian / Ubuntu | `sudo apt install asymptote texlive-latex-base dvisvgm` |
| Fedora | `sudo dnf install asymptote texlive-latex dvisvgm` |
| Windows | 从 <https://asymptote.sourceforge.io/> 下载 Windows 安装包；TeX Live 与 dvisvgm 另按 <https://tug.org/texlive/acquire-netinstall.html> 安装 |

官方站点：Asymptote <https://asymptote.sourceforge.io/>；TeX Live <https://tug.org/texlive/>；dvisvgm <https://dvisvgm.de/>。

TeX Live 是完整发行版，体积以 GB 计；只在要生成物理矢量图时装。本技能在 Asymptote 3.16 + TeX Live 2026 + dvisvgm 3.6 上验证。更老的 Asymptote 或 dvisvgm 若输出格式不同，渲染会报错；升级即可。

## 数据契约

```json
{
  "type": "asy",
  "title": "斜面受力",
  "caption": "斜面与重力箭头；完整受力图见下方教学案例",
  "source": "size(8cm, 0);\nreal a = 30;\npair T = 5*dir(a);\ndraw((0,0)--T--(5*cos(a),0)--cycle);\npair C = 2.4*dir(a) + 0.25*dir(a+90);\ndraw(C--(C+1.6*dir(-90)), Arrow);\nlabel(\"$mg$\", C+1.6*dir(-90), dir(-90));"
}
```

| 字段 | 约束 |
| --- | --- |
| `source` | 必填，1–6000 字符；Asymptote 源码，构建期执行 |
| `title` | 可选，≤80 字符；写进卡片顶栏左侧和 SVG 的 `aria-label` |
| `caption` | 可选，≤200 字符；排在卡片底栏左侧，中文说明放这里 |

运行时校验：`source` 为空或超长、出现 `system`/`getenv`/`input`/`write` 等文件或系统调用标识符，都会让构建失败，报错定位到 `/blocks/<i>/source`。

## 写法

Asymptote 预加载 `plain`，常用的 `draw`、`fill`、`path`、`Arrow`、`label`、`size` 都在，不用写 `import`。只支持二维。

### 尺寸

```asy
size(8cm, 0);   // 宽 8cm，高按内容；也可以 size(0, 5cm) 固定高度
```

图按自身宽度显示：桌面最大占满内容列，手机保持原尺寸横向滚动，打印缩到页宽。宽度取 6–12cm 比较合适；画得很宽时字号会显得小。

### 图元

| 写法 | 作用 |
| --- | --- |
| `(0,0)--(1,1)` | 直线段 |
| `(0,0)..(1,1)..cycle` | 平滑曲线 |
| `draw(p)` / `draw(p, blue)` / `draw(p, dashed)` | 描边 |
| `fill(p, gray)`、`filldraw(p)` | 填充 / 填充加描边 |
| `draw(p, Arrow)` | 末端箭头；`MidArrow` 在中点，`Arrow(Relative(0.7))` 指定位置 |
| `dot(z)`、`circle(z, r)` | 点和圆 |
| `box(a, b)`、`unitcircle`、`rotate(a)`、`shift(z)`、`scale(sx, sy)` | 形状与变换 |
| `dir(角度)` | 单位向量，物理图里摆箭头最常用 |

### 标签

```asy
label("$N$", z, dir(a+90));   // 数学由 LaTeX 排版
label("$F'$", z, E);
```

- 标签写 LaTeX 数学：`$mg$`、`$\theta$`、`$\vec{F}$`、`$\frac{1}{2}$`
- 不在标签里写中文：LaTeX 没有中文字体，会丢字或报错。中文说明放 `caption`
- 位置后的参数是标注方向：`N`、`S`、`E`、`W`，或 `dir(角度)`
- 标签不要压在线上：先把坐标算好再调，必要时留 0.2–0.4 的间距

### 颜色

- 默认黑（`#000000`）映射成 `var(--text)`，白（`#ffffff`）映射成 `var(--surface)`，亮暗自动跟随
- 其它颜色是固定值：`gray`、`red`、`blue`、`rgb("#1f6feb")`。选中间调颜色，别用纯黑纯白以外的极端色
- 交付前在亮色、暗色各看一眼；暗色底线色太暗时改用浅一号的颜色

### 常用结构

```asy
// 箭头：从 A 指向 B，标签放在箭头外侧
pair A = (0,0), B = (2,1);
draw(A--B, Arrow);
label("$F$", B, dir(27));

// 循环画场线
for(real y = -1.5; y <= 1.5; y += 0.5)
  draw((0,y)--(4,y), MidArrow);

// 把图形摆到斜面上
pair C = 2.4*dir(30) + 0.25*dir(120);
draw(shift(C)*rotate(30)*box((-0.3,-0.2),(0.3,0.2)));
```

## 教学案例

### 受力分析（斜面）

```json
{
  "type": "asy",
  "title": "斜面受力",
  "caption": "倾角 θ=30°；重力 mg 竖直向下，支持力 N 垂直斜面，摩擦力 f 沿斜面向上",
  "source": "size(8cm, 0);\nreal a = 30;\npair O = (0,0);\npair T = 5*dir(a);\npair B = (5*cos(a), 0);\ndraw(O--T--B--cycle);\npair M = 0.55*T;\npair C = M + 0.25*dir(a+90);\ndraw(shift(C)*rotate(a)*box((-0.3,-0.2),(0.3,0.2)), linewidth(0.8));\npair g = C + 1.6*dir(-90);\npair n = C + 1.2*dir(a+90);\npair f = C + 1.2*dir(a);\ndraw(C--g, Arrow);\nlabel(\"$mg$\", g, dir(-90));\ndraw(C--n, Arrow);\nlabel(\"$N$\", n, dir(a+90));\ndraw(C--f, Arrow);\nlabel(\"$f$\", f, dir(a));\nlabel(\"$\\theta$\", 0.9*dir(a/2));"
}
```

验收：三个箭头都从物块中心出发；N 与斜面垂直，f 与斜面平行，mg 竖直；θ 标在斜面与水平面之间。

### 凸透镜成像

```json
{
  "type": "asy",
  "title": "凸透镜成像",
  "caption": "物距 u=1.5f，像距 v=3f；平行主轴的光线过 F'，过光心的光线不偏折，过 F 的光线出射后平行主轴",
  "source": "size(10cm, 0);\n// 薄透镜：1/f = 1/u + 1/v，像高 = -h*v/u\nreal f = 2, u = 3, h = 1.2;\nreal v = 1/(1/f - 1/u);\npair O = (0,0), I = (v, -h*v/u);\nassert(abs(f*(I.y-h) + h*I.x) < 1e-6, \"parallel ray misses F'\");\ndraw((-6,0)--(6,0), gray);\n// 半孔径 2.8 必须盖过最大入射高度 2.4\ndraw(scale(0.12, 2.8)*unitcircle);\ndot((-f,0));\ndot((f,0));\nlabel(\"$F$\", (-f,-0.2), S);\nlabel(\"$F'$\", (f,-0.2), S);\ndraw((-u,0)--(-u,h), linewidth(1.2), Arrow);\nlabel(\"$h$\", (-u,h), W);\ndraw((-u,h)--(0,h)--I, Arrow);\ndraw((-u,h)--O--I, Arrow);\ndraw((-u,h)--(0,-h*v/u)--I, Arrow);\ndraw((v,0)--I, dashed);\nlabel(\"$h'$\", I, E);"
}
```

验收：三条光线交于计算出的像点；像倒立、放大 2 倍；F 与 F' 关于透镜对称。半孔径 2.8 大于最外侧光线入射高度 2.4，光线都在透镜内转折。

### 平行板电场

```json
{
  "type": "asy",
  "title": "平行板电场",
  "caption": "左极板带正电、右极板带负电；极板间电场线从正极板指向负极板",
  "source": "size(8cm, 0);\ndraw((0,-2)--(0,2), linewidth(1.2));\ndraw((4,-2)--(4,2), linewidth(1.2));\nlabel(\"$+$\", (0,2.2), N);\nlabel(\"$-$\", (4,2.2), N);\nfor(real y = -1.5; y <= 1.5; y += 0.5)\n  draw((0,y)--(4,y), MidArrow);"
}
```

验收：场线垂直于极板、方向由正到负、间距相等；边缘效应没有画出来（匀强场近似）。

### 直导线磁场

```json
{
  "type": "asy",
  "title": "直导线磁场",
  "caption": "电流垂直纸面向外；磁感线是以导线为圆心的同心圆，方向由右手螺旋定则决定",
  "source": "size(6cm, 0);\ndot((0,0));\nlabel(\"$I$\", 0.2*dir(-135), dir(-135));\nfor(int i = 1; i <= 3; ++i)\n  draw(scale(i)*unitcircle, Arrow(Relative(0.2)));"
}
```

验收：三个同心圆；箭头逆时针（电流向外，右手螺旋定则）；电流标记在圆心外侧。

### 高考真题：平行板电场偏转（2019 全国Ⅱ卷 24）

来源：[2019 全国Ⅱ卷理综第 24 题](http://m.1010jiajiao.com/gzwl/shiti_id_a501dce68c5aca77a58cc2f441a438d9)。P、Q 两板电势均为 φ（φ>0），G 为中间接地金属网；粒子从 G 左端上方 h 处水平射入。图中按第 (2) 问最短板长 L=2l 画出轨迹。

```json
{
  "type": "asy",
  "title": "高考真题：平行板电场偏转",
  "caption": "2019 年全国Ⅱ卷理综第 24 题重绘：P、Q 电势均为 φ，G 接地，P、G 间 E 向下、G、Q 间 E 向上；粒子从 G 左端上方 h 处以 v₀ 水平射入。曲线为第 (2) 问最短板长 L=2l 的轨迹，出射点距 G 也为 h。",
  "source": "size(11cm, 0);\nreal h = 0.8, d = 4, l = 3;\nreal L = 2*l;\nassert(abs(-2*h*(L-l)/l + h*((L-l)/l)^2 + h) < 1e-9, \"exit is not h below G\");\n// 上半区 E 向下，下半区 E 向上；粒子带正电\nfor(real x = 0.8; x < L; x += 1.4) {\n  draw((x, d/2-0.15)--(x, 0.25), gray(0.55), Arrow);\n  draw((x, -d/2+0.15)--(x, -0.25), gray(0.55), Arrow);\n}\ndraw((0, d/2)--(L, d/2), linewidth(1.2));\ndraw((0, -d/2)--(L, -d/2), linewidth(1.2));\ndraw((0, 0)--(L, 0), dashed);\nlabel(\"$P$\", (-0.2, d/2), W);\nlabel(\"$G$\", (-0.2, 0), W);\nlabel(\"$Q$\", (-0.2, -d/2), W);\ndraw((-0.7, 0)--(-0.7, h), Arrows);\nlabel(\"$h$\", (-0.85, h/2), W);\ndraw((L+0.5, -d/2)--(L+0.5, d/2), Arrows);\nlabel(\"$d$\", (L+0.65, 0), E);\ndraw((-0.5, h)--(0.4, h), Arrow);\nlabel(\"$v_0$\", (-0.05, h+0.18), N);\ndot((0, h));\n// 最短板长 L=2l：两段抛物线在 G 处相接，出口处竖直速度为零\nguide top = (0, h);\nfor(int i = 1; i <= 60; ++i) {\n  real x = l*i/60;\n  top = top..(x, h - h*(x/l)^2);\n}\ndraw(top, linewidth(1.1), MidArrow);\nguide bottom = (l, 0);\nfor(int i = 1; i <= 60; ++i) {\n  real x = l + l*i/60;\n  bottom = bottom..(x, -2*h*(x-l)/l + h*((x-l)/l)^2);\n}\ndraw(bottom, linewidth(1.1), MidArrow);\ndot((L, -h));"
}
```

验收：P、Q 间距 d，G 在正中间；E 上半区向下、下半区向上；两段抛物线在 G 处斜率连续，出口竖直分速度为零，出射点距 G 为 h；最短板长 L=2l。

以上例子也在 `assets/gallery/data.json` 里，改完模板或 `tools/asy.mjs` 可直接重生成对比。

## 准确性与验收

按描述、真题或截图重绘时，先调用 `accurate-diagram` 技能（`../../accurate-diagram/SKILL.md`）走读图 → 定坐标 → 对账。Asymptote 侧保留这几项：

- 关键点由公式或构造给出；透镜孔径、极板长度盖过所有光线与力的作用点
- 关键不变量用 `assert` 固定，例如过光心的三点共线：

```asy
pair A = (-3,1.2), B = (0,0), C = (6,-2.4);
assert(abs((B.x-A.x)*(C.y-A.y) - (B.y-A.y)*(C.x-A.x)) < 1e-6, "points not collinear");
```

- 亮色、暗色各看一次；标签不压线、不出界；手机/打印不裁切
- 改 `source` 后重跑构建，再做一次对账

## 参考

以下资源未内置，只借做法：

- [make-textbook-figure](https://github.com/lingxiaobc/claude_code_template/tree/main/.claude/skills/make-textbook-figure)：最接近的参考；教材黑白图的准确性约束、标签规则与出图后目检
- [feynman-diagram](https://github.com/ammelsayed/feynman_diagram_drawing_skills)：物理正确优先、每次改动强制重渲染复查
- [Asymptote Diagram Prompts](https://rajeshphy.github.io/asymptote-physics-diagram-prompts/)、[AI-Editable Physics Figures](https://rajeshphy.github.io/ai-editable-physics-figures/)：数学正确几何、矢量箭头、虚线辅助线、LaTeX 标签的提示词范式
- [Asymptote 官方教程](https://asymptote.sourceforge.io/asymptote_tutorial.pdf)：`size` 与 `unitsize` 的差别、三维投影与标注
- [physics.asy](https://villate.org/software/physics/physics_manual.pdf)：`vector()`、`fieldline()` 等物理图元；需要时单独安装模块

## 错误对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| `未找到 asy/latex/dvisvgm` | 构建机缺依赖 | 按「安装与检测」安装后重跑 |
| `Cannot execute latex` | 有 asy 没 TeX | 安装 TeX Live / MacTeX，确认 `latex` 在 `PATH` |
| `asy 渲染失败` + `line N` | 源码语法或类型错误 | 按行号改；先 `asy -p figure.asy` 只解析检查 |
| `assert FAILED` | 几何自检没通过 | 按提示检查共线、交点或公式 |
| `asy 超时（30 秒）` | 循环过多或路径太复杂 | 减少循环次数、简化曲线 |
| `不允许使用「write」` | 源码出现文件/系统调用 | 删掉读写文件、取环境变量、执行命令的代码 |
| `SVG 含不允许的标签` | 标签里用 `\special` 注入标记 | 只用普通 TeX 数学命令，不写 `\special` |
| `SVG 含外部引用` | 引用了外部图片或链接 | 删掉 `graphic()`、外部 URL |
| `SVG 过大` | 线条或文字太多 | 拆成两张图，或减少循环与标注 |
| 标签缺字、乱码 | 标签里写了中文 | 中文移到 `caption`，标签只用数学 |

## 渲染管线

```text
data.json 的 asy 块
  → tools/asy.mjs 检查 source 长度与禁用标识符
  → 临时目录写 figure.asy，精简环境（HOME=临时目录）运行：
    asy -safe -noglobalread -f svg -tex latex -o out figure.asy
  → macOS 用 sandbox-exec 包住整条调用链（只读写临时目录与工具链，网络关闭）
  → asy 调 latex 排标签，调 dvisvgm 转 SVG（30 秒超时）
  → 截取 <svg>，去掉注释，按标签白名单检查
  → 给所有 id 加块序号前缀，避免同页多图冲突
  → 黑色换 var(--text)、白色换 var(--surface)
  → 扫描脚本、事件属性、外部 URL/href/url()；超 512 KB 失败
  → b-asy.eta 包成卡片：顶栏标题、底栏描述
```

- 图按自身宽度显示：`.asy-scroll` 桌面缩到列宽，手机横向滚动，打印缩到页宽
- 字形由 dvisvgm 转成路径（`-n`），页面不加载字体；文字不可选中、不可搜索
- 标签由 LaTeX 排版，与 `formula` 块的 MathJax 字形略有差异，正式推导仍用 `formula` 块

## 安全边界

Asymptote 是完整编程语言，没有 gnuplot 那样的表达式白名单。模型产出的 `source` 是不可信输入，边界靠这些层：

- **解释器**：`-safe` 关闭 `system()`；`-noglobalread` 把 `input()` 限制在临时目录；`globalwrite` 默认关闭，写文件也只落在临时目录
- **沙箱（macOS）**：`sandbox-exec` 包住 asy 及其子进程。读只允许临时目录、Homebrew / MacTeX / 系统目录，写只允许临时目录，网络关闭。TeX 标签里的 `\input`、`\includegraphics` 即使绕过 TeX 层限制也读不到用户文件
- **环境**：子进程只拿到最小环境。`HOME` 与 `TMPDIR` 指向临时目录（不加载 `~/.asy/config.asy`，TeX 不读用户目录），`shell_escape=f` 关闭 `\write18`，代理变量指向关闭端口，`input()` 取不到网络内容。dvisvgm 必须处理 Asymptote 的 `dvisvgm:raw` 特例，所以不能整组关闭 specials；标签里的 `ps:` 特例由沙箱兜底
- **源码黑名单**：`system`、`getenv`、`setenv`、`input`、`output`、`write`、`file`、`delete`、`rename`、`mktemp`、`stdin`、`stdout`、`_eval` 直接拒绝。它只挡直白写法，不能替代前几层
- **输出**：SVG 只放行固定的标签集合（`svg`、`g`、`path`、`use`、`defs`、渐变、裁剪等），出现 `script`、`style`、`a`、`image`、`foreignObject`、动画或事件属性就让构建失败；后处理要求整个 SVG 只有一个 `</svg>`，外部 URL、非内部 `href`/`url()` 一律拒绝；输出上限 512 KB

TeX Live 2026 起 `openin_any` 已是空操作，TeX 层拦不住 `\input{/etc/passwd}`；macOS 靠 `sandbox-exec` 兜底。没有 `sandbox-exec` 的平台（Linux、Windows）目前只靠解释器参数、精简环境与源码黑名单，挡不住精心构造的 TeX 读取本地文件：**在这些平台上只对可信来源的内容启用 asy**。不要为了省事放宽标签白名单、去掉 `-safe` 或沙箱；改这些等于改安全边界，要同时更新本文件并补一个拒绝用例。

## 已知限制

- 依赖 Asymptote + TeX Live + dvisvgm，安装体积大；没有 TeX 的机器用不了 `asy`
- 文件系统隔离只有 macOS 的 `sandbox-exec` 提供；Linux / Windows 上渲染会打印警告，asy 源码按可信输入处理
- 只画二维；3D、动画、外部图片（`graphic()`）、字体嵌入都没有开放
- 标签由 LaTeX 排版，中文不可用；整页的中文说明放 `caption` 或正文
- 字形是路径，不可选中、不可搜索、不可复制；需要可访问的文本时另写 `text` 块
- 颜色只自动处理黑与白；其它颜色是源码里的固定值，暗色可读性要人工验收
- 图是静态 SVG：没有缩放、平移、悬浮读数；需要交互时这页不该用本技能
- 复杂图会让构建变慢；30 秒超时是硬上限

## 扩展与维护

- 新能力：改 `tools/asy.mjs` 的参数、白名单与后处理，同步 `page.schema.json` 的 `AsyBlock`
- 组件样式：`assets/scaffold/theme.css` 的 `.asy`、`.asy-head`、`.asy-scroll`、`.asy-foot` 与手机、打印媒体查询
- 模板：`assets/scaffold/components/b-asy.eta`
- 改完按 `references/maintaining.md` 重新生成三份主题 gallery；`asy` 示例会顺带回归 Asymptote 管线（构建机需要 asy、latex、dvisvgm）
