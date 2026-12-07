# 落地页：先承诺，再证据，最后只有一个动作

`genre = landing`，`family = narrative`，页面必须写 `"layout": "landing"`。

## 适用

产品、工具、活动的介绍页，目标是让读者做一个动作（试用、报名、下载）。不是产品文档，也不是功能介绍。

## promise

读者在 5 秒内知道「这替掉了什么」，在 30 秒内知道「凭什么信」，然后只看到一个下一步。

## 组件

落地页由大区块拼成，每个 section 自带宽度与上下留白；框线、节标记、面板这类装饰由主题决定（默认贯穿主题画上下横线与左右竖线，森林与蓝海各有自己的版式）。这五类块**只允许**出现在 `layout = landing` 的页面里，报告页用了会被 schema 拒绝：

| 块 | 作用 | 关键字段 |
| --- | --- | --- |
| 页面 `header` | 可选页头：品牌、页内导航、小动作 | `brand`（必填）、`href`、`nav`（≤4 条）、`cta` |
| 页面 `hero` | 首屏承诺 | `cta`（唯一主按钮）、`secondary`（可选文字链）、`proof`、`width` |
| `proof` | 证据条，恰好 3 项 | `items`：`label` / `value` / `note` |
| `section` | 一节一个主张 | `title`、`lead`、`width`、`blocks`（通用块） |
| `quote` | 客户证言 | `text`、`author`、`role`、`source` |
| `faq` | 异议，4–6 条 | `title`、`lead`、`items`：`q` / `a` |
| `cta` | 收尾动作，只能一个 | `title`、`text`、`action`、`note` |

`header` 可选。有品牌名要露时写 `brand`，品牌前会自动放当前主题的 logo（与 favicon 同一枚）；`nav` 放 2–4 个页内锚点（`#why`、`#start`），不放站外链接；`cta` 是页头的小动作，通常与 `hero.cta` 指向同一处。没有品牌就不写 header，页面直接从首屏开始。页头在屏幕上吸顶，点锚点会停在页头下方；打印时隐藏。

`section.blocks` 里放通用块：`list`、`compare`、`steps`、`code`、`table`、`image` 等。落地页顶层不要直接放通用块，schema 也不接受。

`width` 控制该 section 的内容宽度，范围 640–1600，默认 1120；贯穿主题另在内容列外各留 24px 给竖线。同一页通常保持同一个宽度，贯穿主题下竖线才能上下对齐；要故意做宽窄变化时再改。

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
| 报告页里出现 `section` / `proof` / `quote` / `faq` / `cta` | 页面加 `"layout": "landing"`，或换回通用块 |
| 落地页顶层直接铺 `list` / `text` | 包进 `section.blocks` |
| section 里再放 `heading` | 删掉内层 heading，节标题已经是 h2 |
| 一个 section 塞 5 个以上块 | 拆成两节，落地页一节一个主张 |
| `cta` 不在最后 | 把正文移到 `cta` 之前；收尾只留一个动作 |
| 两个 `cta` 或两个主按钮 | 留收尾的 `cta`，首屏只留 `hero.cta` |
| `quote` 没有 `source` | 没有真实出处就删掉这一拍 |
| `faq` 写成 8 条 | 只留会阻碍下单的 4–6 条 |
| 每节宽度不同（贯穿主题下竖线错位） | 统一 `width`；宽窄变化只用于明确的版式目的 |
