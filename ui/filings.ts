import { adapt } from '../src/adapt.ts'
import { isObject } from '../src/values.ts'
import { h, icon } from './dom.ts'

const MAX_CHIPS = 6, MAX_SHOWN = 20
const LABELS: Record<string, string> = {
  id: 'Filing ID', filed: 'Filed', filed_on: 'Filed on', capital_inr: 'Capital (₹)', raised_inr: 'Raised (₹)', amount_inr: 'Amount (₹)',
  paid_up_capital_lakh: 'Paid-up capital (lakh)', event_date: 'Date of event',
}
const label = (key: string): string => LABELS[key] ?? (key.charAt(0).toUpperCase() + key.slice(1)).replaceAll('_', ' ')

function show(value: unknown): string {
  const text = Array.isArray(value) ? value.map(show).join(', ') : value === null ? 'Not given' : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return text.length > 300 ? `${text.slice(0, 300)}…` : text || 'Empty'
}

/** The filings exactly as they came in the file, so a reader can check any sentence against them. */
export class Filings {
  private records: unknown[]
  private sheet = h('dialog', { class: 'sheet', 'aria-labelledby': 'sheet-title' })

  constructor(records: unknown[]) {
    this.records = records
    this.sheet.addEventListener('click', e => { if (e.target === this.sheet) this.sheet.close() })
    this.sheet.addEventListener('close', () => this.sheet.remove())
  }

  private find(id: string): unknown[] {
    const place = /^record (\d+)$/.exec(id)
    if (place) return [this.records[Number(place[1]) - 1]]
    const exact = this.records.filter(r => isObject(r) && typeof r.id === 'string' && r.id.trim() === id)
    if (exact.length) return exact
    // When two filings share an ID, the converter adds the form name to it: "F003 Accounts 2019-20".
    return this.records.filter(r => isObject(r) && id.startsWith(`${String(r.id).trim()} `) && adapt(r).some(a => isObject(a) && id.includes(String(a.form))))
  }

  open(ids: string[], sentence: string): void {
    const cards = ids.slice(0, MAX_SHOWN).flatMap(id => {
      const found = this.find(id)
      return found.length ? found.map((r, i) => this.card(found.length > 1 ? `${id}, copy ${i + 1} of ${found.length}` : id, r)) : [h('p', {}, `${id} could not be found in the file.`)]
    })
    this.sheet.replaceChildren(
      h('div', { class: 'sheet-head' },
        h('h2', { id: 'sheet-title' }, ids.length === 1 ? 'The filing behind this' : 'The filings behind this'),
        h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Close', onclick: () => this.sheet.close() }, icon('close'))),
      h('p', { class: 'sheet-quote' }, sentence),
      h('p', { class: 'quiet' }, 'Shown as filed, before any corrections.'),
      ...cards,
      ...(ids.length > MAX_SHOWN ? [h('p', { class: 'quiet' }, `And ${(ids.length - MAX_SHOWN).toLocaleString('en-IN')} more filings.`)] : []))
    document.body.append(this.sheet)
    this.sheet.showModal()
    this.sheet.scrollTop = 0
  }

  private card(title: string, record: unknown): HTMLElement {
    const rows = isObject(record) ? Object.entries(record).flatMap(([k, v]) => k === 'data' && isObject(v) ? Object.entries(v) : [[k, v] as const]) : [['value', record] as const]
    return h('section', { class: 'filing' }, h('h3', {}, title),
      h('dl', {}, ...rows.filter(([k]) => k !== 'id').slice(0, 30).map(([k, v]) => h('div', {}, h('dt', {}, label(k)), h('dd', {}, show(v))))))
  }

  /** One small button per filing. */
  chips(ids: string[], sentence: string): HTMLElement | null {
    if (!ids.length) return null
    const more = ids.length - MAX_CHIPS
    return h('span', { class: 'chips' },
      ...ids.slice(0, MAX_CHIPS).map(id => h('button', { class: 'chip', type: 'button', 'aria-label': `Open filing ${id}`, onclick: () => this.open([id], sentence) }, id)),
      more > 0 && h('button', { class: 'chip', type: 'button', onclick: () => this.open(ids, sentence) }, `+${more.toLocaleString('en-IN')} more`))
  }
}
