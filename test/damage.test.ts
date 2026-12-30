import { test } from 'node:test'
import assert from 'node:assert/strict'
import { convert } from '../src/convert.ts'
import { real, words, page1, wrap, born, clean } from './helpers.ts'

test('damaging any single field never crashes or leaks', () => {
  const base = JSON.parse(real)
  for (let i = 0; i < base.filings.length; i++) for (const k of Object.keys(base.filings[i])) {
    for (const v of [undefined, null, '', 'abc', -5, 0, 1e300, {}, [], [null], true, '2019-02-30', '{profit}']) {
      const d = structuredClone(base); d.filings[i][k] = v
      const out = convert(JSON.stringify(d)); if (v !== '{profit}') clean(out)
      assert.ok(words(page1(JSON.stringify(d))) <= 150, `${i}.${k}`)
    }
  }
  for (const junk of [null, 5, 'x', [], {}]) clean(convert(wrap([junk, born])))
})

test('removing any single filing never crashes', () => {
  const base = JSON.parse(real)
  base.filings.forEach((_: unknown, i: number) => clean(convert(JSON.stringify({ ...base, filings: base.filings.toSpliced(i, 1) }))))
})
