import { readFileSync, writeFileSync } from 'node:fs'
import { convert } from './convert.ts'

const [input, output] = process.argv.slice(2)
if (!input) {
  console.error('Usage: npm run story -- <filings.json> [story.txt]')
  process.exitCode = 1
} else {
  try {
    const story = convert(readFileSync(input, 'utf8'))
    if (output) writeFileSync(output, story)
    else process.stdout.write(story)
  } catch (e) {
    console.error(`Could not read or write the file: ${e instanceof Error ? e.message : String(e)}`)
    process.exitCode = 1
  }
}
