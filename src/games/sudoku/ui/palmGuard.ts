/**
 * Decides whether a lifting finger was a resting palm, so that its click can be dropped. DOM-free.
 * The verdict of the latest pointerup applies to the click that follows it: click has no pointerId in
 * older browsers, and every pointer click comes right after its own pointerup.
 */
export interface PalmGuard {
  down(id: number, pointerType: string): void
  up(id: number, pointerType: string): void
  cancel(id: number): void
  /** True if the pointer lifted last was a palm. */
  palmLifted(): boolean
  /** True if the click with this `event.detail` must not reach its button. */
  blocksClick(detail: number): boolean
}

export function createPalmGuard(isPalm: () => boolean, writing: boolean): PalmGuard {
  /** Counts pen contacts and lifts, to tell whether the pen was used while a finger stayed down. */
  let penEvents = 0
  const touches = new Map<number, { palm: boolean; penEvents: number }>()
  let lifted = false

  // With writing off the pen is just another finger.
  const notePen = (pointerType: string) => {
    if (writing && pointerType === 'pen') penEvents++
  }

  return {
    down(id, pointerType) {
      notePen(pointerType)
      if (pointerType === 'touch') touches.set(id, { palm: isPalm(), penEvents })
    },
    up(id, pointerType) {
      notePen(pointerType)
      const touch = pointerType === 'touch' ? touches.get(id) : undefined
      touches.delete(id)
      lifted = !!touch && (touch.palm || touch.penEvents !== penEvents || isPalm())
    },
    cancel(id) {
      touches.delete(id)
    },
    palmLifted: () => lifted,
    blocksClick(detail) {
      // Keyboard and assistive technology clicks have no pointer behind them.
      if (detail === 0) return false
      const blocked = lifted
      lifted = false
      return blocked
    },
  }
}
