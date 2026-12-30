import { whyEmpty } from '../src/render.ts'
import type { Report, Status, YearBlock } from '../src/types.ts'
import { capital, money } from '../src/values.ts'
import { capped, h, icon } from './dom.ts'
import type { Filings } from './filings.ts'

const RECENT = 12   // more years than this and the older ones wait behind a button

/** Page 2: every year in plain words, with real names. */
export function yearByYear(r: Report, filings: Filings): HTMLElement | null {
  if (!r.years.length) return null
  const figure = (name: string, value: string, cls = '') => h('div', { class: cls }, h('dt', {}, name), h('dd', {}, value))
  const row = (y: YearBlock) => h('li', { class: 'year-row' },
    h('div', { class: 'year-side' }, h('h3', {}, y.year),
      y.sales === null && y.profit === null ? h('p', { class: 'quiet' }, capital(whyEmpty(y) === 'not readable' ? 'No accounts' : whyEmpty(y)))
        : h('dl', {}, figure('Sales', y.sales === null ? 'Not usable' : money(y.sales)), y.profit !== null && figure(y.profit < 0 ? 'Loss' : 'Profit', money(y.profit), y.profit < 0 ? 'is-loss' : ''))),
    capped('ul', 'facts', y.lines.map(l => h('li', {}, h('span', {}, l.text, ' '), filings.chips(l.sources, l.text))), 12, 'lines'))
  const old = r.years.slice(0, -RECENT), list = h('ol', { class: 'years' }, ...r.years.slice(old.length).map(row))
  const earlier = old.length > 0 && h('button', { class: 'more', type: 'button', onclick: (e: Event) => {
    const rows = old.map(row)
    list.prepend(...rows)
    ;(e.currentTarget as HTMLElement).remove()
    rows[0]!.tabIndex = -1
    rows[0]!.focus()
  } }, `Show ${old.length} earlier years`)
  return h('section', { class: 'block', 'aria-labelledby': 'years-title' },
    h('div', { class: 'block-head' }, h('h2', { id: 'years-title' }, 'Year by year'), h('p', { class: 'quiet' }, 'Financial years run from April to March. Select an ID to open that filing.')),
    h('div', { class: 'card' }, earlier, list))
}

const GROUPS: [Status, string, string, 'check' | 'guess' | 'unknown' | 'note'][] = [
  ['fixed', 'Fixed', 'Safe changes that don’t alter the meaning.', 'check'],
  ['guess', 'Our best guess', 'Likely corrections. Check the original before relying on them.', 'guess'],
  ['unknown', 'We don’t know', 'Gaps and conflicts we left open.', 'unknown'],
  ['note', 'Also good to know', 'True, but not a mistake.', 'note'],
]

export function notes(r: Report, filings: Filings): HTMLElement | null {
  if (!r.issues.length) return null
  return h('section', { class: 'block', id: 'notes', 'aria-labelledby': 'notes-title', tabindex: -1 },
    h('div', { class: 'block-head' }, h('h2', { id: 'notes-title' }, 'Problems in the filings'), h('p', { class: 'quiet' }, 'What was wrong, and how we handled it.')),
    h('div', { class: 'card groups' }, ...GROUPS.flatMap(([status, title, about, mark]) => {
      const found = r.issues.filter(i => i.status === status)
      return found.length ? [h('div', { class: `group ${status}` },
        h('div', { class: 'group-side' }, h('span', { class: 'mark' }, icon(mark)), h('div', {}, h('h3', {}, title), h('p', { class: 'quiet' }, about))),
        capped('ul', 'facts', found.map(i => h('li', {}, h('span', {}, i.message, ' '), filings.chips(i.sources, i.message))), 8, 'notes'))] : []
    })))
}
