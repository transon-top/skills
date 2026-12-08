#!/usr/bin/env node
/* gen-html 编排 lint —— schema 保证结构合法，这个脚本管「读起来顺不顺」。
 *
 *   node lint.mjs <data.json> [--genre=narrative|report]
 *   叙事体裁名（tech-blog / tech-story / science / landing）视同 narrative。
 *
 * 每条报错定位到 /blocks/<i>，和 render.mjs 的 schema 报错同一套坐标，
 * agent 拿到之后只需要改那一个块，不用重写整页。
 *
 * 规则克制：只报结构性问题（节奏、密度、列数、首屏、结尾），
 * 不评判文案好坏。阈值是经验值，按自己的页面调 MAX 常量。
 */
import { readFileSync } from 'node:fs'

const FILE = process.argv.slice(2).find((a) => !a.startsWith('--'))
const RAW_GENRE = (process.argv.find((a) => a.startsWith('--genre=')) || '').split('=')[1] || 'report'
const NARRATIVE = ['narrative', 'tech-blog', 'tech-story', 'science', 'landing'].includes(RAW_GENRE)
const GENRE = NARRATIVE ? 'narrative' : 'report'

const MAX = {
  sectionShare: 0.6,   // 单节内某一种块占比超过 60% 就报（节内块数 ≥ 5 时生效）
  sectionChars: NARRATIVE ? 2200 : 1400, // 无 h2 的最长跨度
  gapToVisual: NARRATIVE ? 1100 : 700,   // 多少字没出现视觉块算断档
  tableCols: NARRATIVE ? 3 : 4,
  cellChars: 60,
  paraSd: 0.25,        // 段长标准差 / 均值，低于此判「匀速」
  minTextsForSd: 5
}

const VISUAL = new Set([
  'table', 'chart', 'plot', 'compare', 'stats', 'timeline', 'steps',
  'flow', 'image', 'diagram', 'tikz', 'asy', 'code', 'card', 'todo'
])
const TEMPLATE_HEADINGS = ['背景', '现状', '优势', '挑战', '展望', '总结', '前言', '概述', '简介']
const CLOSING_WORDS = ['未来可期', '让我们', '拭目以待', '新征程', '这就是', '唯有', '充满希望']

const page = JSON.parse(readFileSync(FILE, 'utf8'))
const blocks = page.blocks || []
const LANDING = page.layout === 'landing'
const GENRE_LABEL = LANDING ? 'landing' : GENRE
const issues = []
const add = (level, i, rule, msg, where) => issues.push({ level, i, rule, msg, where })

/* Landing pages are section stacks, not flat block streams. Check the few
 * structural promises the schema cannot see; generic rhythm rules would read
 * the section wrappers as prose and report false positives. */
