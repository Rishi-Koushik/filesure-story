import type { Random } from './fable.ts'
import type { Report } from './types.ts'
import { clean } from './clean.ts'
import { read } from './read.ts'
import { render } from './render.ts'
import { buildStory, emptyReport } from './story.ts'

/** Filings text in, structured story out. Page 1 is worded differently every time; everything else stays the same. */
export function buildReport(text: string, random: Random = Math.random): Report {
  const file = read(text)
  return file.status === 'ok' ? buildStory(clean(file.company, file.records), random) : emptyReport(file.status, file.company, random)
}

export const convert = (text: string, random: Random = Math.random): string => render(buildReport(text, random))
