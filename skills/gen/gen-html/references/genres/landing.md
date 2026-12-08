# 落地页：先承诺，再证据，最后只有一个动作

`genre = landing`，`family = narrative`，页面必须写 `"layout": "landing"`。

## 适用

产品、工具、活动的介绍页，目标是让读者做一个动作（试用、报名、下载）。不是产品文档，也不是功能介绍。

## promise

读者在 5 秒内知道「这替掉了什么」，在 30 秒内知道「凭什么信」，然后只看到一个下一步。

## 组件

落地页由大区块拼成，每个 section 自带宽度与上下留白；框线、节标记、面板这类装饰由主题决定（默认贯穿主题画上下横线与左右竖线，森林与蓝海各有自己的版式）。这些页面级字段与大区块**只允许**出现在 `layout = landing` 的页面里，报告页用了会被 schema 拒绝：

| 块 | 作用 | 关键字段 |
| --- | --- | --- |
| 页面 `header` | 可选页头 | `brand`（必填）、`href`、`nav`（≤4 条）、`cta` |
| 页面 `hero` | 首屏承诺 | `cta`（唯一主按钮）、`secondary`（可选文字链）、`proof`、`width`、`media` |
| `proof` | 证据条，恰好 3 项 | `items`：`label` / `value` / `note` |
| `logos` | 客户 logo 墙，2–8 枚 | `title`（可选）、`items`：`src` / `alt`；图片按图片规则内联 |
| `section` | 一节一个主张 | `title`、`lead`、`width`、`layout`、`aside`、`blocks`（通用块） |
| `quote` | 客户证言 | `text`、`author`、`role`、`source` |
| `faq` | 异议，4–6 条 | `title`、`lead`、`items`：`q` / `a` |
| `cta` | 收尾动作，只能一个 | `title`、`text`、`action`、`note` |

`header` 可选。有品牌名要露时写 `brand`，品牌前放 `header.logo`（本地路径按图片规则内联，并同时用作 favicon）或当前主题的 logo（主题 logo 只作 favicon 与页头占位）；`logoOnly: true` 时只显示图标，`brand` 只作无障碍名，需同时给 `logo`；`nav` 放 2–4 个页内锚点（`#why`、`#start`），不放站外链接；`cta` 是页头的小动作，通常与 `hero.cta` 指向同一处。没有品牌就不写 header，页面直接从首屏开始。页头在屏幕上吸顶，点锚点会停在页头下方；打印时隐藏。

`section.blocks` 里放通用块：`list`、`compare`、`steps`、`code`、`table`、`image` 等。落地页顶层不要直接放通用块，schema 也不接受。

`width` 控制该 section 的内容宽度，范围 640–1600，默认 1120；贯穿主题另在内容列外各留 24px 给竖线。同一页通常保持同一个宽度，贯穿主题下竖线才能上下对齐；要故意做宽窄变化时再改。

`footer` 可写字符串，也可写 `{ "text": "© 2026 Brand. All rights reserved.", "links": [{"label": "联系我 · transon", "href": "mailto:…"}], "note": "蜀ICP备…号-1" }`。`text` 是版权行，`links` 限白名单协议（`mailto:` 可用），`note` 是下方小字；结构化页脚排成居中的多行，适合放版权、联系方式和备案号。

品牌主视觉不是独立页面模式：用 `section` 的 `"layout": "center"` 放一张 `image`，`title` / `lead` 可省，桌面最大 760px。它仍是一张常规落地页里的一节，前后仍有 hero、proof 与 cta。

## 节拍表

| # | 拍 | 读者的反应 | 块 |
| --- | --- | --- | --- |
| 1 | 承诺 | 5 秒内知道得到什么 | `title` + `subtitle` + `hero` |
| 2 | 证据 | 这三个数字能核 | `proof`，3 项 |
| 3 | 差异 | 它替掉了什么 | `section` + `list`，3 条替代物 |
| 4 | 对照 | 和现在用的比呢 | `section` + `compare`，2–3 个选项（可省） |
| 5 | 证言 | 有人真的用过 | `quote`（有真实出处才写，可省） |
| 6 | 上手 | 第一步不难 | `section` + `steps`，必要时再一个 `code` |
| 7 | 异议 | 我的顾虑被回答了 | `faq`，4–6 条 |
| 8 | 行动 | 下一步只有一个 | `cta`，一个主按钮 |

5–8 拍最常见。先删对照或证言，不要靠加 section 撑长度。

