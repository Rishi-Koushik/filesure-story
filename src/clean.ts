import type { Accounts, CleanData, Filing, Disputed, Issue, Loan, Owners, Spoiled } from './types.ts'
import {
  daysBetween, isObject, isoDate, longDate, money, parseDate, parseYear, plural, tidyText, toLakh, unitName, yearEnd,
  yearLabel, yearOf, yearRanges, yearStart, either,
} from './values.ts'

const TOO_FAR = 20      // a real year rarely differs this much from both years beside it
const CLOSE_ENOUGH = 5  // how near a rescaled figure must land to be believed
const FAR_DAYS = 90     // a date this far out of step with its ID is worth a warning

const FORMS: Record<string, Filing['kind']> = {
  'incorporation': 'born', 'accounts': 'accounts', 'annual return': 'owners', 'share allotment': 'shares',
  'loan registered': 'loan', 'loan repaid': 'repaid', 'director left': 'left', 'director joined': 'joined',
}

/** Each step below fixes one kind of problem and reports it. The order matters: later steps rely on earlier ones. */
export function clean(company: string, records: unknown[]): CleanData {
  const issues: Issue[] = [], spoiled: Spoiled[] = [], disputed: Disputed[] = []
  let filings = readRecords(records, issues, spoiled)
  filings = dropRepeats(filings, issues)
  filings = fixSigns(filings, spoiled, issues)
  filings = pickOnePerYear(filings, disputed, issues)
  fixUnits(filings, issues)
  checkOrder(filings, issues)
  checkIds(filings, issues)
  checkPeopleAndLoans(company, filings, issues)
  checkOwners(company, filings, issues)
  checkProfits(filings, issues)
  const missingYears = findGaps(filings, [...spoiled, ...disputed], issues)
  return { company, filings, spoiled, disputed, missingYears, issues }
}

export const accountsOf = (filings: Filing[]): Accounts[] =>
  filings.filter(f => f.kind === 'accounts').sort((a, b) => a.year.localeCompare(b.year))
export const ownersOf = (filings: Filing[]): Owners[] =>
  filings.filter(f => f.kind === 'owners').sort((a, b) => a.year.localeCompare(b.year))
/** The day the filing says it happened. */
export const givenDate = (f: Filing): string => f.event ?? f.filed
/** The date to tell the story by: our best guess if the given one is impossible. */
export const storyDate = (f: Filing): string => f.badDate?.guess ?? givenDate(f)
export const byDate = (a: Filing, b: Filing): number =>
  storyDate(a).localeCompare(storyDate(b)) || a.id.localeCompare(b.id, 'en', { numeric: true })

function groupBy<T>(items: T[], key: (item: T) => string): T[][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const group = groups.get(key(item))
    if (group) group.push(item)
    else groups.set(key(item), [item])
  }
  return [...groups.values()]
}

// ---- 1. Read each record, and put dates and money in one format ----

class BadField extends Error {}

function readRecords(records: unknown[], issues: Issue[], spoiled: Spoiled[]): Filing[] {
  const filings: Filing[] = []
  const reformatted: string[] = [], ambiguous: string[] = [], converted: string[] = []
  records.forEach((raw, i) => {
    let id = `record ${i + 1}`
    try {
      if (!isObject(raw)) throw new BadField('it is not a filing')
      if (typeof raw.id === 'string' && raw.id.trim()) id = tidyText(raw.id, 30)
      const f = readRecord(id, raw)
      const date = parseDate(raw.filed)
      if (date?.ambiguous) ambiguous.push(id)
      else if (date?.reformatted) reformatted.push(id)
      if (f.kind === 'accounts' && f.unit !== 'lakh') converted.push(id)
      if (f.kind === 'other') {
        issues.push({ code: 'unknown-form', status: 'unknown', message: `We don't have a story for “${f.form}” filings yet.`, sources: [id] })
      }
      filings.push(f)
    } catch (e) {
      if (!(e instanceof BadField)) throw e
      const kept = isObject(raw) && keepRemains(id, raw, e.message, spoiled)
      issues.push({ code: 'unreadable-record', status: 'unknown', message: `One filing was left out${kept ? ', apart from its profit figure,' : ''} because ${e.message}.`, sources: [id] })
    }
  })
  const add = (ids: string[], code: Issue['code'], status: Issue['status'], message: string) => {
    if (ids.length) issues.push({ code, status, message, sources: [...new Set(ids)] })
  }
  add(reformatted, 'date-format', 'fixed', 'Dates written in a different style were rewritten to match the rest.')
  add(ambiguous, 'date-format', 'guess', 'Some dates could be read two ways. We read them as day first, then month.')
  add(converted, 'unit-converted', 'fixed', 'Accounts came in different units. All amounts are now shown in lakh and crore.')
  return filings
}

