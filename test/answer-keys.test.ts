import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport } from '../src/convert.ts'
import { read } from './helpers.ts'

interface Answer {
  mistakes: { filing_id: string | null }[]
  financials_in_lakh: Record<string, { sales: number | null; profit: number | null }>
}
const SETS = [
  { files: 'data/all-tests.json', key: 'data/all-answers.json', figures: 86, mistakes: 13 },
  { files: 'data/all-tests-v2.json', key: 'data/all-answers-v2.json', figures: 60, mistakes: 10 },
]
// Correct observations that the keys do not list: an LLP that filed company forms.
const NOT_IN_KEY = new Set(['form-mismatch'])

for (const set of SETS) {
  test(`${set.key}: every figure matches, every mistake is reported, and nothing else is`, () => {
    const files = JSON.parse(read(set.files)) as Record<string, unknown>
    let figures = 0, mistakes = 0
    for (const [name, key] of Object.entries(JSON.parse(read(set.key)) as Record<string, Answer>)) {
      const r = buildReport(JSON.stringify(files[name]))
      for (const [year, want] of Object.entries(key.financials_in_lakh)) {
        const got = r.years.find(y => y.year === year)
        assert.deepEqual([got?.sales, got?.profit], [want.sales, want.profit], `${name} ${year}`)
        figures += 2
      }
      const extraYears = r.years.filter(y => !(y.year in key.financials_in_lakh) && (y.sales !== null || y.profit !== null))
      assert.deepEqual(extraYears, [], name)

      const problems = r.issues.filter(i => i.status !== 'note' && i.code !== 'unit-converted' && i.code !== 'revised' && !NOT_IN_KEY.has(i.code))
      const explained = new Set<unknown>()
      for (const { filing_id } of key.mistakes) {
        const about = filing_id?.split(' / ') ?? []
        const hits = problems.filter(i => filing_id === null ? i.code === 'missing-year'
          : i.code !== 'missing-year' && about.every(id => i.sources.some(s => s.split(' ')[0] === id)))
        assert.ok(hits.length, `${name}: ${filing_id} was not reported`)
        hits.forEach(i => explained.add(i))
        mistakes++
      }
      assert.deepEqual(problems.filter(i => !explained.has(i)), [], `${name}: false alarm`)
    }
    assert.deepEqual([figures, mistakes], [set.figures, set.mistakes])
  })
}
