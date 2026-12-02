# 电路与教材图（TikZ / CircuiTikZ）

`tikz` 块把一段 TikZ 正文在构建期渲染成内联 SVG，覆盖两类教材图：电路（CircuiTikZ 元件库），和二维力学图（斜面、滑轮、绳索、弹簧、力/速度矢量、正交分解）。需要程序算坐标、3D、场线或几何断言时，用 `asy`（`asymptote.md`）。

生成页面时按本文件操作；改 `tools/tikz.mjs` 或安全边界前，先读完「安全边界」。

## 安装与检测

只在页面含 `tikz` 块时调用，其它页面不需要安装。

```bash
latex --version              # TeX Live
dvisvgm --version            # 3.2.1 以上
kpsewhich circuitikz.sty     # 应输出路径
```

三个都要有。`tikz` 块直接用 LaTeX 排版正文，再由 dvisvgm 把 DVI 转成 SVG。

| 平台 | 命令 |
| --- | --- |
| macOS | `brew install texlive dvisvgm` |
| Debian / Ubuntu | `sudo apt install texlive-latex-base texlive-pictures dvisvgm` |
| Fedora | `sudo dnf install texlive-scheme-full dvisvgm` |
| Windows | 从 <https://tug.org/texlive/acquire-netinstall.html> 下载 `install-tl-windows.exe` 安装 TeX Live；dvisvgm 随发行版附带 |
| 已有 TeX Live | `tlmgr install pgf circuitikz` |

TeX Live 完整发行版自带 pgf、circuitikz 与 dvisvgm；Debian 的精简安装要补 `texlive-pictures`。

官方站点：TeX Live <https://tug.org/texlive/>；dvisvgm <https://dvisvgm.de/>；CircuiTikZ <https://circuitikz.github.io/>。

## 数据契约

```json
{
  "type": "tikz",
  "title": "斜面受力",
  "caption": "倾角 θ=30°；重力 mg 竖直向下，支持力 N 垂直斜面，摩擦力 f 沿斜面向上",
  "source": "\\coordinate (O) at (0,0);\n\\coordinate (T) at (30:5);\n\\draw (O)--(T)--({5*cos(30)},0)--cycle;"
}
```

| 字段 | 约束 |
| --- | --- |
| `source` | 必填，1–6000 字符；只写 `tikzpicture` 里的内容 |
| `title` | 可选，≤80 字符；写进卡片顶栏和 SVG 的 `aria-label` |
| `caption` | 可选，≤200 字符；中文说明放这里 |

preamble 固定，模型不写：

- 文档类 `standalone`，`border=2pt`
- 宏包 `amsmath`、`circuitikz`
- 库 `calc`、`arrows.meta`、`positioning`、`angles`、`quotes`、`decorations.pathmorphing`、`decorations.markings`、`patterns`
- 全局箭头 `>=Latex`

源码里出现 `\documentclass`、`\usepackage`、`\usetikzlibrary`、`\input`、`\write` 等会直接构建失败。要用的库不在上表时，改 `tools/tikz.mjs` 的 preamble，不要指望模型自己加载。

## 写法

### 坐标、矢量、标注

```tex
\coordinate (O) at (0,0);
\coordinate (C) at ($(30:2.2)+(120:0.35)$);   % 极坐标 + 偏移，需要 calc
\draw[->] (C) -- ++(-90:1.6) node[below] {$mg$};   % 相对坐标：从 C 往下 1.6
\draw[->] (C) -- ++(30:1.2) node[above right] {$f$};
\draw[->,dashed] (C) -- ++(210:0.8) node[below left] {$mg\sin\theta$};
\draw[dashed] ($(C)+(210:0.8)$) -- ++(300:1.386);
\draw (O) ++(0:1) arc (0:30:1);
\node at (15:1.25) {$\theta$};
```

- 绝对坐标、极坐标 `(30:5)`、相对坐标 `++(角度:长度)` 混用；`$(A)!0.5!(B)$` 取中点
- `->`、`<->`、`-{Latex}` 画矢量；`dashed`、`line width=1.2pt` 区分辅助线
- 关键点先算后写：N 与斜面垂直用 `a+90`，摩擦力沿斜面用 `a`，重力恒为 `-90`
- `\foreach` 画等距场线或重复箭头；循环里不要塞复杂公式，先算成坐标

### 标签

- 标签只写 TeX 数学：`$mg$`、`$\theta$`、`$\vec{F}$`、`$\frac{1}{2}$`
- 中文不进标签：LaTeX 没有中文字体，会丢字或报错。中文说明放 `caption`
- 位置用 `node[below]`、`node[above left]`；标签压线时先调位置，再调坐标，不要靠 `fill=white` 遮盖
- 同一张图字号一致；不要用 `\tiny` 或 `\Huge` 补布局

### 电路（CircuiTikZ）

