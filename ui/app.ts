import { buildReport } from '../src/convert.ts'
import { isObject, tidyText } from '../src/values.ts'
import { chart } from './chart.ts'
import { notes, yearByYear } from './details.ts'
import { h, icon } from './dom.ts'
import { Filings } from './filings.ts'
import { scene } from './pictures.ts'
import { SAMPLES } from './samples.ts'
import type { Sample } from './samples.ts'
import { storyPanel } from './story.ts'

const MAX_BYTES = 10 * 1024 * 1024
const SECTIONS = ['Overview', 'Story', 'Directors', 'Documents', 'Financials', 'Funding', 'Charges', 'Annual return', 'Annual filings', 'GST', 'EPFO']
const main = document.getElementById('main')!
const live = h('p', { class: 'sr-only', role: 'status' })
document.body.append(live)
let own: Sample[] = []   // companies from a file the reader opened

const parse = (text: string): unknown => { try { return JSON.parse(text.replace(/^\uFEFF/, '')) } catch { return undefined } }

// ---- Choosing a company ----

function picker(current: string): HTMLElement {
  const all = [...own, ...SAMPLES], groups = [...new Set(all.map(s => s.group))]
  const select = h('select', { id: 'company', onchange: () => go(select.value) }, ...groups.map(g =>
    h('optgroup', { label: g }, ...all.filter(s => s.group === g).map(s => h('option', { value: s.id, selected: s.id === current }, s.name)))))
  return h('div', { class: 'picker' }, h('label', { for: 'company' }, 'Company'), select, openButton('secondary'))
}

const input = h('input', { type: 'file', accept: '.json,application/json', class: 'sr-only', tabindex: -1, 'aria-hidden': 'true', onchange: () => {
  const file = input.files?.[0]
  input.value = ''
  if (file) void openFile(file)
} })
document.body.append(input)
const openButton = (cls: string) => h('button', { class: cls, type: 'button', onclick: () => input.click() }, icon('open'), 'Open a file')

async function openFile(file: File): Promise<void> {
  if (file.size > MAX_BYTES) return problem('This file is too big to open', `It is ${Math.round(file.size / 1024 / 1024)} MB. The limit is 10 MB. A single company's filings are normally far smaller.`)
  let text: string
  try { text = await file.text() } catch { return problem('We couldn’t read this file', 'It may have been moved or renamed. Choose it again.') }
  own = split(text, tidyText(file.name) || 'Your file')
  go('own-0')
}

/** A file may hold several companies, each with its own filings. Then each becomes a choice of its own. */
function split(text: string, fileName: string): Sample[] {
  const data = parse(text), group = `From ${fileName}`
  const nameOf = (d: unknown, fallback: string) => {
    const c = isObject(d) ? isObject(d.company) ? d.company.name : d.company : undefined
    return (typeof c === 'string' && tidyText(c)) || fallback
  }
  if (isObject(data) && !('filings' in data)) {
    const parts = Object.entries(data).filter(([, d]) => isObject(d) && Array.isArray(d.filings))
    if (parts.length) return parts.map(([key, d], i) => ({ id: `own-${i}`, name: nameOf(d, tidyText(key)), group, text: JSON.stringify(d) }))
  }
  return [{ id: 'own-0', name: nameOf(data, fileName), group, text }]
}

function go(id: string): void {
  if (location.hash === `#${id}`) render()
  else location.hash = id
}

// ---- The page ----

function frame(id: string, name: string, facts: string[], ...content: (Node | null)[]): void {
  document.title = `${name}: company story`
  main.replaceChildren(
    picker(id),
    h('div', { class: 'company' }, h('h1', {}, name), facts.length > 0 && h('ul', { class: 'quiet' }, ...facts.map(f => h('li', {}, f)))),
    h('nav', { class: 'tabs', 'aria-label': 'Company sections' }, h('ul', {}, ...SECTIONS.map(s => h('li', {}, s === 'Story'
      ? h('a', { href: '#story-title', 'aria-current': 'page', onclick: (e: Event) => e.preventDefault() }, s)
      : h('span', { title: 'Not part of this concept' }, s))))),
    ...content.filter((c): c is Node => !!c))
}

