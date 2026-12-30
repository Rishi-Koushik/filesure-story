import type { Values } from './types.ts'

/**
 * The fixed sentences of page 2, keyed by the topic numbers in story-format.md. Page 1 has its own: see story-bank.ts.
 * A letter after the number marks a variant. Change wording here; no logic lives in this file.
 */

/** Page 2: plain facts with real names. */
export const PLAIN: Record<string, string> = {
  A1: '{names} started the {entity}{on} with {capital}.',
  A2: 'Sold {shares}{on} and raised {raised}.',
  A3: 'Registered a {amount} loan from {lender}{on}.',
  A4: 'Paid back the full {total} to {lender}{on}.',
  A5: '{amount} of the {total} borrowed from {lender} was paid back{on}.',
  A5x: 'Paid back {amount} to {lender}{on}.',
  A6: 'No filing here shows the {total} loan from {lender} being paid back.',
  A6a: 'No filing here shows the remaining {rest} owed to {lender} being paid back.',
  A7: '{joined} joined as a director{on}.',
  A8: '{left} left as a director{on}.',
  A9: '{left} left as a director and {joined} joined{on}.',
  A10: 'The company had {owners}, compared with {before} in {since}.',
  A10a: 'The company had {owners}.',
  A11: 'The company still had {owners}.',
  B0: 'Sales were {sales}.',
  B1: 'First accounts on file: sales of {sales}.',
  B1a: 'First accounts, covering only part of a year: sales of {sales}.',
  B2: 'Sales were {times} times the year before, at {sales}.{short}',
  B3: 'Sales grew {percent}, to {sales}.{short}',
  B4: 'Sales stayed about the same, at {sales}.',
  B5: 'Sales fell {percent}, to {sales}.',
  B6: 'First profit: {profit}.',
  B7: 'Profit rose from {before}{since} to {profit}.',
  B7a: 'Profit fell from {before}{since} to {profit}.',
  B7b: 'Profit stayed at {profit}.',
  B7c: 'Made a profit of {profit}.',
  B7d: 'Made no profit and no loss.',
  B8: 'Profit turned into a loss of {profit}.',
  B8a: 'Made a loss of {profit}.',
  B9: 'Back in profit, at {profit}.',
  B9a: 'Made another loss, of {profit}.',
  B10: 'Sales passed {mark} for the first time on file.',
  B11: 'Sales rose but profit fell.',
  B11a: 'Sales fell but profit rose.',
  B12: 'Profit was larger than sales. The filing says: “{note}”.',
  B12a: "Profit was larger than sales, and the filing doesn't say why.",
  B13: 'The filing adds: “{note}”.',
  C1: 'There are no accounts for this year, so sales and profit are unknown.',
  C2: 'Sales were {sales}, compared with {before} in {since}.',
  C3: 'These are revised accounts. The first version said sales of {oldSales} and {oldResult}.',
  C4: "The filing says sales were {oldSales}. That doesn't fit the years around it, so we read it as {sales}.",
  C4a: 'These sales are about 100 times out of line with the year beside them. The unit may be wrong.',
  C4b: "The filing says sales were minus {sales}. Sales can't be negative, so we read it as {sales}.",
  C5: "The “{form}” filing is dated {date}, {reason}. That can't be right. {why} suggests {guess}.",
  C5a: "The “{form}” filing is dated {date}, {reason}. That can't be right, and we don't know the real date.",
  C9: '{rule}, so this number looks wrong.',
  C6: "The filings don't show exactly when the owners changed.",
  C7: "“{form}” filings for this year disagree: {versions}. We can't tell which is right, so we left the year blank.",
  C7a: "“{form}” filings for this year disagree: {versions}. We can't tell which is right, so we used neither.",
  C8: "A “{form}” filing was made{on}. We don't have a story for this type yet.",
  C8a: "One “{form}” filing for this year couldn't be used because {problem}.",
  C8b: "The accounts for this year couldn't be fully used because {problem}. They do show {result}.",
  E4: 'No other events are on file for this year.',
}

export const MESSAGES = {
  fallback: 'Something was filed here that we could not put into words.',
}

/**
 * Fills {placeholders} in one pass, so braces inside a person's name are printed as they are.
 * Returns null if the template or any value is missing, and the caller uses a fallback.
 */
export function fill(template: string | undefined, values: Values): string | null {
  if (template === undefined) return null
  let complete = true
  const text = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    const value = Object.hasOwn(values, key) ? values[key] : undefined
    if (value === undefined) complete = false
    return value ?? ''
  })
  return complete ? text : null
}
