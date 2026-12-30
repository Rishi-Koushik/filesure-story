import main from '../data/filings.json' with { type: 'json' }
import first from '../data/all-tests.json' with { type: 'json' }
import second from '../data/all-tests-v2.json' with { type: 'json' }

export interface Sample { id: string; name: string; group: string; text: string }
const json = (data: unknown) => JSON.stringify(data)
const companies = (prefix: string, group: string, set: Record<string, { company: { name: string } }>): Sample[] =>
  Object.entries(set).map(([key, data]) => ({ id: `${prefix}-${key.replace(/\D/g, '')}`, name: data.company.name, group, text: json(data) }))

/** Sixty years of made-up accounts, to show what a very long file looks like. */
function longHistory(): string {
  const filings: unknown[] = [{ id: 'L1', form: 'Incorporation', filed: '1965-04-12', directors: ['Asha Pillai', 'Dev Malhotra'], capital_inr: 50000 }]
  for (let i = 0; i < 60; i++) {
    const year = 1965 + i, sales = Math.round((2 + i * i * 0.35) * (i % 13 === 9 ? 0.7 : 1) * 10) / 10
    filings.push({ id: `L${i * 2 + 2}`, form: 'Accounts', filed: `${year + 1}-10-28`, financial_year: `${year}-${String((year + 1) % 100).padStart(2, '0')}`, unit: 'lakhs', revenue: sales, profit: Math.round(sales * (i % 13 === 9 ? -0.06 : 0.08) * 10) / 10 })
    if (i % 9 === 4) filings.push({ id: `L${i * 2 + 3}`, form: 'Director joined', filed: `${year + 1}-12-05`, name: `Director ${i}` })
  }
  return json({ company: 'Sixty Years Of Trading And General Merchandise Private Limited', filings })
}

export const SAMPLES: Sample[] = [
  { id: 'tarangini', name: 'Tarangini Packaging Private Limited', group: 'Take-home company', text: json(main) },
  ...companies('a', 'More made-up companies', first), ...companies('b', 'More made-up companies', second),
  { id: 'long', name: 'A very long history (60 years)', group: 'Difficult files', text: longHistory() },
  { id: 'empty', name: 'A company with no filings', group: 'Difficult files', text: json({ company: 'Blank Page Private Limited', filings: [] }) },
  { id: 'unreadable', name: 'Filings that can’t be read', group: 'Difficult files', text: json({ company: 'Smudged Ink Private Limited', filings: [{ id: 'X1', form: 'Accounts', filed: '2020-13-45' }, { id: 'X2' }, 7] }) },
  { id: 'broken', name: 'A damaged file', group: 'Difficult files', text: '{"company": "Half A File", "filings": [{"id": "S1' },
]
