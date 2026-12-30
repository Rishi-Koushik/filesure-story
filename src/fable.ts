import type { Accounts, CleanData, Filing, Line, Role, Values } from './types.ts'
import { accountsOf, givenDate, ownersOf, storyDate } from './clean.ts'
import { STORY_BANK } from './story-bank.ts'
import { fill } from './templates.ts'
import { boardChanges, loanBooks, paidBack } from './topics.ts'
import type { LoanBook } from './topics.ts'
import { capital, count, joinList, money, monthYear, nameList, wordCount, yearOf, yearStart } from './values.ts'

const MAX_WORDS = 150
const DIRECTORS = ['Sparrow', 'Badger', 'Fox', 'Otter', 'Heron', 'Rabbit', 'Squirrel', 'Hedgehog']
const LENDERS = ['Beaver', 'Mole', 'Tortoise']
const SHOPS: [RegExp, string][] = [[/packag/i, 'box shop'], [/\bfoods?\b/i, 'food shop'], [/textile/i, 'cloth shop']]

/** Returns a number from 0 up to 1, like Math.random. Tests pass their own to get a repeatable story. */
export type Random = () => number

interface Wording { text: string; words: number }
/**
 * One fact for page 1 and every way to say it. It has one part, or two when a year opener such as "Then came 2020-21."
 * goes first. If there is no room for all facts, the lowest `keep` goes first.
 */
interface Draft { parts: Wording[][]; sources: string[]; topic: string; keep: number; at: string }
export interface Fable { headline: Line | null; page1: Line[][]; key: string; cast: Role[]; shop: string }

class Cast {
  /** Lower-case name -> place in the queue for an animal, plus the name as written. */
  private people = new Map<string, { place: number; name: string }>()
  private banks = new Map<string, { place: number; name: string }>()
  private find(cast: Cast['people'], animals: string[], name: string, spare: string): string {
    const key = name.toLowerCase(), who = cast.get(key) ?? { place: cast.size, name }
    cast.set(key, who)
    return animals[who.place] ?? spare
  }
  person(name: string): string { return this.find(this.people, DIRECTORS, name, 'a new friend') }
  bank(name: string): string { return this.find(this.banks, LENDERS, name, 'another lender') }
  /** Who the animals are, for those that made it onto the page. */
  roles(text: string): Role[] {
    const all = ([[DIRECTORS, this.people, 'director'], [LENDERS, this.banks, 'lender']] as const).flatMap(([animals, cast, role]) =>
      [...cast.values()].flatMap(({ place, name }) => animals[place] ? [{ animal: animals[place], name, role }] : []))
    return all.filter(r => new RegExp(`\\b${r.animal}\\b`).test(text))
  }
}

/** The year things went wrong: a profit that became a loss, or else the biggest fall in sales. */
function findStumble(accounts: Accounts[]): { year: Accounts; before: Accounts } | null {
  const pairs = accounts.slice(1).map((year, i) => ({ year, before: accounts[i]! }))
  const loss = pairs.find(p => p.year.profit < 0 && p.before.profit > 0)
  if (loss) return loss
  const fall = (p: { year: Accounts; before: Accounts }) => p.before.sales > 0 ? 1 - p.year.sales / p.before.sales : 0
  const worst = pairs.reduce<(typeof pairs)[number] | null>((max, p) => !max || fall(p) > fall(max) ? p : max, null)
  return worst && fall(worst) >= 0.05 ? worst : null
}

/** All the lines of a set that these facts can fill in. */
function linesFor(set: string, values: Values): Wording[] {
  return (STORY_BANK[set]?.lines ?? []).flatMap(line => {
    const text = fill(line, values)
    return text ? [{ text: capital(text), words: wordCount(text) }] : []
  })
}

const pick = <T>(items: T[], random: Random): T | undefined => items[Math.floor(random() * items.length)]

