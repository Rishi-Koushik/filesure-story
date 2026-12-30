import type { Line, Report } from '../src/types.ts'
import { h, icon } from './dom.ts'
import type { Filings } from './filings.ts'
import { portrait, scene } from './pictures.ts'

/** Page 1: the fable, who the animals are, and how far to trust it. `again` is called for a new telling. */
export function storyPanel(r: Report, filings: Filings, again: () => void): HTMLElement {
  const sentence = (l: Line): Node[] => {
    const turn = /^(BUT|THEN)\b/.exec(l.text)?.[0]
    const words = turn ? [h('strong', {}, turn), l.text.slice(turn.length)] : [l.text]
    if (!l.sources.length) return [...words.map(w => typeof w === 'string' ? document.createTextNode(w) : w), document.createTextNode(' ')]
    const open = () => filings.open(l.sources, l.text)
    // A span, because a real button cannot wrap across lines like the text around it.
    return [h('span', { class: 'sentence', role: 'button', tabindex: 0, 'aria-haspopup': 'dialog', onclick: open, onkeydown: (e: Event) => {
      const { key } = e as KeyboardEvent
      if (key === 'Enter' || key === ' ') { e.preventDefault(); open() }
    } }, ...words), document.createTextNode(' ')]
  }
  const paragraph = (p: Line[]) => h('div', { class: 'beat' }, h('p', {}, ...p.flatMap(sentence)), scene(p.map(l => l.topic), r.shop))
  const cover = r.headline && scene([r.headline.topic], r.shop)
  cover?.classList.add('cover')

  return h('section', { class: 'story', 'aria-labelledby': 'story-title' },
    h('div', { class: 'tale' }, cover,
      h('h2', { id: 'story-title' }, r.headline?.text ?? 'Not enough to tell a full story yet'),
      r.page1.length > 0 && h('p', { class: 'tip' }, 'Select any sentence to see the filing behind it.'),
      ...r.page1.map(paragraph),
      h('div', { class: 'again' },
        h('button', { class: 'primary', type: 'button', id: 'again', onclick: again }, icon('refresh'), 'Tell it another way'),
        h('span', { class: 'quiet' }, 'New words, same facts.'))),
    h('div', { class: 'beside' },
      r.cast.length > 0 && h('div', { class: 'cast' }, h('h3', {}, 'Who’s who'),
        h('dl', {}, ...r.cast.map(c => h('div', {}, portrait(c.animal), h('dt', {}, c.animal), h('dd', {}, c.name, h('span', { class: 'quiet' }, c.role === 'lender' ? 'Lender' : 'Director')))))),
      h('div', { class: 'sure' }, h('h3', {}, 'How sure are we?'), h('p', {}, r.sureness),
        r.issues.length > 0 && h('a', { href: '#notes' }, 'See what we fixed and guessed'))))
}
