import { test } from 'node:test'
import { convert } from '../src/convert.ts'
import { clean, read } from './helpers.ts'

const files = JSON.parse(read('data/all-tests.json')) as Record<string, { filings: { id: string }[] }>

test('damaging any field in the MCA layout never crashes or leaks', () => {
  for (const file of Object.values(files)) {
    file.filings.forEach((f, i) => {
      for (const part of ['', 'data']) for (const k of Object.keys(part ? (f as never)[part] : f)) for (const v of [null, '', 'abc', -5, 1e300, [], {}, '2019-02-30']) {
        const d = structuredClone(file) as unknown as { filings: Record<string, never>[] }, target: Record<string, unknown> = part ? d.filings[i]![part]! : d.filings[i]!
        target[k] = v
        clean(convert(JSON.stringify(d)))
      }
    })
  }
})
