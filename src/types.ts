export type IssueCode =
  | 'unreadable-record' | 'unknown-form' | 'date-format' | 'unit-converted' | 'duplicate' | 'conflict' | 'revised'
  | 'missing-year' | 'missing-returns' | 'wrong-unit' | 'impossible-order' | 'id-date-mismatch' | 'people-loans'
  | 'profit-over-sales' | 'form-mismatch' | 'wrong-sign'

/** fixed = safe change, guess = likely correction, unknown = we could not settle it, note = true but not a mistake. */
export type Status = 'fixed' | 'guess' | 'unknown' | 'note'
export interface Issue { code: IssueCode; status: Status; message: string; sources: string[] }

/** Something about a filing's date that cannot be true, with a better date if there is exactly one. */
export interface BadDate { reason: string; guess: string | null; why: string }

/** `event` is the day it happened, when the form gives one; `filed` is the day it was reported. */
interface Base { id: string; form: string; filed: string; event?: string; badDate?: BadDate
  /** The form names a financial year that matches its filing date, so the date has a second witness. */
  dateConfirmed?: boolean
}
export interface Born extends Base { kind: 'born'; directors: string[]; capital: number }
export interface Accounts extends Base {
  kind: 'accounts'; year: string; unit: string; sales: number; profit: number; revised: boolean; note: string
  replaced?: Accounts
  /** The filing gave negative sales; `sales` holds the size without the minus. */
  minus?: boolean
  unitFix?: { fromSales: number }; unitDoubt?: boolean
}
export interface Owners extends Base { kind: 'owners'; year: string; owners: number; tooFew?: string }
export interface Shares extends Base { kind: 'shares'; shares: number; raised: number }
export interface Loan extends Base { kind: 'loan' | 'repaid'; lender: string; amount: number }
export interface Person extends Base { kind: 'left' | 'joined'; name: string }
export interface Other extends Base { kind: 'other' }
/** A cleaned filing. All money is in lakh, all dates are YYYY-MM-DD. */
export type Filing = Born | Accounts | Owners | Shares | Loan | Person | Other

/** A filing we had to leave out, with whatever is still certain about it. */
export interface Spoiled { id: string; form: string; year: string; problem: string; profit: number | null }

/** Filings for one year that contradict each other. None is used; the reader sees every version. */
export interface Disputed { form: string; year: string; versions: string[]; sources: string[] }

export interface CleanData {
  company: string; filings: Filing[]; spoiled: Spoiled[]; disputed: Disputed[]; missingYears: string[]; issues: Issue[] }

export type Values = Record<string, string | undefined>
/** One thing worth telling: which template to use, when it happened, what to fill in, and the proof. */
export interface Topic { id: string; year: string; values: Values; sources: string[] }

export interface Line { text: string; sources: string[]; topic: string }
/** Sales and profit are in lakh; null means there are no accounts for the year. */
export interface YearBlock { year: string; sales: number | null; profit: number | null; lines: Line[] }
/** Which real person or lender an animal in the fable stands for. */
export interface Role { animal: string; name: string; role: 'director' | 'lender' }

export interface Report {
  status: 'ok' | 'no-filings' | 'broken'
  company: string
  headline: Line | null
  page1: Line[][]
  key: string
  cast: Role[]
  shop: string
  years: YearBlock[]
  issues: Issue[]
  sureness: string
  message: string
}
