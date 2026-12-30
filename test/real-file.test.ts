import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, convert } from '../src/convert.ts'
import { clean, codes, page1, real, seeded } from './helpers.ts'

test('page 1 tells the agreed facts in the agreed order, whatever the wording', () => {
  assert.deepEqual(buildReport(real).page1.map(p => p.map(l => l.topic)), [
    ['A1', 'B1', 'CLIMB'], ['STUMBLE', 'A3', 'B8b', 'A9'], ['C1', 'C34'], ['C5'], ['D2'],
  ])
})

test('real file: cleaned figures by year', () => {
  const got = buildReport(real).years.map(y => [y.year, y.sales, y.profit])
  assert.deepEqual(got, [
    ['2016-17', 18.4, -3.1], ['2017-18', 96.4, 4.1], ['2018-19', 214.7, 18.2], ['2019-20', 198.3, -22.6],
    ['2020-21', null, null], ['2021-22', 412.9, 29.8], ['2022-23', 638, 54], ['2023-24', 891, 77], ['2024-25', 1124.6, 102.3]])
})

test('real file: exactly the expected problems', () => {
  assert.deepEqual(codes(real).sort(), ['date-format', 'duplicate', 'id-date-mismatch', 'impossible-order', 'missing-returns',
    'missing-year', 'revised', 'unit-converted', 'wrong-unit'])
  const loan = buildReport(real).issues.find(i => i.code === 'impossible-order')!
  assert.equal(loan.status, 'guess'); assert.match(loan.message, /30 June 2023/); assert.ok(loan.sources.includes('S1190'))
})

test('every line links to filings that exist, and all filings are used', () => {
  const r = buildReport(real)
  const ids = new Set(JSON.parse(real).filings.map((f: { id: string }) => f.id))
  const used = new Set<string>()
  for (const l of [r.headline!, ...r.page1.flat(), ...r.years.flatMap(y => y.lines), ...r.issues]) {
    for (const s of l.sources) { assert.ok(ids.has(s), s); used.add(s) }
  }
  for (const l of r.page1.flat()) assert.ok(l.sources.length, l.text)
  assert.deepEqual([...ids].filter(i => !used.has(i as string)), [])
})

test('page 2 uses real names, page 1 uses animals', () => {
  const p2 = buildReport(real).years.flatMap(y => y.lines).map(l => l.text).join(' ')
  assert.match(p2, /Arvind Rao/); assert.doesNotMatch(p2, /Badger|Beaver/)
  assert.doesNotMatch(page1(real), /Arvind|Tarangini/)
})

test('events land in April-March years', () => {
  const y = Object.fromEntries(buildReport(real).years.map(b => [b.year, b.lines.flatMap(l => l.sources)]))
  assert.ok(y['2018-19']!.includes('S1077')); assert.ok(y['2019-20']!.includes('S1102'))
  assert.ok(y['2020-21']!.includes('S1130')); assert.ok(y['2023-24']!.includes('S1190'))
})

test('filing order does not matter', () => {
  const d = JSON.parse(real); d.filings.reverse()
  const tell = (t: string) => buildReport(t, seeded(1)).page1
  assert.deepEqual(tell(JSON.stringify(d)), tell(real))
  assert.deepEqual(buildReport(JSON.stringify(d)).years.map(y => y.sales), buildReport(real).years.map(y => y.sales))
})

test('broken and empty input', () => {
  for (const t of ['{', '[]', '42', 'null', '"x"', '{"filings":{}}', '{}', real.slice(0, 900)]) {
    assert.equal(buildReport(t).status, 'broken', t.slice(0, 20)); clean(convert(t)); assert.ok(convert(t).length > 10)
  }
  for (const t of ['', '  \n', '{"filings":[]}']) assert.equal(buildReport(t).status, 'no-filings')
})
