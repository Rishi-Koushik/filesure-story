import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STORY_BANK } from '../src/story-bank.ts'
import { SAMPLES } from '../scripts/samples.ts'
import { fill } from '../src/templates.ts'
import { read, words } from './helpers.ts'

const all = Object.entries(STORY_BANK).flatMap(([id, s]) => s.lines.map(line => ({ id, line })))

test('every topic in the format has a set, and every set has 15 lines', () => {
  const topics = [...read('story-format.md').matchAll(/^\| ([A-E]\d+) \|/gm)].map(m => m[1]!)
  assert.equal(topics.length, 38)
  for (const id of topics) assert.ok(STORY_BANK[id], id)
  for (const [id, s] of Object.entries(STORY_BANK)) assert.equal(s.lines.length, 15, id)
})

test('no line is used twice', () => {
  const seen = new Map<string, string>()
  for (const { id, line } of all) { assert.ok(!seen.has(line), `${id} repeats ${seen.get(line)}: ${line}`); seen.set(line, id) }
})

test('every line fills in completely and stays short', () => {
  for (const { id, line } of all) {
    const text = fill(line, SAMPLES[id] ?? {})
    assert.ok(text, `${id} has a value it does not know: ${line}`)
    assert.ok(words(text) <= 40, `${id} is too long (${words(text)}): ${text}`)
  }
})

test('lines guess no pronouns, give no business reasons and contain no made-up figures', () => {
  for (const { id, line } of all) {
    assert.doesNotMatch(line, /\b(he|she|him|his|her|hers)\b/i, `${id}: ${line}`)
    assert.doesNotMatch(line, /\b(because|thanks to|due to|as a result|caused|led to)\b/i, `${id}: ${line}`)
    assert.doesNotMatch(line, /[\d₹%]/, `${id}: ${line}`)
  }
})

test('every story set has an image', () => {
  const list = read('image-list.md'), rows = list.split(/\r?\n/).filter(l => /^\| \d+ \|/.test(l))
  assert.deepEqual(rows.map(r => Number(r.split('|')[1])), rows.map((_, i) => i + 1))
  assert.ok(list.includes(`${rows.length} images cover`))
  assert.equal(new Set(rows.map(r => r.split('|')[2])).size, rows.length)
  for (const id of Object.keys(STORY_BANK)) assert.match(list, new RegExp(`\\b${id}\\b`), id)
})