if (LANDING) {
  const ctas = blocks.filter((b) => b.type === 'cta')
  const proofs = blocks.filter((b) => b.type === 'proof')
  const sections = blocks.filter((b) => b.type === 'section')

  if (!sections.length) add('warn', 0, 'landing-sections', '落地页至少要有两个 section')
  if (sections.length === 1) add('warn', 0, 'landing-sections', '只有一个 section，落地页需要分节推进')
  if (!proofs.length) add('info', 0, 'landing-proof', '没有 proof 条；首屏后缺一个可核的数字')
  if (proofs.length > 1) add('warn', blocks.indexOf(proofs[1]), 'landing-proof', 'proof 只能有一条')
  if (!ctas.length) add('warn', 0, 'landing-cta', '落地页缺收尾 cta 块')
  if (ctas.length > 1) add('warn', blocks.indexOf(ctas[1]), 'landing-cta', '只能有一个 cta 块')
  if (ctas.length && blocks.at(-1).type !== 'cta') {
    add('warn', blocks.indexOf(ctas.at(-1)), 'landing-cta-last', 'cta 应该是最后一个块，收尾只留一个动作')
  }

  blocks.forEach((b, i) => {
    if (b.type === 'section') {
      if (!b.title && (b.layout || 'stack') !== 'center') {
        add('warn', i, 'landing-section-title', '常规落地页每节要有标题；纯主视觉用 layout: center')
      }
      if (b.blocks.some((x) => x.type === 'heading')) {
        add('warn', i, 'landing-nested-heading', 'section 内不要再放 heading：节标题已经是 h2')
      }
      if (b.blocks.length > 4) {
        add('info', i, 'landing-dense', `section 内有 ${b.blocks.length} 个块，落地页一节建议 ≤4`)
      }
    }
    if (b.type === 'quote' && !b.source) {
      add('info', i, 'landing-quote-source', '证言没有出处；没有真实来源就不要放')
    }
  })

  /* Visual-weight ledger. Every beat is L (left), R (right), C (center) or
   * W (full width). The template guarantees a centered hero without media;
   * these checks stop the copy from stacking three left-heavy sections or
   * flipping sides on every row. */
  const WIDE = new Set([
    'table', 'compare', 'code', 'chart', 'plot', 'image', 'diagram',
    'asy', 'tikz', 'stats', 'flow', 'timeline'
  ])
  const sideOf = (b) => {
    if (b.type === 'proof' || b.type === 'faq' || b.type === 'cta') return 'W'
    if (b.type === 'quote') return (b.text || '').length > 120 ? 'L' : 'C'
    if (b.type !== 'section') return 'W'
    const layout = b.layout || (b.aside ? 'split' : 'stack')
    if (layout === 'center') return 'C'
    if (layout === 'split') return 'R'
    if (layout === 'flip') return 'L'
    const kinds = (b.blocks || []).map((x) => x.type)
    if (kinds.some((t) => WIDE.has(t))) return 'W'
    const steps = (b.blocks || []).find((x) => x.type === 'steps')
    if (steps && steps.items.length >= 2 && steps.items.length <= 4) return 'W'
    return 'L'
  }

  const heroMedia = page.hero?.media
  if (heroMedia && ['text', 'list', 'heading', 'todo', 'divider'].includes(heroMedia.type)) {
    add('warn', -1, 'landing-hero-media', `hero.media 是 ${heroMedia.type}，承重不足；用 image / diagram / chart / code / compare`, '/hero/media')
  }
  const beats = [heroMedia ? 'R' : 'C', ...blocks.map(sideOf)]
  const n = beats.length

  for (let i = 2; i < n; i++) {
    if (beats[i] === beats[i - 1] && beats[i] === beats[i - 2] && (beats[i] === 'L' || beats[i] === 'R')) {
      add('warn', i - 1, 'landing-balance-run',
        `连续 3 节重心都在${beats[i] === 'L' ? '左' : '右'}侧；第三节换成另一侧，或插入全宽/居中节`)
    }
  }

  if (n >= 5) {
    for (let i = 1; i < n; i++) {
      const a = beats[i - 1]
      const b = beats[i]
      if ((a === 'L' && b === 'R') || (a === 'R' && b === 'L')) {
        add('warn', i - 1, 'landing-balance-flip', '左右重心直接翻边；中间先放一个全宽或居中节')
      }
    }
    const neutral = beats.filter((x) => x === 'W' || x === 'C').length
    if (neutral < 2) {
      add('warn', 0, 'landing-balance-rhythm', `全页 ${n} 拍只有 ${neutral} 个全宽/中轴节；至少 2 个，给页面留呼吸`)
    }
    if (!beats.includes('R')) {
      add('warn', 0, 'landing-balance-right', '全页没有右重节；至少一节让视觉落在右侧')
    }
  }

  blocks.forEach((b, i) => {
    if (b.type !== 'section') return
    const layout = b.layout || (b.aside ? 'split' : 'stack')
    if (layout === 'center') {
      const text = [b.title, b.lead, ...(b.blocks || []).map((x) => x.text || x.title || '')].join('')
      if (text.length > 90) {
        add('warn', i, 'landing-center-long', `居中节 ${text.length} 字；C 只放短句（≤90 字），长文改回左对齐`)
      }
      if ((b.blocks || []).some((x) => !['text', 'image'].includes(x.type))) {
        add('warn', i, 'landing-center-block', '居中节只放 text 或一张 image；列表/表格/步骤改回左对齐')
      }
    }
    if (b.aside && ['text', 'list', 'heading', 'todo', 'divider'].includes(b.aside.type)) {
      add('warn', i, 'landing-aside-weak', `aside 是 ${b.aside.type}，承重不足；用 image / diagram / chart / code / compare / table`)
    }
  })

  const warns = report()
  process.exit(warns > 0 ? 1 : 0)
}

const textOf = (b) =>
  b.text || b.title || b.caption || (b.items || []).map((x) => x.text || x.title || '').join('')

const len = (b) => textOf(b).length

/* 1. 连续同型块：整页读起来像被切成条状，就是这里出来的。
 * 段落是例外：连续 4 段短文字仍是正常散文，5 段才开始像墙。 */
const maxRun = (type) => (type === 'text' ? 5 : 3)
let run = 1
for (let i = 1; i <= blocks.length; i++) {
  if (i < blocks.length && blocks[i].type === blocks[i - 1].type) {
    run++
  } else {
    if (run >= maxRun(blocks[i - 1].type)) {
      const t = blocks[i - 1].type
      add('warn', i - run, 'same-run', `${run} 个连续 ${t}，中间插一个不同型的块或删掉一个`)
    }
    run = 1
  }
}

/* 2. 首屏钩子：前 3 块里要有结论或场景，不能只有标题和铺垫 */
const first3 = blocks.slice(0, 3)
const hasHook = first3.some(
  (b) => b.type === 'callout' || b.type === 'stats' || b.type === 'compare' ||
         (b.type === 'text' && b.lead) || b.type === 'image'
)
if (!hasHook) add('warn', 0, 'hook', '前 3 块没有钩子：给 lead text（场景）或 callout（结论）')