```tex
\draw (0,0) to[battery1, l=$E$] (0,3)
  to[switch, l=$S$] (2,3)
  to[R=$R_1$] (4,3)
  -- (9,3)
  to[rmeter, t=A] (9,0)
  -- (0,0);
\draw (5,3) to[R] (5,0);
\node[left] at (4.7,1.5) {$R_2$};
\draw (6.5,3) to[rmeter, t=V] (6.5,0);
\draw (7.5,3) to[C, l=$C$] (7.5,0);
```

| 元件 | 写法 |
| --- | --- |
| 电池 | `to[battery1, l=$E$]` |
| 开关 | `to[switch, l=$S$]` |
| 电阻 | `to[R=$R_1$]` |
| 电容 | `to[C=$C$]` |
| 电感 | `to[L=$L$]` |
| 二极管 | `to[D*=$D$]` |
| 交流电压源 | `to[sV, l=$u$]` |
| 电流表 | `to[rmeter, t=A]` |
| 电压表 | `to[rmeter, t=V]` |

- 电表用 `rmeter, t=A` / `rmeter, t=V`：圆圈内是正体字母，教材通用。`ammeter` / `voltmeter` 的默认符号带指针，不用
- 电流表串在主路，电压表并联在被测元件两端；电压表支路画成 `(x,3) to[rmeter, t=V] (x,0)`，上下都接在节点上
- `--` 是导线；两条支路从同一节点分叉就算并联，不需要额外节点名
- 并联支路间距至少 1.5 个坐标单位；自动标签会撞时，用 `\node[left/right] at ...` 手动放
- 三极管用节点，不用 `to`：

```tex
\draw (0,0) node[npn](Q) {};
\draw (Q.B) -- ++(-1,0) node[left] {$B$};
\draw (Q.C) -- ++(0,1) node[above] {$C$};
\draw (Q.E) -- ++(0,-1) node[below] {$E$};
```

`npn` 换成 `pnp` 即 PNP；引脚锚点固定为 `B`、`C`、`E`。

### 弹簧与滑轮

```tex
\draw[decorate, decoration={coil, aspect=0.5, segment length=5pt, amplitude=5pt}]
  (0.5,4.2) -- (0.5,2.6);
\draw (0,4.8) circle (0.5);
\draw (0.5,4.8) arc (0:180:0.5);
```

弹簧用 `decorations.pathmorphing` 的 `coil`；定滑轮是圆加点，绳用圆弧 `arc` 加两段竖线。不要手写锯齿路径。

## 教学案例

下面只给 `source` 正文；`title`、`caption` 按数据契约补。

### 斜面受力与正交分解

```tex
\coordinate (O) at (0,0);
\coordinate (T) at (30:5);
\coordinate (B) at ({5*cos(30)},0);
\draw (O)--(T)--(B)--cycle;
\coordinate (C) at ($(30:2.2)+(120:0.35)$);
\draw[rotate around={30:(C)}] ($(C)+(-0.3,-0.2)$) rectangle ($(C)+(0.3,0.2)$);
\draw[->] (C) -- ++(-90:1.6) node[below] {$mg$};
\draw[->] (C) -- ++(120:1.2) node[above left] {$N$};
\draw[->] (C) -- ++(30:1.2) node[above right] {$f$};
\draw[->,dashed] (C) -- ++(210:0.8) node[below left] {$mg\sin\theta$};
\draw[->,dashed] (C) -- ++(300:1.386) node[below right] {$mg\cos\theta$};
\draw[dashed] ($(C)+(210:0.8)$) -- ++(300:1.386);
\draw[dashed] ($(C)+(300:1.386)$) -- ++(210:0.8);
\draw (O) ++(0:1) arc (0:30:1);
\node at (15:1.25) {$\theta$};
```

验收：三个实线箭头都从物块中心出发；N 与斜面垂直，f 与斜面平行，mg 竖直；两个虚线分量首尾闭合；θ 标在斜面与水平面之间。速度、加速度矢量照抄同一套 `\draw[->] (C) -- ++(角度:长度) node[...] {$v$}`。

### 定滑轮与弹簧

```tex
\draw[thick] (-1.5,5.5)--(1.5,5.5);
\draw (0,5.5)--(0,5.3);
\draw (0,4.8) circle (0.5);
\fill (0,4.8) circle (1.2pt);
\draw (0.5,4.8) arc (0:180:0.5);
\draw (-0.5,4.8)--(-0.5,3.6);
\draw (0.5,4.8)--(0.5,4.2);
\draw (-0.85,3.1) rectangle (-0.15,3.6);
\node at (-0.5,3.35) {$m$};
\draw[decorate,decoration={coil,aspect=0.5,segment length=5pt,amplitude=5pt}] (0.5,4.2)--(0.5,2.6);
\node at (0.85,3.4) {$k$};
\draw[thick] (-1,2.4)--(1.5,2.4);
```

验收：绳与滑轮在切点相接，两端竖直；物块挂在绳端，弹簧一端接绳、一端接地面；弹簧长度与「绳长不变」的约束一致。