/** If the year and form of an unreadable filing are clear, its year can still say that something is there. Returns true if a profit was saved. */
function keepRemains(id: string, raw: Record<string, unknown>, problem: string, spoiled: Spoiled[]): boolean {
  const date = parseDate(raw.filed), year = parseYear(raw.financial_year) ?? (date && yearOf(date.iso))
  if (!year || typeof raw.form !== 'string' || !tidyText(raw.form)) return false
  const form = tidyText(raw.form), unit = unitName(raw.unit), { revenue, profit } = raw
  // A bad sales figure does not make the profit beside it wrong.
  const badSales = typeof revenue !== 'number' || revenue < 0
  const usable = form.toLowerCase() === 'accounts' && badSales && unit && typeof profit === 'number' && Math.abs(profit) <= 1e8
  spoiled.push({ id, form, year, problem, profit: usable ? toLakh(profit, unit) : null })
  return !!usable
}

const label = (field: string): string => ({ filed: 'filing date', capital_inr: 'capital', financial_year: 'financial year' })[field] ?? field.replace(/_inr$/, '')

function readRecord(id: string, raw: Record<string, unknown>): Filing {
  const text = (field: string): string => {
    const value = raw[field], clean = typeof value === 'string' ? tidyText(value) : ''
    if (!clean) throw new BadField(`the ${label(field)} is missing or not text`)
    return clean
  }
  const amount = (field: string, min: number): number => {
    const value = raw[field]
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new BadField(`the ${label(field)} value is missing or not a number`)
    if (value < min || Math.abs(value) > 1e15) throw new BadField(`the ${label(field)} value can't be right`)
    return value
  }
  const whole = (field: string): number => {
    const value = amount(field, 1)
    if (!Number.isInteger(value)) throw new BadField(`the ${label(field)} value is not a whole number`)
    return value
  }
  const financialYear = (): string => {
    const year = parseYear(raw.financial_year)
    if (!year) throw new BadField('the financial year is missing or not valid')
    return year
  }

  const form = text('form')
  const date = parseDate(raw.filed)
  if (!date) throw new BadField('the filing date is missing or not a real date')
  const event = raw.event === undefined || raw.event === null ? undefined : parseDate(raw.event)
  if (event === null) throw new BadField('the event date is not a real date')
  const base = { id, form, filed: date.iso, ...(event ? { event: event.iso } : {}), ...(parseYear(raw.financial_year) === yearOf(date.iso) ? { dateConfirmed: true } : {}) }
  const formKey = form.toLowerCase()
  const kind = Object.hasOwn(FORMS, formKey) ? FORMS[formKey] : 'other'
  switch (kind) {
    case 'born': {
      const names = Array.isArray(raw.directors) ? raw.directors : []
      const directors = names.map(n => typeof n === 'string' ? tidyText(n) : '')
      if (!directors.length || directors.includes('')) throw new BadField('the directors are missing or not names')
      return { ...base, kind, directors, capital: toLakh(amount('capital_inr', 0), 'rupee') }
    }
    case 'accounts': {
      const unit = unitName(raw.unit)
      if (!unit) throw new BadField('the unit is missing or not rupees, lakhs or crores')
      const sales = toLakh(Math.abs(amount('revenue', -Infinity)), unit), profit = toLakh(amount('profit', -Infinity), unit)
      if (Math.max(sales, Math.abs(profit)) > 1e10) throw new BadField('the figures are too large to believe')
      const note = typeof raw.note === 'string' ? tidyText(raw.note, 120) : ''
      return { ...base, kind, year: financialYear(), unit, sales, profit, note, ...(Number(raw.revenue) < 0 ? { minus: true } : {}), revised: raw.revised === true || /revis/i.test(note) }
    }
    case 'owners': return { ...base, kind, year: financialYear(), owners: whole('shareholders') }
    case 'shares': return { ...base, kind, shares: whole('shares'), raised: toLakh(amount('raised_inr', 0), 'rupee') }
    case 'loan':
    case 'repaid': return { ...base, kind, lender: text('lender'), amount: toLakh(amount('amount_inr', 1), 'rupee') }
    case 'left':
    case 'joined': return { ...base, kind, name: text('name') }
    default: return { ...base, kind: 'other' }
  }
}

