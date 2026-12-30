type Child = Node | string | null | undefined | false
type Props = Record<string, unknown>

/** Makes an element. Text always goes in as text, so nothing in a filing can run as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value as EventListener)
    else if (key === 'style') for (const [k, v] of Object.entries(value as Record<string, string>)) el.style.setProperty(k, v)
    else el.setAttribute(key, value === true ? '' : String(value))
  }
  el.append(...children.filter((c): c is Node | string => typeof c === 'string' || c instanceof Node))
  return el
}

const PATHS = {
  refresh: 'M20 11a8 8 0 0 0-14.5-3.5L3 10M3 5v5h5M4 13a8 8 0 0 0 14.5 3.5L21 14M21 19v-5h-5',
  open: 'M12 15V4M8 8l4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M6 12.5l4 4 8-9',
  guess: 'M4 14c3-4 5-4 8-1s5 3 8-1',
  unknown: 'M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 2M12 17.5v.1',
  note: 'M12 11v6M12 7v.1',
}
export function icon(name: keyof typeof PATHS): SVGSVGElement {
  return svg('0 0 24 24', { d: PATHS[name], fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
}
export function svg(viewBox: string, ...paths: Record<string, string>[]): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg', el = document.createElementNS(ns, 'svg')
  el.setAttribute('viewBox', viewBox)
  el.setAttribute('aria-hidden', 'true')
  for (const p of paths) {
    const path = document.createElementNS(ns, 'path')
    for (const [k, v] of Object.entries(p)) path.setAttribute(k, v)
    el.append(path)
  }
  return el
}

/** Shows the first items and a button for the rest, so a very long file stays readable. */
export function capped(tag: 'ul' | 'ol', cls: string, items: HTMLElement[], max: number, what: string): HTMLElement {
  const list = h(tag, { class: cls }, ...items.slice(0, max))
  if (items.length <= max) return list
  const more = h('button', { class: 'more', type: 'button', onclick: () => {
    list.append(...items.slice(max))
    more.remove()
    const next = items[max]!
    next.tabIndex = -1
    next.focus()
  } }, `Show ${(items.length - max).toLocaleString('en-IN')} more ${what}`)
  return h('div', {}, list, more)
}