export function tellFable(data: CleanData, random: Random): Fable {
  const { filings, company } = data
  const cast = new Cast(), accounts = accountsOf(filings), stumble = findStumble(accounts)
  const born = filings.find(f => f.kind === 'born')
  const shop = SHOPS.find(([word]) => word.test(company))?.[1] ?? 'shop'
  // Animals are handed out in order of appearance, whichever sentences survive the cut.
  born?.directors.forEach(d => cast.person(d))
  for (const f of filings) {
    if (f.kind === 'left' || f.kind === 'joined') cast.person(f.name)
    if (f.kind === 'loan' || f.kind === 'repaid') cast.bank(f.lender)
  }

  const start: Draft[] = [], trouble: Draft[] = [], ledger: Draft[] = [], receipt: Draft[] = [], ending: Draft[] = []
  const say = (to: Draft[], keep: number, topic: string, values: Values, sources: string[], at = '') => {
    const lines = linesFor(topic, values)
    // An event outside the year being told needs its year named first.
    const parts = at ? [linesFor('YEAR', { year: at }), lines] : [lines]
    if (lines.length) to.push({ parts, sources: [...new Set(sources)], topic, keep, at })
  }
  const animals = (names: string[]) => nameList([...new Set(names.map(n => cast.person(n)))])
  const howItEnded = (a: Accounts) => {
    const small = Math.abs(a.profit) < a.sales / 4 ? 'a small ' : 'a '
    return a.profit === 0 ? 'no profit and no loss' : small + (a.profit < 0 ? 'loss' : 'profit')
  }

  // Beat 1: the small start
  let climbed = ''
  const [first, last] = [accounts[0], accounts.at(-1)]
  if (born) say(start, 90, born.capital ? 'A1' : 'A1a', { month: monthYear(storyDate(born)), names: animals(born.directors), shop, capital: money(born.capital) }, [born.id])
  else if (first) say(start, 90, 'A1b', { shop, year: first.year }, [first.id])
  if (first && accounts.length > 1) {
    const sinceStart = born && yearStart(first.year) - yearStart(yearOf(storyDate(born))) <= 1
    const told = sinceStart && first.sales > 0 && first.profit !== 0
    say(start, 60, !told ? 'B1f' : first.profit < 0 ? 'B1' : 'B1a', { result: howItEnded(first), sales: money(first.sales), profit: money(first.profit) }, [first.id])
    const climb = stumble ? accounts.filter(a => a.year < stumble.year.year) : accounts
    const peak = climb.reduce((max, a) => a.sales > max.sales ? a : max, first)
    if (peak.sales >= 100 && peak.sales >= first.sales * 2) {
      say(start, 65, 'CLIMB', { mark: money(Math.floor(peak.sales / 100) * 100) }, [peak.id])
      climbed = peak.year
    }
  }

  // Beat 2: the big stumble
  const book = loanBooks(filings).filter(b => b.borrowed > 0).reduce<LoanBook | null>((max, b) => !max || b.borrowed > max.borrowed ? b : max, null)
  const loan = book?.loans.reduce((max, l) => l.amount > max.amount ? l : max)
  const loanYear = loan && yearOf(storyDate(loan))
  if (stumble) say(trouble, 80, 'STUMBLE', { year: stumble.year.year }, [stumble.year.id])
  if (loan && loanYear) {
    const values = { amount: money(loan.amount), lender: cast.bank(loan.lender) }
    if (loanYear === stumble?.year.year) say(trouble, 70, 'A3', values, [loan.id])
    else say(stumble && loanYear > stumble.year.year ? receipt : start, 70, 'A3', values, [loan.id], loanYear)
  }
  if (stumble) {
    const { year, before } = stumble, fell = year.sales < before.sales
    const values = {
      profit: money(year.profit), sales: money(year.sales),
      percent: before.sales > 0 ? `${Math.round((1 - year.sales / before.sales) * 100)}%` : undefined,
    }
    say(trouble, 85, year.profit < 0 ? (fell ? 'B8b' : 'B8') : 'B5', values, fell ? [year.id, before.id] : [year.id])
  }
  // Someone who leaves without ever joining is a puzzle for page 2, not a character for page 1.
  const known = new Set(filings.flatMap(f => f.kind === 'born' ? f.directors : f.kind === 'joined' ? [f.name] : []).map(n => n.toLowerCase()))
  const changes = boardChanges(filings).filter(c => c.left.every(p => known.has(p.name.toLowerCase())))
  const change = changes.find(c => stumble && yearOf(c.date) >= stumble.year.year) ?? changes[0]
  if (change) {
    const { left, joined } = change
    const values = { left: animals(left.map(p => p.name)), joined: animals(joined.map(p => p.name)) }
    const year = yearOf(change.date), during = stumble && year >= stumble.year.year
    say(during ? trouble : start, 55, left.length && joined.length ? 'A9' : left.length ? 'A8' : 'A7', values, [...left, ...joined].map(p => p.id), year === stumble?.year.year ? '' : year)
  }

  // Beat 2, continued: the messy ledger
  const gap = data.missingYears
  if (gap.length) {
    const beside = accounts.filter((a, i) => {
      const [before, after] = [accounts[i - 1], accounts[i + 1]]
      return (after && yearStart(after.year) - yearStart(a.year) > 1) || (before && yearStart(a.year) - yearStart(before.year) > 1)
    })
    say(ledger, 75, gap.length > 1 ? 'C1a' : 'C1', { ...howMany(gap.length), Worse: stumble ? 'Worse, a' : 'One night, a' }, beside.length ? beside.slice(0, 4).map(a => a.id) : accounts.slice(0, 1).map(a => a.id))
  }
  const torn = data.issues.filter(i => i.code === 'unreadable-record')
  if (torn.length) say(ledger, 30, torn.length === 1 ? 'C8' : 'C8a', howMany(torn.length), torn.slice(0, 4).flatMap(i => i.sources))
  const blank = data.disputed.filter(d => d.form.toLowerCase() === 'accounts')
  if (blank.length) say(ledger, 32, blank.length === 1 ? 'C7' : 'C7a', howMany(blank.length), blank.slice(0, 4).flatMap(d => d.sources))
  const minus = accounts.filter(a => a.minus)
  if (minus.length) say(ledger, 31, 'C4b', {}, minus.slice(0, 4).map(a => a.id))
  const revised = accounts.filter(a => a.replaced), rescaled = accounts.filter(a => a.unitFix), messy = [...revised, ...rescaled]
  if (messy.length) {
    const id = revised.length && rescaled.length ? 'C34' : messy.length > 1 ? 'MESSY' : revised.length ? 'C3' : 'C4'
    say(ledger, 58, id, { ...howMany(messy.length), ...labels(rescaled[0]) }, messy.slice(0, 4).flatMap(a => a.replaced ? [a.id, a.replaced.id] : [a.id]))
  }
  if (stumble && last !== stumble.year) {
    const board = boardNow(filings)
    if (board.length) say(ledger, 10, 'GOING', { names: animals(board.map(b => b.name)) }, board.map(b => b.id))
  }
  const returns = ownersOf(filings), now = returns.at(-1), then = returns.at(0)
  if (now && then && now.owners !== then.owners) {
    // If returns are missing in between, nobody can say when the owners changed.
    const before = returns.at(-2)!, unclear = before.owners !== now.owners && yearStart(now.year) - yearStart(before.year) > 1
    say(ledger, 20, unclear ? 'C6' : 'A10', { owners: `${count(now.owners)} ${now.owners === 1 ? 'animal' : 'animals'}` }, [then.id, now.id])
  }

  // Beat 3: the receipt, and back to the seed
  if (book) {
    const lender = cast.bank(book.lender), total = money(book.borrowed), final = book.repayments.at(-1), odd = final?.badDate
    if (final && odd?.reason.includes('loan')) {
      const guess = odd.guess ? monthYear(odd.guess) : undefined
      say(receipt, 72, guess ? 'C5' : 'C5n', { lender, filed: monthYear(givenDate(final)), guess }, [final.id, ...book.loans.map(l => l.id)])
    } else if (final) {
      const how = paidBack(book, book.repaid)
      if (how !== 'A5x') say(receipt, 68, how, { lender, total, amount: money(book.repaid) }, book.repayments.map(r => r.id))
    } else say(receipt, 68, 'A6', { lender, total }, book.loans.map(l => l.id))
  }
  if (!last) say(ending, 100, 'E3a', {}, [])
  else if (accounts.length === 1) {
    say(ending, 100, 'D2c', { year: last.year, sales: money(last.sales), result: howItEnded(last) }, [last.id])
    say(ending, 95, 'E3', {}, [last.id])
  } else {
    const seed = born && born.capital > 0 ? born : null
    const values = { year: last.year, capital: seed ? money(seed.capital) : undefined, sales: money(last.sales), profit: money(last.profit), keeping: keeping(last) }
    say(ending, 100, last.profit < 0 ? (last === stumble?.year ? 'D2d' : 'D2b') : seed ? 'D2' : 'D2a', values, seed && last.profit >= 0 ? [seed.id, last.id] : [last.id])
  }

  // The climb carries no year of its own, but it still has its place among the events that do.
  const when = (d: Draft) => d.topic === 'CLIMB' ? climbed : d.at
  start.sort((a, b) => when(a).localeCompare(when(b)))
  const page1 = choose([start, trouble, ledger, receipt, ending], random)
  const text = page1.flat().map(l => l.text).join(' '), roles = cast.roles(text), who = roles.map(r => `${r.animal} = ${r.name}`).join(', ')
  const key = !born && !first && !who ? '' : `The ${shop} stood for ${company.replace(/ (private limited|pvt\.? ltd\.?|limited|ltd\.?|llp)$/i, '')}${who ? ` (${who})` : ''}.`
  return { headline: headline(data, accounts, !!stumble, random), page1, key, cast: roles, shop }
}

