type Child = Node | string | false | null | undefined

/** Tiny element builder: `el('button', { class: 'btn', 'aria-label': 'Close' }, icon, 'Close')`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value)
  node.append(...children.filter((c): c is Node | string => !!c))
  return node
}

/** Wraps trusted inline SVG markup (game and header icons). */
export function icon(svg: string): HTMLSpanElement {
  const span = el('span', { class: 'icon', 'aria-hidden': 'true' })
  span.innerHTML = svg
  return span
}

export function button(className: string, onSelect: () => void, ...children: Child[]): HTMLButtonElement {
  const node = el('button', { type: 'button', class: className }, ...children)
  node.addEventListener('click', onSelect)
  return node
}

export function iconButton(label: string, svg: string, onSelect: () => void): HTMLButtonElement {
  const node = button('btn btn--icon', onSelect, icon(svg))
  node.setAttribute('aria-label', label)
  node.title = label
  return node
}