// ---- 2. The same filing twice ----

const latestFirst = (a: Filing, b: Filing): number => b.filed.localeCompare(a.filed) || b.id.localeCompare(a.id, 'en', { numeric: true })

/** What a filing is about. Two filings with one ID but different subjects are two real filings. */
const subject = (f: Filing): string => [f.id, f.kind, 'year' in f ? f.year : '', 'name' in f ? f.name.toLowerCase() : ''].join('|')
const isBoard = (f: Filing): boolean => f.kind === 'left' || f.kind === 'joined'

/** Keeps both filings when an ID was reused, and adds the form name so a reader can tell them apart. */
function separateSharedIds(filings: Filing[], issues: Issue[]): void {
  for (const group of groupBy(filings, f => f.id)) {
    // One board form may list several people, so that is not a clash.
    if (new Set(group.map(subject)).size < 2 || group.every(isBoard)) continue
    const id = group[0]!.id
    for (const f of group) f.id = `${id} ${f.form}${'year' in f ? ` ${f.year}` : ''}`
    issues.push({ code: 'conflict', status: 'fixed', message: `Different filings share the ID ${id}. We kept them all and added the form name to tell them apart.`, sources: [...new Set(group.map(f => f.id))] })
  }
}

function dropRepeats(filings: Filing[], issues: Issue[]): Filing[] {
  separateSharedIds(filings, issues)
  return groupBy(filings, subject).flatMap(group => {
    const [keep, ...rest] = group.sort(latestFirst) as [Filing, ...Filing[]]
    if (!rest.length) return keep
    // Accounts in different units can still be the same filing, so the unit is ignored.
    const content = (f: Filing) => JSON.stringify({ ...f, unit: undefined })
    const same = rest.every(f => content(f) === content(keep))
    // Different figures for one year are weighed up in the next step, whatever their IDs are.
    if (!same && (keep.kind === 'accounts' || keep.kind === 'owners')) return groupBy(group, content).map(g => g[0]!)
    issues.push(same
      ? { code: 'duplicate', status: 'fixed', message: 'The same filing was listed more than once. We counted it once.', sources: [keep.id] }
      : { code: 'conflict', status: 'unknown', message: 'Filings share an ID but say different things. We used the later one.', sources: [keep.id] })
    return keep
  })
}

// ---- 3. Two filings for one year ----

export const result = (profit: number): string => profit < 0 ? `a loss of ${money(profit)}` : profit > 0 ? `a profit of ${money(profit)}` : 'no profit or loss'

/** Sales cannot be negative. If the size fits the years around it, the minus is probably a slip; if not, we can't use it. */
function fixSigns(filings: Filing[], spoiled: Spoiled[], issues: Issue[]): Filing[] {
  const good = accountsOf(filings).filter(a => !a.minus)
  return filings.filter(a => {
    if (a.kind !== 'accounts' || !a.minus) return true
    const before = good.findLast(g => g.year < a.year)?.year, after = good.find(g => g.year > a.year)?.year
    const beside = good.filter(g => g.year === before || g.year === after)
    const fits = beside.length > 0 && beside.every(g => Math.max(g.sales / a.sales, a.sales / g.sales) <= CLOSE_ENOUGH)
    if (fits && !good.some(g => g.year === a.year)) {
      issues.push({ code: 'wrong-sign', status: 'guess', message: `The ${a.year} accounts say sales were minus ${money(a.sales)}. Sales can't be negative, and the size fits the years around it, so we read it as ${money(a.sales)}.`, sources: [a.id] })
      return true
    }
    const problem = "the revenue value can't be right"
    spoiled.push({ id: a.id, form: a.form, year: a.year, problem, profit: a.profit })
    issues.push({ code: 'unreadable-record', status: 'unknown', message: `One filing was left out, apart from its profit figure, because ${problem}.`, sources: [a.id] })
    return false
  })
}

