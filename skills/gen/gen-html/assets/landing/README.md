# 落地页资产

`layout: "landing"` 的页面使用这里的契约与样式；报告页不读取这个目录。

| 文件 | 作用 |
| --- | --- |
| `page.schema.json` | 落地页专属 schema：可选 `header`，`hero` + `section` / `proof` / `quote` / `faq` / `cta`。`hero.media` 与 `section.aside` 接受视觉块；`section.layout` 控制单列/两列/居中。通用块通过 `$ref` 引用 `../scaffold/page.schema.json` 的 `Block`，不复制定义 |
| `landing.css` | section 骨架（宽度、节奏、居中、split/flip）、页头骨架（吸顶、宽度、断行）、hero、CTA、FAQ、打印降级；只在落地页拼接 |
| `themes/` | 落地页版式，按主题文件同名（`theme-<name>.css`）；页头、框线、节标记、面板等装饰在这里，报告页不加载 |
| `sample.json` | 回归数据；`render.mjs` 自动识别 `layout` 并使用本目录 |
| `components/` | 落地页入口与 `section` / `proof` / `quote` / `faq` / `cta` 模板 |

组件模板在 `components/`：`landing-page.eta` 是完整页面（head、页头、hero、blocks、footer、打印脚本），`b-section.eta`、`b-proof.eta`、`b-quote.eta`、`b-faq.eta`、`b-cta.eta` 是落地页块。报告页的 `scaffold/components/page.eta` 完全不动；通用块模板仍在 scaffold，`render.mjs` 预加载两个目录，include 跨目录解析，不需要复制通用模板。

验证：

```bash
node ../../tools/render.mjs ../scaffold --data sample.json --out /tmp/sample-landing.html
node ../../tools/lint.mjs sample.json --genre=landing
```

报告页误用落地页块时，`render.mjs` 会直接报「只用于布局为 landing 的落地页」。
