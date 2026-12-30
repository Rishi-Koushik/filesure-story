import type { Accounts, CleanData, Filing, Loan, Person, Topic, Values } from './types.ts'
import { accountsOf, givenDate, isLLP, ownersOf, result, storyDate } from './clean.ts'
import { daysBetween, either, longDate, money, nameList, number, plural, round, yearEnd, yearOf, yearStart } from './values.ts'

const LEVEL = 0.05   // a change under 5% counts as "about the same"

/** Decides which stories the filings call for. Within a year: the start of the company, accounts, then events by date. */
export function findTopics(data: CleanData): Topic[] {
  const events = eventTopics(data), start = events.filter(t => t.id === 'A1')
  return [...start, ...accountTopics(data), ...ownerTopics(data), ...spoiledTopics(data), ...disputedTopics(data), ...events.filter(t => t.id !== 'A1')]
}

const topic = (id: string, year: string, values: Values, sources: string[]): Topic => ({ id, year, values, sources: [...new Set(sources)] })
/** Starting in April still makes a full first year; starting later does not. */
const startedLate = (date: string, year: string): boolean => yearOf(date) === year && date.slice(5, 7) !== '04'
/** Growth looks bigger than it was if the year before was cut short, so say how long that year lasted. */
function shortYear(started: string | undefined, year: string): string {
  const days = started && startedLate(started, year) ? daysBetween(started, yearEnd(year)) : Infinity
  if (days >= 300) return ''
  return ` That first year lasted only about ${days < 60 ? plural(Math.max(1, Math.round(days / 7)), 'week') : plural(Math.round(days / 30.4), 'month')}.`
}
const nextTo = (a: string, b: string): boolean => yearStart(b) - yearStart(a) === 1

const spoiledTopics = ({ spoiled }: CleanData): Topic[] => spoiled.map(s => s.profit === null
  ? topic('C8a', s.year, { form: s.form, problem: s.problem }, [s.id])
  : topic('C8b', s.year, { problem: s.problem, result: result(s.profit) }, [s.id]))

const disputedTopics = ({ disputed }: CleanData): Topic[] =>
  disputed.map(d => topic(d.form.toLowerCase() === 'accounts' ? 'C7' : 'C7a', d.year, { form: d.form, versions: either(d.versions) }, d.sources))

// ---- Accounts ----

function accountTopics({ filings, missingYears, spoiled, disputed }: CleanData): Topic[] {
  const all = accountsOf(filings), born = filings.find(f => f.kind === 'born')
  const topics = missingYears.map(year => {
    const before = all.findLast(a => a.year < year), after = all.find(a => a.year > year)
    return topic('C1', year, {}, [before, after].flatMap(a => a ? [a.id] : []))
  })
  // Accounts we could not use may already hold a first, so nothing after them is called one.
  const unclear = [...spoiled, ...disputed].filter(x => x.form.toLowerCase() === 'accounts').map(x => x.year)
  all.forEach((a, i) => {
    const earlier = all.slice(0, i), canBeFirst = !unclear.some(year => year < a.year)
    topics.push(salesTopic(a, earlier.at(-1), born), profitTopic(a, earlier, canBeFirst))
    const mark = milestone(a, earlier)
    if (mark && canBeFirst) topics.push(topic('B10', a.year, { mark: money(mark) }, [a.id]))
    const crossed = oppositeWays(a, earlier.at(-1))
    if (crossed) topics.push(crossed)
    topics.push(...accountProblems(a))
  })
  return topics
}

function salesTopic(a: Accounts, before: Accounts | undefined, born: Filing | undefined): Topic {
  const started = born && givenDate(born)
  const sales = money(a.sales)
  if (!before) return topic(started && startedLate(started, a.year) ? 'B1a' : 'B1', a.year, { sales }, [a.id])
  const sources = [a.id, before.id]
  if (!nextTo(before.year, a.year)) return topic('C2', a.year, { sales, before: money(before.sales), since: before.year }, sources)
  if (before.sales <= 0) return topic('B0', a.year, { sales }, [a.id])
  const change = a.sales / before.sales - 1
  const percent = `${number(Math.round(Math.abs(change) * 100))}%`
  const short = shortYear(started, before.year)
  if (short && born) sources.push(born.id)
  if (change >= 1) return topic('B2', a.year, { sales, short, times: number(round(change + 1, 1)) }, sources)
  if (Math.abs(change) < LEVEL) return topic('B4', a.year, { sales }, sources)
  return topic(change > 0 ? 'B3' : 'B5', a.year, { sales, percent, short }, sources)
}