const versionOf = (f: Accounts | Owners): string => f.kind === 'owners' ? plural(f.owners, 'owner') : `sales of ${money(f.sales)} with ${result(f.profit)}`

function pickOnePerYear(filings: Filing[], disputed: Disputed[], issues: Issue[]): Filing[] {
  // Nothing says which version is right, so the year stays blank and every version is shown.
  const dispute = (group: (Accounts | Owners)[]): [] => {
    const oldestFirst = [...group].reverse(), { form, year } = group[0]!
    const versions = [...new Set(oldestFirst.map(versionOf))], sources = [...new Set(oldestFirst.map(f => f.id))]
    disputed.push({ form, year, versions, sources })
    issues.push({ code: 'conflict', status: 'unknown', message: `“${form}” filings for ${year} disagree, and none is marked as revised: ${either(versions)}. We can't tell which is right, so we left the year blank.`, sources })
    return []
  }
  const rest = filings.filter(f => f.kind !== 'accounts' && f.kind !== 'owners' && f.kind !== 'born')
  const accounts = groupBy(accountsOf(filings), a => a.year).flatMap(group => {
    group.sort((a, b) => Number(b.revised) - Number(a.revised) || latestFirst(a, b))
    const [newest, old] = group as [Accounts, Accounts | undefined]
    if (!old) return newest
    if (group.every(a => a.sales === newest.sales && a.profit === newest.profit)) {
      issues.push({ code: 'duplicate', status: 'fixed', message: `The ${newest.year} accounts were filed more than once with the same figures. We counted them once.`, sources: group.map(a => a.id).reverse() })
      return group.at(-1)!
    }
    if (!newest.revised) return dispute(group)
    const keep = newest
    keep.replaced = old
    issues.push({
      code: 'revised', status: 'fixed', sources: [...new Set(group.map(a => a.id).reverse())],
      message: `The ${keep.year} accounts were revised. We used the new figures: sales of ${money(keep.sales)} and ${result(keep.profit)}, instead of ${money(old.sales)} and ${result(old.profit)}.`,
    })
    return keep
  })
  const owners = groupBy(ownersOf(filings), o => o.year).flatMap(group => {
    const [keep, ...others] = group.sort(latestFirst) as [Owners, ...Owners[]]
    return others.some(o => o.owners !== keep.owners) ? dispute(group) : keep
  })
  const [born, ...extra] = filings.filter(f => f.kind === 'born').sort(byDate)
  if (born && extra.length) {
    issues.push({ code: 'conflict', status: 'unknown', message: 'The company was incorporated more than once in this file. We used the earliest filing.', sources: [born.id, ...extra.map(b => b.id)] })
  }
  return [...(born ? [born] : []), ...accounts, ...owners, ...rest].sort(byDate)
}

// ---- 4. The right number with the wrong unit ----

/** The factor that makes `value` fit its neighbours, or null if it already looks fine. */
function rescale(value: number, neighbours: number[]): number | null {
  if (value <= 0 || !neighbours.length || neighbours.some(n => n <= 0)) return null
  const factor = neighbours.every(n => n / value > TOO_FAR) ? 100 : neighbours.every(n => value / n > TOO_FAR) ? 1 / 100 : null
  if (!factor) return null
  const fits = neighbours.every(n => Math.max(n / (value * factor), (value * factor) / n) <= CLOSE_ENOUGH)
  return fits ? factor : null
}

