import { isObject, unitName } from './values.ts'

type Raw = Record<string, unknown>

/** MCA form codes and the plain form names the rest of the converter uses. */
const MCA_FORMS: Record<string, string> = {
  'INC-1': 'Incorporation', 'INC-32': 'Incorporation', 'AOC-4': 'Accounts', 'MGT-7': 'Annual return', 'MGT-7A': 'Annual return',
  'PAS-3': 'Share allotment', 'CHG-1': 'Loan registered', 'CHG-4': 'Loan repaid',
}

/**
 * Two layouts exist. The simple one is used as it is. The MCA one has form codes and keeps its
 * details inside `data`; it is translated here, so no later step needs to know about it.
 * Values are only moved, never repaired: a bad value stays bad and is reported by the cleaner.
 */
export function adapt(record: unknown): unknown[] {
  if (!isObject(record) || !isObject(record.data)) return [record]
  const { data } = record
  const code = typeof record.form === 'string' ? record.form.trim().toUpperCase() : ''
  const base: Raw = {
    id: record.id, form: Object.hasOwn(MCA_FORMS, code) ? MCA_FORMS[code] : record.form, filed: record.filed_on ?? record.filed,
    event: data.event_date, financial_year: record.financial_year, revised: record.revised, note: data.note ?? record.note,
  }
  switch (base.form) {
    case 'Incorporation': return [{ ...base, directors: data.directors_appointed, capital_inr: rupees(data.paid_up_capital_lakh, 'lakh') }]
    case 'Accounts': return [{ ...base, unit: data.unit, revenue: data.revenue, profit: data.profit }]
    case 'Annual return': return [{ ...base, shareholders: data.shareholders }]
    case 'Share allotment': return [{ ...base, shares: data.shares, raised_inr: rupees(data.amount, data.unit) }]
    case 'Loan registered':
    case 'Loan repaid': return [{ ...base, lender: data.lender, amount_inr: rupees(data.amount, data.unit) }]
  }
  if (code === 'DIR-12') {
    // One form can report several people, so it becomes one record per person with the same ID.
    const people = (value: unknown, form: string): Raw[] =>
      value === undefined ? [] : (Array.isArray(value) ? value : [value]).map(name => ({ ...base, form, name }))
    const changes = [...people(data.director_resigned, 'Director left'), ...people(data.director_appointed, 'Director joined')]
    if (changes.length) return changes
  }
  return [base]
}

function rupees(value: unknown, unit: unknown): unknown {
  const name = unitName(unit)
  if (typeof value !== 'number' || !name) return typeof value === 'number' ? 'no unit' : value
  return name === 'rupee' ? value : Math.round(value * (name === 'crore' ? 10_000_000 : 100_000))
}
