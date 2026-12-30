import { adapt } from './adapt.ts'
import { isObject, tidyText } from './values.ts'

export type ReadResult =
  | { status: 'ok'; company: string; records: unknown[] }
  | { status: 'no-filings' | 'broken'; company: string }

export function read(text: string): ReadResult {
  const company = 'This company'
  const body = text.replace(/^\uFEFF/, '')
  if (!body.trim()) return { status: 'no-filings', company }
  let data: unknown
  try { data = JSON.parse(body) } catch { return { status: 'broken', company } }
  if (!isObject(data) || !Array.isArray(data.filings)) return { status: 'broken', company }
  const given = isObject(data.company) ? data.company.name : data.company
  const name = (typeof given === 'string' && tidyText(given)) || company
  return data.filings.length ? { status: 'ok', company: name, records: data.filings.flatMap(adapt) } : { status: 'no-filings', company: name }
}