function fixUnits(filings: Filing[], issues: Issue[]): void {
  const all = accountsOf(filings)
  const factors = all.map((a, i) => {
    const [before, after] = [all[i - 1], all[i + 1]]
    return before && after ? rescale(a.sales, [before.sales, after.sales]) : null
  })
  all.forEach((a, i) => {
    const factor = factors[i]
    if (!factor) return
    a.unitFix = { fromSales: a.sales }
    a.sales = toLakh(a.sales * factor, 'lakh')
    a.profit = toLakh(a.profit * factor, 'lakh')
    issues.push({
      code: 'wrong-unit', status: 'guess', sources: [a.id],
      message: `The ${a.year} accounts say sales were ${money(a.unitFix.fromSales)}, about 100 times out of line with the years around them. We think the unit is wrong and read it as ${money(a.sales)}. Profit was corrected the same way.`,
    })
  })
  // The first and last years have one neighbour. That is enough to raise a doubt but not to change a figure.
  const ends = all.length > 1 ? [[all[0], all[1]], [all.at(-1), all.at(-2)]] as [Accounts, Accounts][] : []
  for (const [a, beside] of ends) {
    if (a.unitDoubt || beside.unitDoubt || !rescale(a.sales, [beside.sales])) continue
    a.unitDoubt = true
    issues.push({ code: 'wrong-unit', status: 'unknown', message: `Sales in ${a.year} are about 100 times out of line with ${beside.year}. The unit may be wrong. We did not change it.`, sources: [a.id, beside.id] })
  }
}

// ---- 5. Dates that cannot be true ----

/** Filings whose IDs follow one numbering series, in number order. */
function numbered(filings: Filing[]): { f: Filing; n: number }[] {
  const parsed = filings.flatMap(f => {
    const m = /^([A-Za-z-]*)(\d{1,15})$/.exec(f.id)
    return m ? [{ f, prefix: m[1], n: Number(m[2]) }] : []
  })
  return new Set(parsed.map(p => p.prefix)).size === 1 ? parsed.sort((a, b) => a.n - b.n) : []
}

/** The form was filed soon after the event, so the latest matching day before filing is the likely one. */
function guessEvent(f: Filing, after: string): string | null {
  for (let y = Number(f.filed.slice(0, 4)); f.event && y >= Number(after.slice(0, 4)); y--) {
    const date = isoDate(y, Number(f.event.slice(5, 7)), Number(f.event.slice(8)))
    if (date && date <= f.filed) return date >= after && daysBetween(date, f.filed) <= FAR_DAYS ? date : null
  }
  return null
}

/** Keeps the day and month, and looks for the one year that fits between the filings numbered on either side. */
function guessDate(f: Filing, filings: Filing[], after: string): string | null {
  const series = numbered(filings.filter(x => x === f || !x.badDate))
  const i = series.findIndex(x => x.f === f)
  const [before, next] = [series[i - 1]?.f.filed, series[i + 1]?.f.filed]
  if (i < 0 || !before || !next) return null
  const fits: string[] = []
  for (let y = Number(before.slice(0, 4)); y <= Number(next.slice(0, 4)); y++) {
    const date = isoDate(y, Number(f.filed.slice(5, 7)), Number(f.filed.slice(8)))
    if (date && date >= before && date <= next && date >= after) fits.push(date)
  }
  return fits.length === 1 ? fits[0]! : null
}

function checkOrder(filings: Filing[], issues: Issue[]): void {
  const flag = (f: Filing, reason: string, after: string, sources: string[]) => {
    if (f.badDate) return
    const why = f.event ? `The form was filed on ${longDate(f.filed)}, which` : 'Its place in the filing list'
    f.badDate = { reason, guess: null, why }
    const guess = f.badDate.guess = f.event ? guessEvent(f, after) : guessDate(f, filings, after)
    issues.push({
      code: 'impossible-order', status: guess ? 'guess' : 'unknown', sources,
      message: `The “${f.form}” filing is dated ${longDate(givenDate(f))}, ${reason}. ` +
        (guess ? `${why} suggests ${longDate(guess)}, so we used that.` : 'We could not work out the right date.'),
    })
  }
  const born = filings.find(f => f.kind === 'born')
  if (born) {
    const early = filings.filter(f => givenDate(f) < givenDate(born))
    // If most filings come before the incorporation, the incorporation date is the odd one out.
    if (early.length > (filings.length - 1) / 2) flag(born, 'after most of the other filings', '', [born.id])
    else for (const f of early) flag(f, 'before the company was started', givenDate(born), [f.id, born.id])
  }
  const firstLoan = new Map<string, Filing>()
  for (const f of filings) if (f.kind === 'loan' && !firstLoan.has(f.lender.toLowerCase())) firstLoan.set(f.lender.toLowerCase(), f)
  for (const f of filings) {
    if (f.kind === 'accounts' && f.filed <= yearEnd(f.year)) flag(f, `before the ${f.year} financial year ended`, yearEnd(f.year), [f.id])
    const loan = f.kind === 'repaid' ? firstLoan.get(f.lender.toLowerCase()) : undefined
    if (loan && givenDate(f) < givenDate(loan)) flag(f, 'before the loan was registered', givenDate(loan), [f.id, loan.id])
    if (f.event && f.event > f.filed) flag(f, 'after the form reporting it was filed', born ? givenDate(born) : '', [f.id])
  }
  filings.sort(byDate)
}

