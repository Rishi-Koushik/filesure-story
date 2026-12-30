import { writeFileSync } from 'node:fs'
import { STORY_BANK } from '../src/story-bank.ts'
import { fill } from '../src/templates.ts'
import { capital } from '../src/values.ts'
import { SAMPLES } from './samples.ts'

/** Writes story-bank.md, a readable copy of src/story-bank.ts with example facts filled in. */
const GROUPS: Record<string, string> = {
  A: 'Company events', B: 'Sales and profit', C: 'Problems in the data', D: 'Opening and ending', E: 'Little or nothing to tell',
}
const sets = Object.entries(STORY_BANK), total = sets.reduce((n, [, s]) => n + s.lines.length, 0)
let md = `# Story bank\n\n${total} fable lines for page 1, 15 in each of ${sets.length} sets. Every time a story is made, it picks one line at random from each set it needs.\n\nThe facts shown are examples. The converter's copy, with {placeholders}, is src/story-bank.ts.\n`
let group = ''
for (const [id, { title, when, lines }] of sets) {
  if (id[0] !== group) { group = id[0]!; md += `\n## ${group}. ${GROUPS[group]}\n` }
  md += `\n### ${id}. ${title}\n\n*Use when: ${when}*\n\n`
  lines.forEach((line, i) => { md += `${i + 1}. ${capital(fill(line, SAMPLES[id] ?? {}) ?? line)}\n` })
}
writeFileSync(new URL('../story-bank.md', import.meta.url), md)
console.log(`${sets.length} sets, ${total} lines`)
