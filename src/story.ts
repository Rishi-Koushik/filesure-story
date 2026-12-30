import type { CleanData, Issue, Line, Report, Topic, YearBlock } from './types.ts'
import { accountsOf } from './clean.ts'
import { emptyMessage, tellFable } from './fable.ts'
import type { Random } from './fable.ts'
import { fill, MESSAGES, PLAIN } from './templates.ts'
import { findTopics } from './topics.ts'
import { capital, count, joinList, yearStart } from './values.ts'

export function emptyReport(status: 'no-filings' | 'broken', company: string, random: Random): Report {
  return { status, company, headline: null, page1: [], key: '', cast: [], shop: 'shop', years: [], issues: [], sureness: '', message: emptyMessage(status === 'broken' ? 'E2' : 'E1', random) }
}

export function buildStory(data: CleanData, random: Random): Report {
  return {
    status: 'ok', company: data.company, ...tellFable(data, random), years: yearByYear(data), issues: data.issues,
    sureness: howSure(data), message: '',
  }
}

/** Turns a topic into a sentence. If a template or value is missing, it still says that something was filed. */
export function sentence({ id, values, sources }: Topic): Line {
  return { text: fill(PLAIN[id], values) ?? MESSAGES.fallback, sources, topic: id }
}

function yearByYear(data: CleanData): YearBlock[] {
  const topics = new Map<string, Topic[]>()
  for (const t of findTopics(data)) {
    const same = topics.get(t.year)
    if (same) same.push(t)
    else topics.set(t.year, [t])
  }
  const accounts = new Map(accountsOf(data.filings).map(a => [a.year, a]))
  const profits = new Map(data.spoiled.flatMap(s => s.profit === null ? [] : [[s.year, s.profit] as const]))
  // Every year with something to tell, oldest first. Missing accounts have their own topic, so gaps show up too.
  return [...topics.keys()].sort((a, b) => yearStart(a) - yearStart(b)).map(year => {
    const a = accounts.get(year), found = topics.get(year) ?? []
    const lines = found.map(sentence)
    if (a && found.every(t => /^(B|C2)/.test(t.id))) lines.push(sentence({ id: 'E4', year, values: {}, sources: [a.id] }))
    return { year, sales: a?.sales ?? null, profit: a?.profit ?? profits.get(year) ?? null, lines }
  })
}

/** One sentence that sums up the problems, so nobody has to count them. */
function howSure({ issues, missingYears }: CleanData): string {
  const n = (test: (i: Issue) => boolean) => issues.filter(test).length
  const say = (total: number, one: string, many: string) => total ? [`${count(total)} ${total === 1 ? one : many}`] : []
  const parts = [
    ...say(missingYears.length, 'year of accounts is missing', 'years of accounts are missing'),
    ...say(n(i => i.code === 'revised'), 'set of accounts was revised', 'sets of accounts were revised'),
    ...say(n(i => i.code === 'wrong-unit' && i.status === 'guess'), 'unit was corrected', 'units were corrected'),
    ...say(n(i => i.code === 'wrong-sign'), 'minus sign was removed', 'minus signs were removed'),
    ...say(n(i => i.code === 'wrong-unit' && i.status === 'unknown'), 'unit looks wrong', 'units look wrong'),
    ...say(n(i => i.code === 'impossible-order' || (i.code === 'id-date-mismatch' && i.status === 'unknown')), 'date looks wrong', 'dates look wrong'),
    ...say(n(i => i.code === 'conflict' && i.status === 'unknown'), 'set of filings disagrees', 'sets of filings disagree'),
    ...say(n(i => i.code === 'people-loans'), "record of a director, owner or loan doesn't add up", "records of directors, owners or loans don't add up"),
    ...say(n(i => i.code === 'profit-over-sales'), 'profit is larger than sales', 'profits are larger than sales'),
    ...say(n(i => i.code === 'form-mismatch'), "form doesn't match the type of business", "forms don't match the type of business"),
    ...say(n(i => i.code === 'unreadable-record'), "filing couldn't be read", "filings couldn't be read"),
  ]
  if (parts.length) return `${capital(joinList(parts))}.`
  return issues.some(i => i.status === 'guess' || i.status === 'unknown') ? 'The notes above list what we could not confirm.' : 'Nothing in these filings looked wrong.'
}