function render(): void {
  const all = [...own, ...SAMPLES], wanted = decodeURIComponent(location.hash.slice(1))
  const sample = all.find(s => s.id === wanted) ?? SAMPLES[0]!
  const data = parse(sample.text), r = buildReport(sample.text)
  if (r.status !== 'ok') {
    const broken = r.status === 'broken'
    const why = !broken ? 'This company has no filings yet, so there is no story to tell.'
      : data === undefined ? 'This file isn’t valid JSON. It may be damaged, or the download may have stopped early.' : 'The file opened, but it has no list called “filings”.'
    return frame(sample.id, r.company === 'This company' ? sample.name : r.company, [], nothing(broken ? 'We couldn’t open this ledger' : 'This ledger is blank', why, broken ? 'E2' : 'E1'))
  }
  const records = isObject(data) && Array.isArray(data.filings) ? data.filings : [], company = isObject(data) && isObject(data.company) ? data.company : {}
  const given = (key: string) => typeof company[key] === 'string' ? [tidyText(company[key])] : []
  const facts = [...given('cin'), ...given('industry'), ...given('state'), `${records.length.toLocaleString('en-IN')} ${records.length === 1 ? 'filing' : 'filings'}`, ...(own.includes(sample) ? [] : ['Made-up company'])]
  const filings = new Filings(records)
  const tell = (report: typeof r): HTMLElement => {
    const panel = storyPanel(report, filings, () => {
      const next = tell(buildReport(sample.text))
      next.classList.add('retold')
      panel.replaceWith(next)
      next.querySelector<HTMLElement>('#again')?.focus({ preventScroll: true })
      live.textContent = 'The story has new words.'
    })
    return panel
  }
  frame(sample.id, r.company === 'This company' ? sample.name : r.company, facts, tell(r), chart(r.years), yearByYear(r, filings), notes(r, filings))
}

function nothing(title: string, why: string, topic: string): HTMLElement {
  return h('section', { class: 'nothing' }, scene([topic], 'shop'), h('h2', {}, title), h('p', {}, why),
    h('div', { class: 'actions' }, openButton('primary'), h('button', { class: 'secondary', type: 'button', onclick: () => go('tarangini') }, 'See an example')))
}

function problem(title: string, why: string): void {
  frame('', title, [], nothing('Nothing was opened', why, 'E2'))
  live.textContent = `${title}. ${why}`
}

// The hash names a company. In-page links such as #notes only scroll.
addEventListener('hashchange', () => {
  const id = location.hash.slice(1)
  if (id && document.getElementById(id) && ![...own, ...SAMPLES].some(s => s.id === id)) return
  render()
  scrollTo(0, 0)
})
main.addEventListener('click', e => {
  const link = (e.target as Element).closest<HTMLAnchorElement>('a[href="#notes"]')
  if (!link) return
  e.preventDefault()   // keeps the company in the address
  const target = document.getElementById('notes')
  target?.scrollIntoView()
  target?.focus({ preventScroll: true })
})

// ---- Dropping a file anywhere on the page ----

let depth = 0
const hasFile = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
addEventListener('dragenter', e => { if (hasFile(e)) { depth++; document.body.classList.add('dropping') } })
addEventListener('dragleave', e => { if (hasFile(e) && --depth <= 0) { depth = 0; document.body.classList.remove('dropping') } })
addEventListener('dragover', e => { if (hasFile(e)) e.preventDefault() })
addEventListener('drop', e => {
  if (!hasFile(e)) return
  e.preventDefault()
  depth = 0
  document.body.classList.remove('dropping')
  const file = e.dataTransfer?.files[0]
  if (file) void openFile(file)
})

render()
