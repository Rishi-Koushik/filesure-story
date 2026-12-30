import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildReport } from '../src/convert.ts'

export const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')
export const real = read('data/filings.json')
export const words = (s: string) => s.split(/\s+/).filter(Boolean).length
export const page1 = (t: string) => buildReport(t).page1.map(p => p.map(l => l.text).join(' ')).join('\n\n')
export const codes = (t: string) => buildReport(t).issues.map(i => i.code)
export const wrap = (filings: unknown[], company = 'Test Private Limited') => JSON.stringify({ company, filings })
export const acc = (id: string, start: number, revenue: number, profit: number, extra = {}) => ({
  id, form: 'Accounts', filed: `${start + 1}-10-30`,
  financial_year: `${start}-${String((start + 1) % 100).padStart(2, '0')}`, unit: 'lakhs', revenue, profit, ...extra,
})
export const born = { id: 'S1', form: 'Incorporation', filed: '2015-04-10', financial_year: null, directors: ['Asha', 'Ravi'], capital_inr: 100000 }
export const clean = (s: string) => assert.doesNotMatch(s, /undefined|\bnull\b|NaN|Infinity|\[object|\{\w+\}/)

/** A repeatable stand-in for Math.random, so a test can ask for the same telling twice. */
export function seeded(seed: number): () => number {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const topics = (t: string) => buildReport(t).page1.flat().map(l => l.topic)
/** Everything after page 1, which must not change between tellings. */
export const afterPage1 = (out: string) => out.slice(out.indexOf('PAGE 2'))