/* 3. 分节节奏：节内块型单一 + 无 h2 跨度太长 */
const sections = []
let cur = { h2: null, start: 0, items: [] }
blocks.forEach((b, i) => {
  if (b.type === 'heading' && (b.level || 2) <= 3) {
    sections.push(cur)
    cur = { h2: b.text, start: i, items: [] }
  }
  cur.items.push({ b, i })
})
sections.push(cur)

for (const s of sections) {
  const chars = s.items.reduce((n, { b }) => n + len(b), 0)
  if (chars > MAX.sectionChars) {
    add('info', s.start, 'section-long',
      `「${s.h2 || '开头'}」跨度 ${chars} 字无 h2，叙事页建议 ≤${MAX.sectionChars}`)
  }
  if (s.items.length >= 5) {
    // 正文与标题是页面基座，不参与判断；只看承载结构的视觉块是不是单一
    const structural = s.items.filter(({ b }) => b.type !== 'text' && b.type !== 'heading')
    const counts = {}
    for (const { b } of structural) counts[b.type] = (counts[b.type] || 0) + 1
    const [topType, topN] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || []
    if (topN && topN >= 4 && topN / structural.length > MAX.sectionShare) {
      add('warn', s.start, 'section-single',
        `「${s.h2 || '开头'}」一节 ${structural.length} 个结构块里 ${topN} 个是 ${topType}，换一种块承载`)
    }
  }
}

/* 4. 视觉断档：读者连续读太多字没有停点 */
let sinceVisual = 0
blocks.forEach((b, i) => {
  if (VISUAL.has(b.type)) { sinceVisual = 0; return }
  sinceVisual += len(b)
  if (sinceVisual > MAX.gapToVisual) {
    add('info', i, 'no-visual', `距上一个视觉块已 ${sinceVisual} 字，加一个视觉锚`)
    sinceVisual = 0
  }
})

/* 5. 表格：列数、单元格长度 */
blocks.forEach((b, i) => {
  if (b.type !== 'table') return
  if (b.head.length > MAX.tableCols) {
    add('warn', i, 'table-cols', `${b.head.length} 列，${GENRE} 版式建议 ≤${MAX.tableCols} 列（否则每格都在折行）`)
  }
  b.rows.forEach((r, ri) => {
    r.forEach((c, ci) => {
      if (String(c).length > MAX.cellChars) {
        add('info', i, 'cell-long', `第 ${ri + 1} 行第 ${ci + 1} 列 ${String(c).length} 字，拆句或移到正文`)
      }
    })
  })
})

/* 6. 段落匀速：字数标准差太小说明每段一样长，读起来是机器节奏 */
const paras = blocks.filter((b) => b.type === 'text').map((b) => b.text.length)
if (paras.length >= MAX.minTextsForSd) {
  const mean = paras.reduce((a, b) => a + b, 0) / paras.length
  const sd = Math.sqrt(paras.reduce((a, b) => a + (b - mean) ** 2, 0) / paras.length)
  if (sd / mean < MAX.paraSd) {
    add('warn', 0, 'flat-paragraphs',
      `段落 ${paras.length} 个，均值 ${mean.toFixed(0)} 字、标准差 ${sd.toFixed(0)}，长短缺变化`)
  }
}

/* 7. 结尾：最后一块带评价词，多半是升华 */
const last = blocks[blocks.length - 1]
if (last && last.type === 'text') {
  const hit = CLOSING_WORDS.find((w) => last.text.includes(w))
  if (hit) add('warn', blocks.length - 1, 'closing', `结尾含「${hit}」，事说完就停，删掉这句`)
}

/* 8. 标题：模板词 */
blocks.forEach((b, i) => {
  if (b.type !== 'heading') return
  const hit = TEMPLATE_HEADINGS.find((w) => b.text.trim() === w || b.text.trim().startsWith(w))
  if (hit) add('warn', i, 'heading-template', `标题「${b.text}」是模板词，换成这节的具体结论`)
})

/* 输出 */
function report() {
  const order = { warn: 0, info: 1 }
  issues.sort((a, b) => order[a.level] - order[b.level] || a.i - b.i)
  const warns = issues.filter((x) => x.level === 'warn').length

  console.log(`\n${FILE}  [${GENRE_LABEL}]  ${blocks.length} 块  ${warns} warn / ${issues.length - warns} info\n`)
  for (const it of issues) {
    console.log(`  ${it.level === 'warn' ? '⚠' : '·'} ${it.where ?? `/blocks/${it.i}`}  ${it.rule}: ${it.msg}`)
  }
  if (!issues.length) console.log('  没有发现问题')
  return warns
}

process.exit(report() > 0 ? 1 : 0)