`logos` 是证据拍的补充：一排客户或合作方的真实标记，2–8 枚，读作 W（全宽）。`alt` 写品牌名，标题只写一句说明（如「这些团队在用」）。没有真实 logo 就删掉这一块，不要用占位图凑数。

## 版式与视觉重心

每拍先定重心，再选块。四种标记：

| 标记 | 结构 | 用在哪 |
| --- | --- | --- |
| **L** | 纯文字单列；或图左文右 | 短节、例外，不连续超过 2 拍 |
| **R** | 文字左列 + `aside` 右列 | 差异、上手、功能解释 |
| **C** | 居中短句 | 证言、收尾、单句主张 |
| **W** | 全宽且真正填满两半 | 证据、logo 墙、对照、FAQ、代码、表格 |

### 规则

1. 首屏只能是 R 或 C。没有能承重的图/码/对照，就居中，不写「左文右空」的 hero。
2. `L` 或 `R` 连续不超过 2 拍；第 3 拍换侧，或插入 `W`/`C`。
3. 页面 ≥5 拍时：换侧前先放一个 `W`/`C`；至少 2 个 `W`/`C`，至少 1 个 `R`。不要逐节 L↔R 翻边。
4. 比较、价格、选项一律用 `W`。等宽才代表同等考虑；不对称会让人觉得你在引导选择。
5. `C` 只放 ≤90 字、≤2 行的短句。正文永不居中；长引用用左对齐，`quote` 超过 120 字会自动改左。
6. `split`/`flip` 默认 6/6；要偏重时改 `landing.css` 的 `grid-template-columns`，两列都不低于 5/12，不做 70/30。`aside` 必须承重：`image`、`diagram`、`chart`、`plot`、`code`、`compare`、`table`。`text`/`list` 太轻。
7. 每 100vh 屏至少一个视觉锚。连续三节只有左列文字，就是页面偏左的根因。
8. 同组同侧，组间用 `W`/`C` 断开；`flip` 一页最多 1–2 次。

`section.layout`：

| layout | 版式 | 必填 |
| --- | --- | --- |
| `stack`（默认） | 单列，标题与正文左对齐 | — |
| `split` | 文字左、`aside` 右 | `aside` |
| `flip` | `aside` 左、文字右；手机上仍是文字在前 | `aside` |
| `center` | 中轴短句，或一张品牌主视觉 `image` | — |

`hero.media` 省略时首屏居中；有媒体时左右各半。`media` 只放视觉块，不放 `list`/`text`；用一张图、一个短图或一段短码，长表格/长代码会把首屏撑过一屏，改放 `section.aside`。

两列节骨架：

```json
{
  "type": "section",
  "layout": "split",
  "title": "它替掉了什么",
  "lead": "三件现在要自己做的事。模板一次接过去。",
  "blocks": [
    {"type": "list", "items": ["手写 HTML + CSS", "Markdown 套模板", "前端脚手架"]}
  ],
  "aside": {
    "type": "compare",
    "options": [
      {"name": "旧做法", "cons": ["改一条规则动三处", "发布还要配构建"]},
      {"name": "一份 JSON", "pros": ["模型只写数据", "产物是单文件"]}
    ]
  }
}
```

## 硬规则

1. **标题不写产品名，写结果。**「tailwise：一个日志聚合工具」是内部文档写法；「线上查日志，不用再开一整套日志平台」是落地页写法。产品名放 subtitle 或页脚。
2. **首屏只有一件事：承诺。** `hero.proof` 只放一行可核事实；团队、融资、架构图下移。
3. **`proof` 恰好 3 项，且都能被外部核实。** 「提升 300%」不可核，「P75 从 4.8 s 降到 1.6 s」可核。
4. **差异拍点名替代物。**「更快更好用」不是差异；「替掉 ssh + grep、替掉 ELK、替掉云厂商日志服务」才是。三条上限。
5. **只允许一个主 CTA。** `hero.cta` 和 `cta.action` 指向同一个动作；不要在一页里并列「免费试用」「联系我们」「看文档」「加入社群」。次要动作只能是 `hero.secondary` 一个文字链。
6. **`cta` 必须是最后一个块。** 收尾之后不再放正文。
7. **证言没有真实出处就不写。** `quote.source` 能点开核对；没有就删掉这一拍，不要编。
8. **异议拍写读者真正会问的。**「支持私有部署吗」「数据会不会出去」「迁移要多久」「多少钱」，不写「我们的价值观」。

