import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, convert } from '../src/convert.ts'
import { afterPage1, clean, page1, read, words } from './helpers.ts'

const files = JSON.parse(read('data/all-tests.json')) as Record<string, { filings: { id: string }[] }>
const text = (n: string) => JSON.stringify(files[`test-${n}.json`])
type Row = [year: string, sales: number | null, profit: number | null]

// Worked out by hand from the raw filings, not copied from the converter's output.
const expected: Record<string, { years: Row[]; issues: string[]; says: RegExp[] }> = {
  '01': {
    years: [['2017-18', 30, 1.2], ['2018-19', 65, 5.5], ['2019-20', null, null]],
    issues: ['missing-returns', 'people-loans', 'unreadable-record'],
    says: [/Suresh Menon left as a director, but no filing shows them joining/, /shareholders value can't be right[^\n]*F004/],
  },
  '02': {
    years: [['2016-17', 64, 4.8], ['2017-18', 112, 9.5], ['2018-19', null, null], ['2019-20', 225, 16.5], ['2020-21', 270, 24]],
    issues: ['duplicate', 'missing-returns', 'missing-year', 'revised'],
    says: [/filed more than once with the same figures[^\n]*F003, F004/, /no accounts for 2018-19/],
  },
  '03': {
    years: [['2017-18', 85, 5.2], ['2018-19', 140, 11.4], ['2019-20', 195, 16], ['2020-21', 230, 21], ['2021-22', 285, 29], ['2022-23', null, null]],
    issues: ['impossible-order', 'missing-returns', 'unit-converted', 'wrong-unit'],
    says: [/dated 2 May 2019, before the loan was registered[^\n]*suggests 2 May 2022/, /registered a ₹90 lakh loan from Sahyadri Bank on 1 February 2020/i],
  },
  '04': {
    years: [['2013-14', 110, 8], ['2014-15', 145, 11.5], ['2015-16', 180, 14], ['2016-17', 220, 19], ['2017-18', 260, 22], ['2018-19', 310, 28],
      ['2019-20', 295, 15], ['2020-21', 340, 30], ['2021-22', 410, 38], ['2022-23', 485, 45], ['2023-24', 550, 52], ['2024-25', 620, 61]],
    issues: ['impossible-order', 'missing-returns', 'unit-converted'],
    says: [/dated 15 January 2020, before the 2019-20 financial year ended/, /First accounts on file: sales of ₹1.1 crore/, /suggests 15 January 2021/],
  },
  '05': {
    years: [['2019-20', 5, -2], ['2020-21', 80, 12], ['2021-22', 95, 140], ['2022-23', 110, 18]],
    issues: ['missing-returns'],
    says: [/Profit was larger than sales\. The filing says: “Includes one-time gain on sale of intellectual property”/, /16 times[^\n]*about 6 weeks/, /Nothing in these filings looked wrong/],
  },
  '06': {
    years: [['2018-19', 48, 2.5], ['2019-20', null, 6.1], ['2020-21', 92, 8.4], ['2021-22', null, null]],
    issues: ['missing-returns', 'unknown-form', 'unreadable-record'],
    says: [/They do show a profit of ₹6.1 lakh/, /“XYZ-99” filing was made/, /₹35 lakh of the ₹60 lakh borrowed from Kisan Vikas Bank was paid back on 1 August 2021/, /remaining ₹25 lakh/],
  },
  '07': {
    years: [['2018-19', 70, 4], ['2019-20', 115, 9], ['2020-21', 148, 13.5], ['2021-22', null, null]],
    issues: ['conflict', 'missing-returns', 'people-loans'],
    says: [/share the ID F003/, /Registered a ₹40 lakh loan/, /₹65 lakh was repaid to Saurashtra Bank, more than the ₹40 lakh borrowed/],
  },
  '08': {
    years: [['2019-20', 55, -8], ['2020-21', null, null], ['2021-22', 190, 15]],
    issues: ['conflict', 'missing-returns', 'wrong-sign'],
    says: [/sales of ₹1.3 crore with a profit of ₹10.5 lakh, or sales of ₹1.42 crore with a profit of ₹11.2 lakh[^\n]*F003, F004/, /minus ₹1.9 crore/],
  },
  '09': {
    years: [['2018-19', 42.5, -4.2], ['2019-20', 98, 6.5], ['2020-21', 165, 14], ['2021-22', 240, 28], ['2022-23', 310, 41]],
    issues: ['unit-converted'],
    says: [/Paid back the full ₹50 lakh to Satpura Cooperative Bank on 2 March 2023/, /Nothing in these filings looked wrong/],
  },
  '10': {
    years: [['2023-24', 12.4, -1.8]],
    issues: ['form-mismatch', 'missing-returns'],
    says: [/started the LLP/],
  },
}

for (const [n, want] of Object.entries(expected)) {
  test(`company ${n}`, () => {
    const r = buildReport(text(n)), out = convert(text(n))
    assert.deepEqual(r.years.map(y => [y.year, y.sales, y.profit]), want.years)
    assert.deepEqual(r.issues.map(i => i.code).sort(), want.issues)
    for (const s of want.says) assert.match(out, s)
    clean(out)
    assert.ok(words(page1(text(n))) <= 150)
    for (const { id } of files[`test-${n}.json`]!.filings) assert.match(out, new RegExp(`\\b${id}\\b`), `${id} is never mentioned`)
  })
}

test('good companies are not told as messy, and nobody stumbles without a fall', () => {
  for (const n of ['05', '09']) assert.doesNotMatch(convert(text(n)), /messy|ink blot|stumble/)
})

test('the bundle of ten is not itself a filings file', () => {
  assert.equal(buildReport(read('data/all-tests.json')).status, 'broken')
})

test('company 08: a disputed year is not called missing, and nothing after it is called a first', () => {
  const out = afterPage1(convert(text('08')))
  assert.match(out, /2020-21  filings disagree/)
  assert.doesNotMatch(out, /First profit|first time|no accounts/)
})

test('negative sales that fit no neighbour are left out, not guessed', () => {
  const file = structuredClone(files['test-08.json']) as unknown as { filings: { data: { revenue: number } }[] }
  file.filings[4]!.data.revenue = -9000
  const r = buildReport(JSON.stringify(file)), last = r.years.at(-1)!
  assert.deepEqual([last.sales, last.profit], [null, 15])
  assert.ok(r.issues.some(i => i.code === 'unreadable-record') && !r.issues.some(i => i.code === 'wrong-sign'))
})
