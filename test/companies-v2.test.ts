import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, convert } from '../src/convert.ts'
import { acc, born, clean, codes, page1, read, words, wrap } from './helpers.ts'

const files = JSON.parse(read('data/all-tests-v2.json')) as Record<string, unknown>
type Row = [year: string, sales: number | null, profit: number | null]

// Worked out by hand from the raw filings before the converter was run on them.
const expected: Record<string, { years: Row[]; issues: string[]; says: RegExp[] }> = {
  '01': { years: [['2019-20', 78, 6.4], ['2020-21', 135, 12], ['2021-22', 192, 21]], issues: ['unit-converted'], says: [/Nothing in these filings looked wrong/, /food shop/] },
  '02': { years: [['2018-19', 62, 5], ['2019-20', null, null], ['2020-21', 110, 9.2]], issues: ['conflict', 'duplicate', 'missing-returns'], says: [/₹88 lakh with a profit of ₹7.1 lakh, or sales of ₹96 lakh/] },
  '03': { years: [['2023-24', 14.2, 1.1]], issues: ['form-mismatch', 'missing-returns'], says: [/An LLP has partners/] },
  '04': { years: [['2016-17', 180, 12], ['2017-18', 220, 16.5], ['2018-19', 265, 21], ['2019-20', null, null]], issues: ['impossible-order', 'missing-returns'], says: [/suggests 10 February 2020/, /One date looks wrong/] },
  '05': { years: [['2016-17', 120, 9.5], ['2017-18', 195, 15], ['2018-19', null, null], ['2019-20', 240, 20.5]], issues: ['missing-returns', 'missing-year'], says: [/Paid back the full ₹80 lakh/] },
  '06': { years: [['2017-18', 50, 4], ['2018-19', null, null], ['2019-20', 124, 7.8], ['2020-21', 152, 13]], issues: ['missing-returns', 'missing-year', 'revised'], says: [/first version said sales of ₹1.1 crore/] },
  '07': { years: [['2016-17', null, null], ['2017-18', 72, 6], ['2018-19', null, 9.5], ['2019-20', 118, 10.2]], issues: ['missing-returns', 'people-loans', 'unreadable-record'], says: [/Arun Kumar left as a director, but no filing/] },
  '08': { years: [['2019-20', 38, 2.1], ['2020-21', 90, 7.5], ['2022-23', null, null]], issues: ['missing-returns', 'people-loans', 'people-loans'], says: [/lists 1 owner. A private company needs at least 2/, /₹75 lakh was repaid[^\n]*₹50 lakh/] },
  '09': { years: [['2019-20', 0, -6.5], ['2020-21', 140, 15], ['2021-22', 142, -4]], issues: ['missing-returns'], says: [/Pre-revenue R&D phase/, /Expanded engineering team/, /Nothing in these filings looked wrong/] },
  '10': { years: [['2017-18', 95, 8.2], ['2018-19', 160, 14.5], ['2019-20', 210, 19], ['2020-21', 245, 22]], issues: ['missing-returns', 'unit-converted', 'wrong-unit'], says: [/₹210 crore[^\n]*read it as ₹2.1 crore/] },
}

for (const [n, want] of Object.entries(expected)) {
  test(`second set, company ${n}`, () => {
    const t = JSON.stringify(files[`test-${n}.json`]), out = convert(t)
    assert.deepEqual(buildReport(t).years.map(y => [y.year, y.sales, y.profit]), want.years)
    assert.deepEqual(codes(t).sort(), want.issues)
    for (const s of want.says) assert.match(out, s)
    clean(out)
    assert.ok(words(page1(t)) <= 150)
  })
}

test('accounts missing before the first ones on file are reported', () => {
  const t = wrap([born, acc('S2', 2017, 50, 5), acc('S3', 2018, 60, 6)])
  assert.match(convert(t), /no accounts for 2015-16 to 2016-17/)
  const january = wrap([{ ...born, filed: '2016-01-10' }, acc('S2', 2016, 50, 5)])
  assert.ok(!codes(january).includes('missing-year'))
})

test('annual returns that disagree: neither number is used', () => {
  const back = (id: string, shareholders: number) => ({ id, form: 'Annual return', filed: '2016-11-20', financial_year: '2015-16', shareholders })
  const out = convert(wrap([born, acc('S2', 2015, 50, 5), back('S3', 2), back('S4', 5), acc('S5', 2016, 60, 6)]))
  assert.match(out, /2 owners, or 5 owners/)
  assert.doesNotMatch(out, /The company had/)
})

test('a one person company may have one owner', () => {
  const one = { id: 'S3', form: 'Annual return', filed: '2016-11-20', financial_year: '2015-16', shareholders: 1 }
  assert.ok(!codes(wrap([born, acc('S2', 2015, 50, 5), one], 'Solo (OPC) Private Limited')).includes('people-loans'))
})