## 骨架

```json
{
  "layout": "landing",
  "title": "线上查日志，不用再开一整套平台",
  "subtitle": "接上现有存储，8 分钟出第一张看板。",
  "description": "单文件落地页，按大区块组织；零外链、零运行时依赖。",
  "header": {
    "brand": "tailwise",
    "nav": [
      {"label": "它替掉了什么", "href": "#why"},
      {"label": "上手三步", "href": "#start"}
    ],
    "cta": {"label": "看示例", "href": "#start"}
  },
  "hero": {
    "cta": {"label": "看 30 秒示例", "href": "#start"},
    "secondary": {"label": "它替掉了什么", "href": "#why"},
    "proof": "单文件 · 零外链 · 离线可开"
  },
  "blocks": [
    {"type": "proof", "items": [
      {"label": "P75 查询", "value": "1.6 s", "note": "20 条看板语句"},
      {"label": "接入时间", "value": "8 分钟", "note": "现有存储不动"},
      {"label": "部署", "value": "单文件", "note": "双击可开"}
    ]},
    {"type": "section", "id": "why", "title": "它替掉了什么", "lead": "三件现在要自己做的事。模板一次接过去。", "blocks": [
      {"type": "list", "items": ["ssh + grep", "ELK", "云厂商日志服务"]}
    ]},
    {"type": "section", "id": "start", "title": "上手三步", "blocks": [
      {"type": "steps", "items": [{"title": "装依赖"}, {"title": "写 JSON"}, {"title": "渲染"}]}
    ]},
    {"type": "faq", "title": "你可能在担心", "items": [
      {"q": "支持私有部署吗？", "a": "渲染只在本机跑，产物是单文件。"},
      {"q": "数据会不会出去？", "a": "不调用外部服务，没有上传步骤。"},
      {"q": "迁移要多久？", "a": "旧文按块重排，通常半天。"},
      {"q": "多少钱？", "a": "本机渲染免费，团队主题按席位收费。"}
    ]},
    {"type": "cta", "title": "把下一份报告交给模板", "action": {"label": "看完整示例", "href": "#start"}, "note": "免费 · 单文件 · 离线可开"}
  ],
  "footer": "产品名 · 备案信息"
}
```

最上方仍需要 `description`（40–160 字）。落地页不输出 `meta` 和 `toc`；schema 会拒绝这两个字段。

## 失败模式

| 症状 | 改法 |
| --- | --- |
| 报告页里出现 `section` / `proof` / `logos` / `quote` / `faq` / `cta` | 页面加 `"layout": "landing"`，或换回通用块 |
| 落地页顶层直接铺 `list` / `text` | 包进 `section.blocks` |
| section 里再放 `heading` | 删掉内层 heading，节标题已经是 h2 |
| 一个 section 塞 5 个以上块 | 拆成两节，落地页一节一个主张 |
| `cta` 不在最后 | 把正文移到 `cta` 之前；收尾只留一个动作 |
| 两个 `cta` 或两个主按钮 | 留收尾的 `cta`，首屏只留 `hero.cta` |
| `quote` 没有 `source` | 没有真实出处就删掉这一拍 |
| `logos` 放了占位图或没授权过的商标 | 换成真实客户 logo，或整块删掉；`alt` 写品牌名 |
| `faq` 写成 8 条 | 只留会阻碍下单的 4–6 条 |
| 每节宽度不同（贯穿主题下竖线错位） | 统一 `width`；宽窄变化只用于明确的版式目的 |
| 连续 3 节只有左列文字 | 第 3 节加 `aside`，或改成 `W`/`C`；lint 报 `landing-balance-run` |
| 首屏左文右空 | 没有可承重的视觉就改居中；有图/码再加 `hero.media` |
| `split`/`flip` 的 `aside` 放 `text`/`list` | 换成 `image`、`diagram`、`chart`、`code`、`compare` 或 `table`；lint 报 `landing-aside-weak` |
| `center` 节写长文 | 改回 `stack`；`C` 只放 ≤90 字短句或一张主视觉 |
| FAQ 容器全宽但答案只占左半 | 4–6 条走两列问答；不要靠容器宽度冒充平衡 |
| 每节 L↔R 来回翻 | 同组同侧；换组前先放 `W`/`C`，lint 报 `landing-balance-flip` |
| 常规落地页 section 缺标题 | 补一个主张；只有主视觉时用 `layout: "center"` 放一张 `image` |
