import { h } from './dom.ts'

/** Filled in by scripts/build.ts with the files found in images/. Names follow image-list.md. */
declare const IMAGES: string[]
const have = new Set(IMAGES)

const SCENES: Record<string, string> = {
  D1: 'cover', D1a: 'cover', D1b: 'cover', CLIMB: 'shelves-full', A3: 'loan-table', B8: 'till-empty', B8b: 'till-empty', STUMBLE: 'till-empty', B1: 'till-empty',
  A4: 'loan-paid', A5: 'loan-part-paid', A6: 'loan-open', A7: 'door-joining', A8: 'door-leaving', A9: 'door-leaving', A10: 'owners-table', C6: 'owners-table',
  B1a: 'jar-full', B5: 'sales-quiet', C1: 'ink-blot', C1a: 'ink-blot', C3: 'ledger-corrected', C4b: 'ledger-corrected', MESSY: 'ledger-corrected',
  C34: 'ledger-muddled', C4: 'jars-mismatched', C5: 'calendar-backwards', C5n: 'calendar-backwards', C7: 'pages-arguing', C7a: 'pages-arguing',
  C8: 'page-torn', C8a: 'page-torn', D2: 'shop-lantern', D2a: 'shop-lantern', D2b: 'shop-lantern', D2c: 'shop-lantern', D2d: 'shop-lantern', GOING: 'shop-lantern',
  E1: 'ledger-blank', E3: 'ledger-blank', E3a: 'ledger-blank', E2: 'ledger-locked',
}

/** The first picture we have for these topics. It is decoration: the sentence beside it says the same thing. */
export function scene(topics: string[], shop: string): HTMLElement | null {
  const shopFile = { 'box shop': 'shop-box', 'food shop': 'shop-food', 'cloth shop': 'shop-cloth' }[shop] ?? 'shop-plain'
  for (const topic of topics) {
    const file = `${/^(A1|A1a|A1b|B1f)$/.test(topic) ? shopFile : SCENES[topic]}.jpg`
    if (have.has(file)) return h('img', { class: 'scene', src: `images/${file}`, alt: '', loading: 'lazy', width: 1600, height: 1000 })
  }
  return null
}

export function portrait(animal: string): HTMLElement | null {
  const file = `animal-${animal.toLowerCase()}.png`
  return have.has(file) ? h('img', { class: 'portrait', src: `images/${file}`, alt: '', width: 48, height: 48 }) : null
}