const howMany = (n: number): Values => ({ years: count(n), Years: capital(count(n)) })

/** The unit a filing gave and the one that fits. If it isn't a plain lakh and crore mix-up, no unit is named. */
function labels(a: Accounts | undefined): Values {
  if (!a?.unitFix) return {}
  const up = a.sales > a.unitFix.fromSales
  if (up && a.unit === 'lakh') return { wrongUnit: 'lakh', rightUnit: 'crore' }
  if (!up && a.unit === 'crore') return { wrongUnit: 'crore', rightUnit: 'lakh' }
  return { wrongUnit: 'the wrong size', rightUnit: 'the right size' }
}

function keeping(a: Accounts): string {
  if (a.profit === 0) return 'with no profit and no loss'
  const per100 = Math.round(a.profit / a.sales * 100)
  if (!(per100 <= 100)) return `with a profit of ${money(a.profit)}`
  return per100 < 1 ? 'keeping less than ₹1 of every ₹100 sold' : `keeping ₹${per100} of every ₹100 sold`
}

function boardNow(filings: Filing[]): { name: string; id: string }[] {
  const born = filings.find(f => f.kind === 'born')
  if (!born) return []
  const board = new Map(born.directors.map(name => [name.toLowerCase(), { name, id: born.id }]))
  for (const { left, joined } of boardChanges(filings)) {
    for (const p of joined) board.set(p.name.toLowerCase(), { name: p.name, id: p.id })
    for (const p of left) board.delete(p.name.toLowerCase())
  }
  return [...board.values()]
}