function profitTopic(a: Accounts, earlier: Accounts[], canBeFirst: boolean): Topic {
  const before = earlier.at(-1), profit = money(a.profit)
  const say = (id: string, compare = false) => topic(id, a.year, {
    profit, before: before && money(before.profit), since: before && nextTo(before.year, a.year) ? '' : ` in ${before?.year}`,
  }, compare && before ? [a.id, before.id] : [a.id])
  if (a.profit === 0) return say('B7d')
  if (!before) return say(a.profit > 0 ? 'B7c' : 'B8a')
  if (a.profit < 0) return before.profit > 0 ? say('B8', true) : before.profit < 0 ? say('B9a', true) : say('B8a')
  if (before.profit > 0) return say(a.profit > before.profit ? 'B7' : a.profit < before.profit ? 'B7a' : 'B7b', true)
  if (!earlier.some(e => e.profit > 0)) return say(canBeFirst ? 'B6' : 'B7c')
  return before.profit < 0 ? say('B9', true) : say('B7c')
}

/** The biggest of ₹1, 10, 100... crore that sales passed this year, in lakh. */
function milestone(a: Accounts, earlier: Accounts[]): number | null {
  if (!earlier.length || a.sales < 100) return null
  const best = earlier.reduce((max, e) => Math.max(max, e.sales), 0)
  let mark = 100
  while (mark * 10 <= a.sales) mark *= 10
  return best < mark ? mark : null
}

function oppositeWays(a: Accounts, before: Accounts | undefined): Topic | null {
  if (!before || !nextTo(before.year, a.year)) return null
  const sales = a.sales - before.sales, profit = a.profit - before.profit
  if (Math.abs(sales) < before.sales * LEVEL || sales * profit >= 0) return null
  return topic(sales > 0 ? 'B11' : 'B11a', a.year, {}, [a.id, before.id])
}

function accountProblems(a: Accounts): Topic[] {
  const topics: Topic[] = []
  if (a.sales > 0 && a.profit > a.sales) topics.push(topic(a.note ? 'B12' : 'B12a', a.year, { note: a.note }, [a.id]))
  else if (a.note && !a.revised) topics.push(topic('B13', a.year, { note: a.note }, [a.id]))
  if (a.unitFix) topics.push(topic('C4', a.year, { oldSales: money(a.unitFix.fromSales), sales: money(a.sales) }, [a.id]))
  if (a.unitDoubt) topics.push(topic('C4a', a.year, {}, [a.id]))
  if (a.replaced) topics.push(topic('C3', a.year, { oldSales: money(a.replaced.sales), oldResult: result(a.replaced.profit) }, [a.id, a.replaced.id]))
  if (a.minus) topics.push(topic('C4b', a.year, { sales: money(a.sales) }, [a.id]))
  if (a.badDate) topics.push(badDate(a, a.year))
  return topics
}

// ---- Owners ----

function ownerTopics({ filings }: CleanData): Topic[] {
  return ownersOf(filings).flatMap((o, i, all) => {
    const before = all[i - 1], owners = plural(o.owners, 'owner'), topics: Topic[] = []
    if (!before) topics.push(topic('A10a', o.year, { owners }, [o.id]))
    else if (before.owners === o.owners) topics.push(topic('A11', o.year, { owners }, [o.id, before.id]))
    else {
      topics.push(topic('A10', o.year, { owners, before: number(before.owners), since: before.year }, [o.id, before.id]))
      if (!nextTo(before.year, o.year)) topics.push(topic('C6', o.year, {}, [before.id, o.id]))
    }
    if (o.tooFew) topics.push(topic('C9', o.year, { rule: o.tooFew }, [o.id]))
    if (o.badDate) topics.push(badDate(o, o.year))
    return topics
  })
}

// ---- Events ----