function checkIds(filings: Filing[], issues: Issue[]): void {
  const series = numbered(filings.filter(f => !f.dateConfirmed && (!f.badDate || f.event)))
  const gap = (i: number): number => {
    const [a, b, c] = [series[i - 1]?.f.filed, series[i]?.f.filed, series[i + 1]?.f.filed]
    if (!a || !b || !c) return 0
    const [low, high] = a < c ? [a, c] : [c, a]
    return Math.max(0, daysBetween(b, low), daysBetween(high, b))
  }
  const report = (f: Filing, days: number) => issues.push(days > FAR_DAYS
    ? { code: 'id-date-mismatch', status: 'unknown', message: `This filing's date is ${plural(days, 'day')} out of step with its ID. The date may be wrong.`, sources: [f.id] }
    : { code: 'id-date-mismatch', status: 'fixed', message: `Small note: this filing's date is ${plural(days, 'day')} out of step with its ID. We kept the date.`, sources: [f.id] })
  // One bad date makes its neighbours look wrong too, so take out the worst and measure again.
  for (let pass = 0; pass < 500; pass++) {
    let worst = 0, at = -1
    for (let i = 1; i < series.length - 1; i++) if (gap(i) > worst) { worst = gap(i); at = i }
    if (worst <= FAR_DAYS) break
    report(series[at]!.f, worst)
    series.splice(at, 1)
  }
  series.forEach((s, i) => { if (gap(i) > 0) report(s.f, gap(i)) })
}

// ---- 6. People and loans that do not add up ----

/** An LLP has partners and its own forms, so company forms under an LLP name need a second look. */
export const isLLP = (company: string): boolean => /\bLLP\.?$/i.test(company)

function checkPeopleAndLoans(company: string, filings: Filing[], issues: Issue[]): void {
  const add = (message: string, sources: string[]) => issues.push({ code: 'people-loans', status: 'unknown', message, sources })
  const born = filings.find(f => f.kind === 'born')
  if (born && isLLP(company)) {
    issues.push({ code: 'form-mismatch', status: 'unknown', message: 'The name says this is an LLP, but the filing is a company incorporation that lists directors. An LLP has partners. Check which one it is.', sources: [born.id] })
  }
  if (born) {
    const directors = new Set(born.directors.map(d => d.toLowerCase()))
    const changes = filings.filter(f => f.kind === 'left' || f.kind === 'joined')
    // Changes on one day are one event: arrivals count before departures.
    for (const day of groupBy(changes, storyDate)) {
      for (const f of day) if (f.kind === 'joined') directors.add(f.name.toLowerCase())
      for (const f of day) {
        if (f.kind === 'left' && !directors.delete(f.name.toLowerCase())) add(`${f.name} left as a director, but no filing shows them joining.`, [f.id])
      }
      if (directors.size < 2 && !isLLP(company) && day.some(f => f.kind === 'left')) {
        add(`After ${longDate(storyDate(day[0]!))} the filings show fewer than 2 directors. A private company needs at least 2.`, day.map(f => f.id))
      }
    }
  }
  const loans = filings.filter((f): f is Loan => f.kind === 'loan' || f.kind === 'repaid')
  for (const group of groupBy(loans, l => l.lender.toLowerCase())) {
    const total = (kind: string) => group.reduce((sum, l) => l.kind === kind ? sum + l.amount : sum, 0)
    const [borrowed, repaid, lender] = [total('loan'), total('repaid'), group[0]!.lender]
    if (!borrowed) add(`A loan from ${lender} was repaid, but no filing shows it being taken.`, group.map(l => l.id))
    else if (repaid - borrowed > 0.00001) add(`${money(repaid)} was repaid to ${lender}, more than the ${money(borrowed)} borrowed.`, group.map(l => l.id))
  }
}

