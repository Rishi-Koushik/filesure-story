import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, convert } from '../src/convert.ts'
import { afterPage1, clean, read, real, seeded, words } from './helpers.ts'

const sets = ['data/all-tests.json', 'data/all-tests-v2.json'].flatMap(f => Object.entries(JSON.parse(read(f)) as Record<string, unknown>))
const files: [string, string][] = [['Tarangini', real], ...sets.map(([n, d], i): [string, string] => [`${i < 10 ? 'v1' : 'v2'} ${n}`, JSON.stringify(d)])]
const TELLINGS = 60
const textOf = (r: ReturnType<typeof buildReport>) => r.page1.flat().map(l => l.text).join(' ')

test('a new telling has new words, for every company', () => {
  for (const [name, file] of files) {
    const told = new Set(Array.from({ length: TELLINGS }, () => textOf(buildReport(file))))
    assert.ok(told.size >= TELLINGS * 0.9, `${name}: only ${told.size} different stories`)
  }
})

test('only the wording changes: same facts, same filing IDs, same page 2, never over 150 words', () => {
  for (const [name, file] of files) {
    const shape = (r: ReturnType<typeof buildReport>) => JSON.stringify([r.page1.map(p => p.map(l => [l.topic, l.sources])), r.headline?.sources, r.years, r.issues, r.sureness])
    const first = shape(buildReport(file, seeded(0))), page2 = afterPage1(convert(file, seeded(0)))
    for (let seed = 1; seed <= TELLINGS; seed++) {
      const r = buildReport(file, seeded(seed))
      assert.equal(shape(r), first, name)
      assert.equal(afterPage1(convert(file, seeded(seed))), page2, name)
      assert.ok(words(textOf(r)) <= 150, `${name}: ${words(textOf(r))} words`)
      clean(textOf(r))
    }
  }
})

test('every amount and date on page 1 can be checked on page 2', () => {
  for (const [name, file] of files) {
    const page2 = afterPage1(convert(file, seeded(0)))
    for (let seed = 0; seed < TELLINGS; seed++) {
      const r = buildReport(file, seeded(seed))
      for (const { topic, text } of [r.headline!, ...r.page1.flat()]) {
        if (topic === 'CLIMB') continue // a rounded-down mark, such as "past ₹2 crore"
        const amounts = text.replace(/₹\d+ of every ₹100/, '').match(/₹[\d,.]*\d( lakh| crore)?/g) ?? []
        const dates = text.match(/\b[A-Z][a-z]+ \d{4}\b(?!-)|\b\d{4}-\d{2}\b/g) ?? []
        for (const fact of [...amounts, ...dates]) assert.ok(page2.includes(fact), `${name} ${topic}: ${fact} in "${text}"`)
      }
    }
  }
})

test('empty and broken files get a random message too', () => {
  for (const file of ['', '{']) assert.ok(new Set(Array.from({ length: 60 }, () => convert(file))).size > 5)
})
