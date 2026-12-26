import type { ChoiceDialog } from '../core/game'
import { button, el } from './dom'

let dismissCurrent: (() => void) | null = null
let counter = 0

/** Closes the open dialog, if any, as dismissed. */
export function dismissDialog(): void {
  dismissCurrent?.()
}

/** Own modal overlay (no <dialog>: Safari 14). Implements `GameContext.choose`. */
export function choose(dialog: ChoiceDialog): Promise<string | null> {
  dismissDialog()
  return new Promise((resolve) => {
    const dismissable = dialog.cancelLabel !== undefined
    const previous = document.activeElement
    const background = document.getElementById('app')
    const id = `dialog-${++counter}`

    const close = (result: string | null) => {
      dismissCurrent = null
      document.removeEventListener('keydown', onKey, true)
      overlay.remove()
      background?.removeAttribute('aria-hidden')
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
      resolve(result)
    }

    const options = dialog.options.map((option) =>
      button(
        `btn dialog__option${option.primary ? ' btn--primary' : ''}`,
        () => close(option.id),
        el('span', { class: 'dialog__label' }, option.label),
        option.description ? el('span', { class: 'dialog__description' }, option.description) : null,
      ),
    )
    const cancel = dismissable ? button('btn btn--ghost', () => close(null), dialog.cancelLabel) : null

    const panel = el(
      'div',
      { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-title`, tabindex: '-1' },
      el('h2', { class: 'dialog__title', id: `${id}-title` }, dialog.title),
      dialog.message ? el('p', { class: 'dialog__message', id: `${id}-message` }, dialog.message) : null,
      el('div', { class: 'dialog__options' }, ...options, cancel),
    )
    if (dialog.message) panel.setAttribute('aria-describedby', `${id}-message`)
    const overlay = el('div', { class: 'overlay' }, panel)
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay && dismissable) close(null)
    })

    function onKey(event: KeyboardEvent) {
      // Keep keys away from the game behind the dialog.
      event.stopPropagation()
      if (event.key === 'Escape' && dismissable) {
        event.preventDefault()
        close(null)
      } else if (event.key === 'Tab') {
        const items = Array.from(panel.querySelectorAll('button'))
        if (!items.length) return
        const index = items.indexOf(document.activeElement as HTMLButtonElement)
        const next = event.shiftKey ? (index <= 0 ? items.length - 1 : index - 1) : (index + 1) % items.length
        event.preventDefault()
        items[next]!.focus()
      }
    }

    document.addEventListener('keydown', onKey, true)
    document.body.append(overlay)
    background?.setAttribute('aria-hidden', 'true')
    dismissCurrent = () => close(null)
    const primary = dialog.options.findIndex((o) => o.primary)
    ;(options[Math.max(primary, 0)] ?? cancel ?? panel).focus({ preventScroll: true })
  })
}
