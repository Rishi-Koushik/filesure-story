import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, convert } from '../src/convert.ts'
import { words, page1, codes, wrap, acc, born, clean, topics } from './helpers.ts'

test('unknown form is kept as a fallback line', () => {
  const t = wrap([born, acc('S2', 2015, 50, 5), { id: 'S3', form: 'Name change', filed: '2016-05-01' }, acc('S4', 2016, 60, 6)])
  assert.ok(codes(t).includes('unknown-form')); assert.match(convert(t), /Name change[^\n]*\[S3\]/)
})

test('growth every year: no stumble is claimed', () => {
  const t = wrap([born, acc('S2', 2015, 50, 5), acc('S3', 2016, 90, 9), acc('S4', 2017, 160, 20)])
  assert.doesNotMatch(convert(t), /stumble|messy|ink blot/); clean(convert(t))
})

test('ends on a loss: does not claim profit', () => {
  const file = wrap([born, acc('S2', 2015, 50, 5), acc('S3', 2016, 90, 9), acc('S4', 2017, 60, -20)]), t = page1(file)
  assert.doesNotMatch(t, /of every/); assert.ok(topics(file).includes('B8b') && t.includes('₹20 lakh'))
})

test('one year of accounts, and none', () => {
  clean(convert(wrap([born, acc('S2', 2015, 50, 5)]))); clean(convert(wrap([born]))); clean(convert(wrap([acc('S2', 2015, 50, 5)])))
  assert.deepEqual(topics(wrap([born, acc('S2', 2015, 50, 5)])), ['A1', 'D2c', 'E3'])
})

test('conflicting filings leave the year blank and show both versions', () => {
  const t = wrap([born, acc('S2', 2015, 50, 5), acc('S3', 2016, 90, 9), acc('S4', 2016, 95, 9, { filed: '2017-12-01' })])
  assert.ok(codes(t).includes('conflict')); assert.equal(buildReport(t).years[1]!.sales, null)
  assert.match(convert(t), /sales of ₹90 lakh with a profit of ₹9 lakh, or sales of ₹95 lakh with a profit of ₹9 lakh/)
})

test('real big growth is not mistaken for a wrong unit', () => {
  const t = wrap([born, acc('S2', 2015, 5, 1), acc('S3', 2016, 90, 9), acc('S4', 2017, 900, 90)])
  assert.ok(!codes(t).includes('wrong-unit'))
})

test('zero sales, braces and hostile names', () => {
  clean(convert(wrap([born, acc('S2', 2015, 0, -1), acc('S3', 2016, 0, 0), acc('S4', 2017, 9, 1)])))
  const t = convert(wrap([{ ...born, directors: ['{profit}', 'B'.repeat(5000)] }, acc('S2', 2015, 50, 5), acc('S3', 2016, 60, 5)]))
  assert.match(t, /\{profit\}/); assert.ok(!t.includes('B'.repeat(100)))
})

test('200 years and many events stay within the word limit and in order', () => {
  const f: unknown[] = [{ ...born, filed: '1815-04-10' }]
  for (let y = 1815; y < 2015; y++) f.push(acc(`S${y}`, y, 50 + (y % 7) * 10, y % 5 ? 5 : -5))
  for (let i = 0; i < 500; i++) f.push({ id: `S${5000 + i}`, form: 'Director joined', filed: `${1816 + (i % 190)}-06-01`, name: `Person ${i}` })
  const t = wrap(f), years = buildReport(t).years.map(y => y.year)
  assert.equal(years.length, 200); assert.deepEqual(years, [...years].sort())
  assert.ok(words(page1(t)) <= 150); clean(convert(t))
})

test('the opening is told in date order', () => {
  const loan = { id: 'S3', form: 'Loan registered', filed: '2017-01-05', lender: 'X Bank', amount_inr: 5e6 }
  const t = topics(wrap([born, acc('S2', 2015, 50, 5), loan, acc('S4', 2016, 90, 9), acc('S5', 2017, 260, 20)]))
  assert.deepEqual(t.slice(0, 4), ['A1', 'B1a', 'A3', 'CLIMB'])
})

test('no accounts: makes no claim about figures', () => {
  for (let i = 0; i < 200; i++) assert.doesNotMatch(convert(wrap([{ id: 'S9' }, 7])), /complete|have been filed|stood for/)
})

test('20,000 filings finish quickly', () => {
  const kinds = [(i: number) => ({ form: 'Director joined', name: `P${i}` }), (i: number) => ({ form: 'Loan registered', lender: `L${i}`, amount_inr: 5 }), () => ({ form: 'Mystery' })]
  const f = Array.from({ length: 20_000 }, (_, i) => ({ id: `S${i + 2}`, filed: `${2016 + Math.floor(i / 2000)}-01-01`, ...kinds[i % 3]!(i) }))
  const start = performance.now(), t = convert(wrap([born, ...f]))
  clean(t); assert.ok(performance.now() - start < 5000, `${performance.now() - start} ms`)
})