function headline({ filings, issues }: CleanData, accounts: Accounts[], stumble: boolean, random: Random): Line | null {
  const born = filings.find(f => f.kind === 'born'), [first, last] = [accounts[0], accounts.at(-1)]
  if (!first || !last) return null
  const messy = issues.some(i => ['missing-year', 'revised', 'wrong-unit', 'wrong-sign', 'impossible-order', 'conflict', 'unreadable-record'].includes(i.code) && !(i.code === 'conflict' && i.status === 'fixed'))
  const bumps = [...(stumble ? ['a big stumble'] : []), ...(messy ? ['a messy ledger'] : [])]
  const seed = born && born.capital > 0 ? born : null
  const id = accounts.length === 1 ? 'D1b' : seed ? 'D1' : 'D1a'
  const text = pick(linesFor(id, {
    capital: seed ? money(seed.capital) : undefined, first: money(first.sales), sales: money(last.sales),
    along: bumps.length ? `—with ${joinList(bumps)} along the way` : '',
  }), random)?.text
  return text ? { text, topic: id, sources: id === 'D1b' ? [last.id] : [(seed ?? first).id, last.id] } : null
}

/**
 * Chooses the wording. Which facts are told depends only on the filings, so it is settled first and never changes
 * between tellings. Then each fact gets a random line. If the page is too long, random lines are swapped for shorter ones.
 */
function choose(paragraphs: Draft[][], random: Random): Line[][] {
  const drop = (d: Draft) => { paragraphs = paragraphs.map(p => p.filter(x => x !== d)) }
  const least = () => paragraphs.flat().reduce((min, d) => d.keep < min.keep ? d : min)
  // Room is judged by each set's shorter lines, which leaves enough of them to choose from.
  const shortish = (part: Wording[]) => part.map(w => w.words).sort((x, y) => x - y)[Math.floor(part.length / 4)]!
  const room = new Map(paragraphs.flat().map(d => [d, d.parts.reduce((sum, part) => sum + shortish(part), 0)]))
  const need = () => paragraphs.flat().reduce((sum, d) => sum + room.get(d)!, 0)
  while (need() > MAX_WORDS && paragraphs.flat().length > 1) drop(least())

  const parts = paragraphs.flat().flatMap(d => d.parts), chosen = new Map<Wording[], Wording>()
  const length = () => parts.reduce((sum, part) => sum + chosen.get(part)!.words, 0)
  for (let tries = 0; tries < 30; tries++) {
    for (const part of parts) chosen.set(part, pick(part, random)!)
    if (length() <= MAX_WORDS) break
  }
  while (length() > MAX_WORDS) {
    const shorter = (part: Wording[]) => part.filter(w => w.words < chosen.get(part)!.words)
    const part = pick(parts.filter(p => shorter(p).length), random)
    if (!part) break
    chosen.set(part, pick(shorter(part), random)!)
  }
  return paragraphs.filter(p => p.length).map(p => p.map(d => ({
    text: d.parts.map(part => chosen.get(part)!.text).join(' '), sources: d.sources, topic: d.topic,
  })))
}

/** For files with nothing to tell: E1 when there are no filings, E2 when the file is broken. */
export const emptyMessage = (set: 'E1' | 'E2', random: Random): string => pick(linesFor(set, {}), random)!.text