const badDate = (f: Filing, year: string): Topic => topic(f.badDate?.guess ? 'C5' : 'C5a', year, {
  form: f.form, date: longDate(givenDate(f)), reason: f.badDate?.reason, why: f.badDate?.why, guess: f.badDate?.guess ? longDate(f.badDate.guess) : undefined,
}, [f.id])

export interface LoanBook { lender: string; loans: Loan[]; repayments: Loan[]; borrowed: number; repaid: number }

export function loanBooks(filings: Filing[]): LoanBook[] {
  const books = new Map<string, LoanBook>()
  for (const f of filings) {
    if (f.kind !== 'loan' && f.kind !== 'repaid') continue
    const key = f.lender.toLowerCase()
    const book = books.get(key) ?? { lender: f.lender, loans: [], repayments: [], borrowed: 0, repaid: 0 }
    books.set(key, book)
    if (f.kind === 'loan') { book.loans.push(f); book.borrowed += f.amount } else { book.repayments.push(f); book.repaid += f.amount }
  }
  return [...books.values()]
}

export interface BoardChange { date: string; left: Person[]; joined: Person[] }

/** Directors who came and went on the same day belong in one sentence. */
export function boardChanges(filings: Filing[]): BoardChange[] {
  const days = new Map<string, BoardChange>()
  for (const f of filings) {
    if (f.kind !== 'left' && f.kind !== 'joined') continue
    const date = storyDate(f), day = days.get(date) ?? { date, left: [], joined: [] }
    day[f.kind].push(f)
    days.set(date, day)
  }
  return [...days.values()]
}

export const paidBack = (book: LoanBook, soFar: number): 'A4' | 'A5' | 'A5x' =>
  !book.borrowed || soFar - book.borrowed > 0.00001 ? 'A5x' : book.borrowed - soFar <= 0.00001 ? 'A4' : 'A5'

function eventTopics({ company, filings }: CleanData): Topic[] {
  const dated: { date: string; topics: Topic[] }[] = []
  // An impossible date is left out of the sentence and explained in the one after it.
  const on = (f: Filing) => f.badDate ? '' : ` on ${longDate(givenDate(f))}`
  const add = (id: string, f: Filing, values: Values, others: Filing[] = []) => {
    const all = [f, ...others], year = yearOf(storyDate(f))
    dated.push({ date: storyDate(f), topics: [topic(id, year, { on: on(f), ...values }, all.map(x => x.id)), ...all.filter(x => x.badDate).map(x => badDate(x, year))] })
  }
  for (const f of filings) {
    if (f.kind === 'born') add('A1', f, { entity: isLLP(company) ? 'LLP' : 'company', names: nameList(f.directors), capital: money(f.capital) })
    if (f.kind === 'shares') add('A2', f, { shares: plural(f.shares, 'new share'), raised: money(f.raised) })
    if (f.kind === 'other') add('C8', f, { form: f.form })
  }
  for (const { left, joined } of boardChanges(filings)) {
    const all = [...left, ...joined], values = { left: nameList(left.map(p => p.name)), joined: nameList(joined.map(p => p.name)) }
    add(left.length && joined.length ? 'A9' : left.length ? 'A8' : 'A7', all[0]!, values, all.slice(1))
  }
  const latest = filings.reduce((max, f) => {
    const year = 'year' in f ? f.year : yearOf(storyDate(f))
    return year > max ? year : max
  }, '')
  for (const book of loanBooks(filings)) {
    const { lender } = book, total = money(book.borrowed)
    for (const l of book.loans) add('A3', l, { lender, amount: money(l.amount) })
    let soFar = 0
    for (const r of book.repayments) add(paidBack(book, soFar += r.amount), r, { lender, total, amount: money(r.amount) })
    const rest = book.borrowed - book.repaid
    if (book.repayments.length && rest > 0.00001) {
      dated.push({ date: '9999', topics: [topic('A6a', latest, { lender, rest: money(rest) }, [...book.loans, ...book.repayments].map(l => l.id))] })
    }
    if (book.borrowed && !book.repayments.length) {
      dated.push({ date: '9999', topics: [topic('A6', latest, { lender, total }, book.loans.map(l => l.id))] })
    }
  }
  return dated.sort((a, b) => a.date.localeCompare(b.date)).flatMap(d => d.topics)
}
