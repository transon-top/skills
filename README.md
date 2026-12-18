# skills

提供开发协作、内容生成、代码理解、产品流程、素材处理等日常工作的自动化能力，目前包含十四个技能。

## 目录结构

```text
skills/
├── dev/         # 开发与协作
├── gen/         # 内容生成
├── misc/        # 代码理解与汇报
├── product/     # 产品流程
└── tool/        # 素材处理工具
```

## 安装

**推荐方式：** 通过 npm registry 一键安装（全局）：

```bash
npx skills add transon-top/skills -g
```

**手动安装：** 技能按分类存放在 `skills/<分类>/<技能>/`，Claude Code 只识别 `skills/<技能>/SKILL.md` 一层，安装时需摊平：

```bash
# 用户级（所有项目可用）
mkdir -p ~/.claude/skills && for f in skills/*/*/SKILL.md; do cp -r "$(dirname "$f")" ~/.claude/skills/; done

# 项目级（仅当前项目可用）
mkdir -p .claude/skills && for f in skills/*/*/SKILL.md; do cp -r "$(dirname "$f")" .claude/skills/; done
```

重启 Claude Code 或刷新技能列表即可使用。

## 技能列表

### 开发与协作（dev）

| 技能 | 说明 |
| ---- | ---- |
| [`/commit`](skills/dev/commit/SKILL.md) | 约定式提交：分析变更，生成 Conventional Commits 规范提交信息 |
| [`/multica-flow`](skills/dev/multica-flow/SKILL.md) | multica 平台人工总控编排：打磨需求 → 指派 agent 执行 → 审查交付、返工闭环 |
| [`/code-quality-baseline`](skills/dev/code-quality-baseline/SKILL.md) | 代码质量基线：ESLint 复杂度规则、React 与目录边界插件、jscpd 重复检测、knip 死代码检测、提交门禁，配置按占位符适配任意项目 |

### 内容生成（gen）

| 技能 | 说明 |
| ---- | ---- |
| [`/gen-html`](skills/gen/gen-html/SKILL.md) | 静态单页渲染：JSON Schema 白名单约束数据结构 + 固定 Eta 组件模板，把模型产出的 JSON 渲染成自包含 HTML（内联 CSS、构建期 SVG 图表与数学/化学/物理公式、Asymptote 矢量图（受力/光路/场线）、零外部请求），附渲染与校验脚本 |
| [`/gen-diagrams`](skills/gen/gen-diagrams/SKILL.md) | 图解渲染：将 Mermaid 图源渲染为离线自包含 SVG 或终端 / 纯文本可读的文本图（目录批量 / 单文件 / stdin，svg / ascii 两种输出格式），附通用图解方法论——类型选择、拆图（总览 + 展开）、命名、主题统一 |

### 代码理解与汇报（misc）

| 技能 | 说明 |
| ---- | ---- |
| [`/arch-reverse-engineering`](skills/misc/arch-reverse-engineering/SKILL.md) | 架构逆向工程：系统性分析代码库，生成功能清单、用户故事地图和简历项目经历 |
| [`/work-report`](skills/misc/work-report/SKILL.md) | 工作汇报：从 git 提交历史生成日报、周报或月报 |

### 产品流程（product · 单人 · 无访谈）

| 技能 | 说明 |
| ---- | ---- |
| [`/pmc-solo-flow`](skills/product/pmc-solo-flow/SKILL.md) | 单人产品流程编排：产品基线 → 机会调研 → 技术可行性 → 对抗性自审 → 切片路线图 → 上线后验证，按阶段组合 pm-skills 自定义 chain |
| [`/pmc-idea-research`](skills/product/pmc-idea-research/SKILL.md) | 机会调研（已有产品 · 单人 · 无访谈）：读产品基线，把想法写成相对现有产品的增量，用竞品、公开用户证据与自有数据过可行性四问 |
| [`/pmc-tech-research`](skills/product/pmc-tech-research/SKILL.md) | 技术可行性（单人可维护）：可判定问句、官方文档、限时验证，对比实现成本、维护负担与故障风险，给推荐与反方意见 |
| [`/pmc-mvp-roadmap`](skills/product/pmc-mvp-roadmap/SKILL.md) | 最小切片路线图（已有产品内）：一次一个可独立上线的切片，自带埋点、被动验证信号、通过阈值与放弃条件，不依赖访谈 |

### 素材工具（tool）

| 技能 | 说明 |
| ---- | ---- |
| [`/image-convert`](skills/tool/image-convert/SKILL.md) | 图片格式转换：libvips 批量互转 JPG/PNG/WebP/AVIF/TIFF/BMP，可读取 HEIC/HEIF 输入，支持质量档位、输出目录与 dry-run，动图与同名文件自动跳过 |
| [`/png-compress`](skills/tool/png-compress/SKILL.md) | PNG 压缩：pngquant 有损量化 + oxipng 无损收尾，本地复刻 TinyPNG 效果，支持 dry-run 预览、原图备份与 APNG 防护 |
| [`/image-edit`](skills/tool/image-edit/SKILL.md) | 图片编辑：Pillow 驱动的「图片之手」，裁剪缩放、合成蒙版、绘制图形、字体排版与图上改字/翻译重排、滤镜调色、动图与 EXIF/ICC 元数据；识图与翻译交给 agent，附图片摸底与字体查找脚本 |

## 开发

```bash
pnpm lint:md        # Markdown 规范检查
pnpm lint:md:fix    # 自动修复
```
