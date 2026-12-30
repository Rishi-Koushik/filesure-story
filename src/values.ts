const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const DAY = 86_400_000

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// ---- Dates ----

export interface ParsedDate { iso: string; reformatted: boolean; ambiguous: boolean }

/** Builds YYYY-MM-DD, or null if there is no such day (30 February) or the year is not plausible. */
export function isoDate(year: number, month: number, day: number): string | null {
  const d = new Date(Date.UTC(year, month - 1, day))
  const real = d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
  return real && year >= 1800 && year <= 2100 ? d.toISOString().slice(0, 10) : null
}

export function parseDate(value: unknown): ParsedDate | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (m) {
    const iso = isoDate(Number(m[1]), Number(m[2]), Number(m[3]))
    return iso ? { iso, reformatted: false, ambiguous: false } : null
  }
  m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text)
  if (!m) return null
  // Indian filings write the day first. If both parts could be a month, say so instead of hiding it.
  const [day, month] = [Number(m[1]), Number(m[2])]
  const iso = isoDate(Number(m[3]), month, day)
  return iso ? { iso, reformatted: true, ambiguous: day <= 12 && month <= 12 && day !== month } : null
}

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / DAY)
export const longDate = (iso: string): string => `${Number(iso.slice(8))} ${monthYear(iso)}`
export const monthYear = (iso: string): string => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`

// ---- Financial years (April to March, written "2019-20") ----

export const yearLabel = (start: number): string => `${start}-${String((start + 1) % 100).padStart(2, '0')}`
export const yearStart = (label: string): number => Number(label.slice(0, 4))
export const yearEnd = (label: string): string => `${yearStart(label) + 1}-03-31`

export function yearOf(iso: string): string {
  const year = Number(iso.slice(0, 4))
  return yearLabel(Number(iso.slice(5, 7)) >= 4 ? year : year - 1)
}

export function parseYear(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value.trim())) return null
  const label = value.trim(), start = yearStart(label)
  return label === yearLabel(start) && start >= 1800 && start <= 2100 ? label : null
}

/** ["2018-19","2019-20","2023-24"] -> "2018-19 to 2019-20 and 2023-24", so long lists stay short. */
export function yearRanges(years: string[]): string {
  const runs: string[][] = []
  for (const y of years) {
    const run = runs.at(-1), last = run?.at(-1)
    if (run && last && yearStart(y) === yearStart(last) + 1) run.push(y)
    else runs.push([y])
  }
  return joinList(runs.map(r => r.length > 1 ? `${r[0]} to ${r.at(-1)}` : `${r[0]}`))
}

// ---- Money ----

const LAKHS_PER: Record<string, number> = { rupee: 1 / 100_000, lakh: 1, crore: 100 }
export const unitName = (unit: unknown): string | null => {
  const name = typeof unit === 'string' ? unit.trim().toLowerCase().replace(/s$/, '') : ''
  return Object.hasOwn(LAKHS_PER, name) ? name : null
}
/** Rounding to 5 decimals (one rupee) removes noise such as 6.38 * 100 = 638.0000000001. */
export const toLakh = (amount: number, unit: string): number => round(amount * (LAKHS_PER[unit] ?? 1), 5)
export const round = (n: number, places: number): number => Number(n.toFixed(places))

// Building a formatter is slow, so one is shared by every number.
const INDIAN = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
export const number = (n: number): string => INDIAN.format(n)
/** Size only: the sentence says whether it was a profit or a loss. */
export function money(lakh: number): string {
  const size = Math.abs(lakh)
  if (size < 1) return `₹${number(Math.round(size * 100_000))}`
  return round(size, 2) < 100 ? `₹${number(size)} lakh` : `₹${number(size / 100)} crore`
}

// ---- Words ----

export const count = (n: number): string => WORDS[n] ?? number(n)
export const plural = (n: number, one: string, many = `${one}s`): string => `${number(n)} ${n === 1 ? one : many}`
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
export const wordCount = (s: string): number => s.split(/\s+/).filter(Boolean).length
export const joinList = (items: string[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
/** "a, or b": for versions that exclude each other. Shows at most three. */
export const either = (items: string[]): string =>
  (items.length > 3 ? [...items.slice(0, 2), `${items.length - 2} other versions`] : items).join(', or ')
/** Names at most three people, so one crowded filing cannot flood a sentence. */
export const nameList = (names: string[]): string =>
  joinList(names.length > 3 ? [...names.slice(0, 2), `${names.length - 2} others`] : names)
/** Makes text from a file safe to print: one line, limited length. */
export function tidyText(value: string, max = 80): string {
  const text = [...value.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim()]
  return text.length > max ? `${text.slice(0, max - 1).join('')}…` : text.join('')
}
