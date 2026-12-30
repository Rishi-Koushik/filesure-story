import type { Report, Status, YearBlock } from './types.ts'
import { number } from './values.ts'

const GROUPS: [Status, string][] = [['fixed', 'Fixed'], ['guess', 'Our best guess'], ['unknown', "We don't know"], ['note', 'Also good to know']]

const MAX_TAGS = 8   // a day with hundreds of filings should not bury its own sentence
const tags = (ids: string[]): string =>
  ids.length > MAX_TAGS ? `${ids.slice(0, MAX_TAGS).join(', ')} and ${number(ids.length - MAX_TAGS)} more` : ids.join(', ')
const tagged = ({ text, sources }: { text: string; sources: string[] }): string => sources.length ? `${text} [${tags(sources)}]` : text
const signed = (n: number): string => (n > 0 ? '+' : n < 0 ? '−' : '') + number(Math.abs(n))

/** An empty year in the chart has to say why it is empty. */
export const whyEmpty = (y: YearBlock): string =>
  y.lines.some(l => l.topic === 'C7') ? 'filings disagree' : y.lines.some(l => l.topic === 'C1') ? 'no accounts' : 'not readable'

export function render(r: Report): string {
  if (r.status !== 'ok') return `${r.message}\n`
  const sections: string[] = [r.company]
  const add = (title: string, body: string) => { if (body) sections.push(`${title}\n\n${body}`) }

  add('PAGE 1: THE STORY', [
    ...(r.headline ? [tagged(r.headline)] : []), ...r.page1.map(p => p.map(tagged).join(' ')), ...(r.key ? [r.key] : []),
  ].join('\n\n'))
  add('PAGE 2: YEAR BY YEAR', r.years.map(y => [y.year, ...y.lines.map(l => `- ${tagged(l)}`)].join('\n')).join('\n\n'))
  // From the first to the last year with a figure: a gap in between matters, a year after the last accounts does not.
  const has = r.years.map(y => y.profit !== null), charted = r.years.slice(has.indexOf(true), has.lastIndexOf(true) + 1)
  if (has.includes(true)) {
    add('PROFIT OR LOSS (₹ lakh)', charted.map(y => `${y.year}  ${y.profit === null ? whyEmpty(y) : signed(y.profit)}`).join('\n'))
  }
  add("WHAT WE FIXED, GUESSED OR DON'T KNOW", GROUPS.flatMap(([status, title]) => {
    const found = r.issues.filter(i => i.status === status)
    return found.length ? [[title, ...found.map(i => `- ${tagged({ text: i.message, sources: i.sources })}`)].join('\n')] : []
  }).join('\n\n'))
  add('HOW SURE WE ARE', r.sureness)
  return `${sections.join('\n\n\n')}\n`
}