### 串并联与电表

```tex
\draw (0,0) to[battery1, l=$E$] (0,3)
  to[switch, l=$S$] (2,3)
  to[R=$R_1$] (4,3)
  -- (9,3)
  to[rmeter, t=A] (9,0)
  -- (0,0);
\draw (5,3) to[R] (5,0);
\node[left] at (4.7,1.5) {$R_2$};
\draw (6.5,3) to[rmeter, t=V] (6.5,0);
\draw (7.5,3) to[C, l=$C$] (7.5,0);
```

验收：电流表在主路，电压表与 R2、C 的并联组并联；所有支路上下都落在同一节点；R1 在并联组之前，因此电压表不测 R1。

### 交流与二极管

```tex
\draw (0,0) to[sV, l=$u$] (0,3)
  to[L=$L$] (3,3)
  to[D*=$D$] (5.5,3)
  to[R=$R$] (8,3)
  -- (8,0) -- (0,0);
```

验收：二极管箭头指向右侧，正半周导通；交流源、电感、二极管、电阻串联成单回路；没有把二极管画反。

## 与 asy 的分工

| 场景 | 用哪个 |
| --- | --- |
| 串并联、交流、电池/电阻/电容/电感/二极管/三极管、电表实验 | `tikz`（CircuiTikZ） |
| 教材式二维受力、滑轮、绳索、弹簧、正交分解、速度/加速度矢量 | `tikz` |
| 需要公式循环算大量坐标、3D、电场/磁场线、轨迹积分 | `asy` |
| 光路要算交点、几何不变量要 `assert` 自检 | `asy` |

同一页可以混用：电路和受力图用 `tikz`，复杂场线用 `asy`。不要为了统一而把电路交给 Asymptote：那里没有电路图元，每个符号都要手画。

## 验收

- 几何：每条力/速度/加速度矢量从正确的点出发；N⊥斜面、f∥斜面、mg 竖直；正交分解首尾闭合
- 电路：节点连通、没有悬空线；电流表串联、电压表并联；电池极性、二极管方向正确
- 标签：不压线、不互相重叠、没有中文；数学符号与题干一致
- 主题：亮色、暗色各看一次；宽图在手机上框内横向滚动，打印不裁切
- 构建：退出码 0；产物里没有 `<script src`、`<link rel="stylesheet"`、`url(http`
- 改过 `source` 后重跑构建，再按上面四条对一次账；TikZ 没有 `assert`，几何靠坐标核对和目检

## 错误对照

| 报错 | 原因 | 处理 |
| --- | --- | --- |
| `未找到 latex/dvisvgm` | 构建机缺 TeX 链 | 按「安装与检测」安装后重跑 |
| `未找到 TeX 宏包 circuitikz` | 精简 TeX 缺包 | `tlmgr install circuitikz` 或装 `texlive-pictures` |
| `body.tex:N: Undefined control sequence` | 命令或库未预载、拼写错误 | 按行号改；库只能从固定 preamble 里选 |
| `body.tex:N: Missing $ inserted` | 文本模式里写了数学命令 | 给标签补 `$...$` |
| `No shape named 'C'` | 坐标未定义或定义顺序在后 | 先 `\coordinate`，再引用 |
| `! Dimension too large` | 坐标或循环过大 | 缩小坐标、减少循环次数 |
| `不允许使用「\input」` | 源码碰了文件/系统命令 | 删掉读写、加载宏包与 `\input` |
| `LaTeX 渲染失败` 无行号 | 环境或分号错 | 看 `!` 后第一行；先把图缩到最小可编译再逐步加 |

## 安全边界

`source` 是不可信输入。固定 preamble 让模型无法换文档类、加载宏包或库；源码只作为 `tikzpicture` 正文写进临时目录。TeX 是图灵完备语言，正则黑名单只做纵深防御，真正的边界是：

- 临时目录 + `HOME`/`TMPDIR` 指向临时目录，`openin_any=p`、`openout_any=p`
- `shell_escape=f` 关闭 `\write18`；代理变量指向关闭端口
- macOS 用 `sandbox-exec` 限制 latex 与 dvisvgm 只能读写临时目录和工具链目录，网络关闭
- 输出 SVG 先过标签白名单，再扫脚本、事件属性与外部引用；单图上限 512 KB

没有 `sandbox-exec` 的平台（Linux、Windows）只对可信来源启用 `tikz`，渲染时会打印警告。

## 改这个块

- 渲染：`tools/tikz.mjs`；共享的沙箱、环境与 SVG 消毒在 `tools/svg-figure.mjs`
- 契约：`assets/scaffold/page.schema.json` 的 `TikzBlock`
- 模板与样式：`assets/scaffold/components/b-tikz.eta`；`theme.css` 的 `.tikz` 系列与手机、打印媒体查询
- 改完按 `references/maintaining.md` 跑回归；至少覆盖一张受力图、一张电路图和一张混合页