/** The legal minimum number of owners, where the name makes the type of company clear. */
function checkOwners(company: string, filings: Filing[], issues: Issue[]): void {
  if (/\bOPC\b|one person/i.test(company) || !/\b(limited|ltd)\b/i.test(company)) return
  const isPrivate = /\b(private|pvt)\b/i.test(company), least = isPrivate ? 2 : 7
  for (const o of ownersOf(filings)) {
    if (o.owners >= least) continue
    o.tooFew = `A ${isPrivate ? 'private' : 'public'} company needs at least ${least}`
    issues.push({ code: 'people-loans', status: 'unknown', message: `The ${o.year} annual return lists ${plural(o.owners, 'owner')}. ${o.tooFew}.`, sources: [o.id] })
  }
}

function checkProfits(filings: Filing[], issues: Issue[]): void {
  for (const a of accountsOf(filings)) {
    // A note in the filing explains it, and then it belongs in the story and not in the list of problems.
    if (a.sales > 0 && a.profit > a.sales && !a.note) {
      issues.push({ code: 'profit-over-sales', status: 'unknown', message: `Profit in ${a.year} (${money(a.profit)}) is larger than sales (${money(a.sales)}), and the filing doesn't say why.`, sources: [a.id] })
    }
  }
}

// ---- 7. What is not there ----

function findGaps(filings: Filing[], unusable: { form: string; year: string }[], issues: Issue[]): string[] {
  // An unreadable or disputed filing is not a missing one.
  const present = (form: string) => unusable.filter(s => s.form.toLowerCase() === form).map(s => s.year)
  const unreadable = new Set(present('accounts'))
  const accounts = accountsOf(filings), missing: string[] = []
  for (let i = 1; i < accounts.length; i++) {
    const [a, b] = [accounts[i - 1]!, accounts[i]!], gap: string[] = []
    for (let y = yearStart(a.year) + 1; y < yearStart(b.year); y++) if (!unreadable.has(yearLabel(y))) gap.push(yearLabel(y))
    if (!gap.length) continue
    missing.push(...gap)
    issues.push({ code: 'missing-year', status: 'unknown', message: `There are no accounts for ${yearRanges(gap)}. We left the gap empty and did not estimate it.`, sources: [a.id, b.id] })
  }
  const [first, last] = [accounts[0], accounts.at(-1)]
  const born = filings.find(f => f.kind === 'born')
  if (first && born && (!born.badDate || born.badDate.guess)) {
    // A company started in January to March may close its first accounts a year later, so that is not a gap.
    const started = storyDate(born), late = Number(started.slice(5, 7)) <= 3, gap: string[] = []
    for (let y = yearStart(yearOf(started)) + (late ? 1 : 0); y < yearStart(first.year); y++) if (!unreadable.has(yearLabel(y))) gap.push(yearLabel(y))
    if (gap.length) {
      missing.unshift(...gap)
      issues.push({ code: 'missing-year', status: 'unknown', message: `The company started in ${yearOf(started)}, but there are no accounts for ${yearRanges(gap)}. We did not estimate them.`, sources: [born.id, first.id] })
    }
  }
  if (first && last) {
    const returns = ownersOf(filings), have = new Set([...returns.map(o => o.year), ...present('annual return')]), none: string[] = []
    for (let y = yearStart(first.year); y <= yearStart(last.year); y++) if (!have.has(yearLabel(y))) none.push(yearLabel(y))
    if (none.length) {
      issues.push({ code: 'missing-returns', status: 'note', message: returns.length || none.length < yearStart(last.year) - yearStart(first.year) + 1
        ? `There are no annual returns for ${yearRanges(none)}, so we don't know the number of owners in ${none.length === 1 ? 'that year' : 'those years'}.`
        : "There are no annual returns on file, so we don't know the number of owners.", sources: returns.map(o => o.id) })
    }
  }
  return missing
}

