import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport } from '../src/convert.ts'
import { real, seeded } from './helpers.ts'

test('over many tellings, all the lines in a set get used', () => {
  const seen = new Map<string, Set<string>>()
  for (let seed = 0; seed < 3000; seed++) {
    for (const l of buildReport(real, seeded(seed)).page1.flat()) seen.set(l.topic, (seen.get(l.topic) ?? new Set()).add(l.text))
  }
  for (const [topic, lines] of seen) assert.ok(lines.size >= 15, `${topic}: ${lines.size}`)
})
