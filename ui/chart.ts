import { whyEmpty } from '../src/render.ts'
import type { YearBlock } from '../src/types.ts'
import { capital, money } from '../src/values.ts'
import { h, svg } from './dom.ts'

const SALES = 150, PROFIT = 120   // height of each plot in pixels
const short = (lakh: number): string => money(lakh).replace(' crore', ' Cr').replace(' lakh', ' L')
/** Years whose figures we changed because the filing's unit or sign looked wrong. */
const corrected = (y: YearBlock): boolean => y.lines.some(l => l.topic === 'C4' || l.topic === 'C4b')
const result = (p: number): string => p < 0 ? `loss ${money(p)}` : p > 0 ? `profit ${money(p)}` : 'no profit or loss'

/** The villain of the story marks a year whose numbers are gone. */
const inkBlot = () => svg('0 0 48 48',
  { d: 'M23 4c6-1 8 4 12 5s8 2 8 8-3 6-2 10 0 9-5 11-6-1-10 2-8 5-12 1-2-6-6-9-6-6-4-11 6-3 8-7 5-9 11-10zM42 40a3 3 0 1 1-.1 0zM6 8a2.4 2.4 0 1 1-.1 0z', fill: '#192839' },
  { d: 'M18 19a3 3 0 1 1-.1 0zM28 19a3 3 0 1 1-.1 0z', fill: '#fff' }, { d: 'M18.6 21.4a1.2 1.2 0 1 1-.1 0zM28.6 21.4a1.2 1.2 0 1 1-.1 0z', fill: '#192839' })

/** Sales above, profit below. Each has its own scale, since profit would vanish on the scale of sales. */
export function chart(years: YearBlock[]): HTMLElement | null {
  const has = years.map(y => y.sales !== null || y.profit !== null)
  const shown = years.slice(has.indexOf(true), has.lastIndexOf(true) + 1)
  if (!has.includes(true)) return null
  const max = (values: number[]) => values.reduce((a, b) => Math.max(a, b), 0)
  const topSales = max(shown.map(y => y.sales ?? 0)) || 1
  const up = max(shown.map(y => y.profit ?? 0)), down = max(shown.map(y => -(y.profit ?? 0))), range = up + down || 1
  const base = PROFIT * up / range
  const size = (value: number, scale: number) => value === 0 ? 0 : Math.max(2, Math.abs(value) * scale)

  const describe = (y: YearBlock) => {
    if (y.sales === null && y.profit === null) return `${y.year}: ${whyEmpty(y)}`
    return `${y.year}: ${y.sales === null ? 'sales not usable' : `sales ${money(y.sales)}`}, ${y.profit === null ? 'profit unknown' : result(y.profit)}${corrected(y) ? ' (corrected by us)' : ''}`
  }
  const readout = h('p', { class: 'readout', 'aria-live': 'polite' })
  const pick = (y: YearBlock, el: HTMLElement) => {
    readout.textContent = describe(y)
    plot.querySelector('.picked')?.classList.remove('picked')
    el.classList.add('picked')
  }
  const column = (y: YearBlock) => {
    const loss = (y.profit ?? 0) < 0, salesHeight = size(y.sales ?? 0, SALES / topSales), profitHeight = size(y.profit ?? 0, PROFIT / range)
    const el: HTMLElement = h('button', { class: 'year', type: 'button', 'aria-label': describe(y), onclick: () => pick(y, el), onpointerenter: () => pick(y, el), onfocus: () => pick(y, el) },
      h('span', { class: 'plot', style: { height: `${SALES}px` } }, y.sales === null ? h('span', { class: 'blot' }, h('span', { class: 'value' }, y.profit === null ? capital(whyEmpty(y)) : 'Not usable'), inkBlot())
        : h('span', { class: 'bar sales', style: { height: `${salesHeight}px` } }, h('span', { class: 'value' }, short(y.sales)))),
      h('span', { class: 'label' }, h('span', {}, y.year.slice(0, 4)), h('span', {}, y.year.slice(4) + (corrected(y) ? '*' : ''))),
      h('span', { class: 'plot signed', style: { height: `${PROFIT}px`, '--base': `${base}px` } }, y.profit !== null &&
        h('span', { class: `bar ${loss ? 'loss' : 'profit'}`, style: { height: `${profitHeight}px`, top: `${loss ? base : base - profitHeight}px` } },
          h('span', { class: 'value' }, `${loss ? '−' : ''}${short(y.profit)}`))))
    return el
  }
  const plot = h('div', { class: `columns${shown.length > 10 ? ' many' : ''}`, style: { '--n': String(shown.length) } }, ...shown.map(column))
  const scroller = h('div', { class: 'scroller' }, plot)
  pick(shown.at(-1)!, plot.lastElementChild as HTMLElement)
  // A long history opens at the latest years.
  requestAnimationFrame(() => { scroller.scrollLeft = scroller.scrollWidth })
  const key = (cls: string, text: string) => h('li', {}, h('span', { class: `swatch ${cls}` }), text)
  return h('section', { class: 'block', 'aria-labelledby': 'chart-title' },
    h('div', { class: 'block-head' }, h('h2', { id: 'chart-title' }, 'Sales and profit'),
      h('p', { class: 'quiet' }, 'Top bars show sales. Lower bars show profit or loss, on a scale of their own.')),
    h('div', { class: 'card chart' }, h('div', { class: 'chart-head' }, readout,
      h('ul', { class: 'legend' }, key('sales', 'Sales'), up > 0 && key('profit', 'Profit'), down > 0 && key('loss', 'Loss'))), scroller,
      shown.some(corrected) && h('p', { class: 'quiet footnote' }, '* We corrected this year’s figures. See ', h('a', { href: '#notes' }, 'Problems in the filings'), '.')))
}
