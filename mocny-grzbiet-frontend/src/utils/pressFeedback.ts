/**
 * The app-wide "click": whatever is pressed sinks a little and springs back with a small overshoot.
 * <p>
 * One delegated listener on the document instead of an `active:scale-*` class on every control, so
 * a button, a link styled as one, a tile or a calendar row added tomorrow gets it without anyone
 * remembering to. The old per-element classes moved by 3% with no release at all — too little to
 * see under a thumb.
 * <p>
 * Runs through the Web Animations API on the individual `scale` property, not through CSS
 * transitions: a transition would have to share `transition-property` with each element's own
 * `transition-colors`/`transition-all`, and whichever utility came later in the stylesheet would
 * silently drop the other. `scale` also composes with a `transform` the element already has (the
 * tool tiles lift on hover).
 */

/** What counts as pressable. Text links in a paragraph match too, but are inline and skipped below. */
const PRESSABLE = 'button, a[href], [role="button"], summary'

/**
 * How far the element sinks, in pixels across its longer side. Fixed in pixels rather than as a
 * fraction, so a small icon button and a full-width list row read as the same press: a 4% shrink
 * of a 1200 px row would lunge 48 px.
 */
const PRESS_DEPTH_PX = 6
const MAX_SHRINK = 0.06

/**
 * A finger that lands on a list row may be starting a scroll. The press waits this long, and a
 * scroll (pointercancel) inside the window never sinks the row — the same grace iOS gives its own
 * table cells.
 */
const TOUCH_DELAY_MS = 70

const PRESS_IN_MS = 90
const RELEASE_MS = 420

const PRESSED_FILTER = 'brightness(0.92)'

/** How far past its rest size the element springs on release, as a share of the press depth. */
const OVERSHOOT = 0.35

interface Depth {
  shrink: number
  /** 0 when springing past rest would poke out of the viewport (a full-width row on a phone). */
  overshoot: number
}

interface Press {
  element: HTMLElement
  depth: Depth
  animation: Animation | null
  timer: ReturnType<typeof setTimeout> | null
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The control under the pointer, or null when it should not react. */
export function pressTarget(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null
  const element = target.closest<HTMLElement>(PRESSABLE)
  if (!element) return null
  if (element.closest('[data-no-press]')) return null
  // A disabled or loading control ignores the click, so it must not pretend to take it.
  if (element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true') return null
  // Transforms do not apply to inline boxes, and a link inside a sentence should not jump anyway.
  if (getComputedStyle(element).display === 'inline') return null
  if (typeof element.animate !== 'function') return null
  return element
}

function depthOf(element: HTMLElement): Depth {
  const box = element.getBoundingClientRect()
  const longer = Math.max(box.width, box.height)
  const shrink = longer > 0 ? Math.min(MAX_SHRINK, PRESS_DEPTH_PX / longer) : MAX_SHRINK
  // Growing past rest widens the page's scrollable area for a moment; an element at the screen's
  // edge would flash a sideways scrollbar, so it settles without overshooting.
  const grow = (box.width * shrink * OVERSHOOT) / 2
  const fits = box.left - grow >= 0 && box.right + grow <= document.documentElement.clientWidth
  return { shrink, overshoot: fits ? shrink * OVERSHOOT : 0 }
}

function sink(press: Press) {
  press.timer = null
  press.animation = press.element.animate(
    [
      { scale: '1', filter: 'brightness(1)' },
      { scale: String(1 - press.depth.shrink), filter: PRESSED_FILTER },
    ],
    { duration: PRESS_IN_MS, easing: 'ease-out', fill: 'forwards' },
  )
}

/** Back up past the rest size and settle: the overshoot is what makes it feel like a click. */
function springBack(element: HTMLElement, { shrink, overshoot }: Depth) {
  element.animate(
    [
      { scale: String(1 - shrink), filter: PRESSED_FILTER },
      { scale: String(1 + overshoot), filter: 'brightness(1)', offset: 0.45 },
      { scale: String(1 - shrink * 0.08), offset: 0.75 },
      { scale: '1', filter: 'brightness(1)' },
    ],
    { duration: RELEASE_MS, easing: 'ease-out' },
  )
}

/** Wires the press feel to `doc`; returns the function that removes it. */
export function installPressFeedback(doc: Document = document): () => void {
  let current: Press | null = null

  const drop = (press: Press) => {
    if (press.timer !== null) clearTimeout(press.timer)
    press.animation?.cancel()
  }

  const release = (event: Event) => {
    const press = current
    if (!press) return
    current = null
    drop(press)
    // Only a release that lands on the control is a click. A cancelled press (scroll, drag, the
    // window losing focus) or a mouse slid off before letting go just lets go, with no bounce.
    const clicked = event.type === 'pointerup'
      && event.target instanceof Node && press.element.contains(event.target)
    if (clicked) springBack(press.element, press.depth)
  }

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || reducedMotion()) return
    const element = pressTarget(event.target)
    if (!element) return
    if (current) drop(current)
    const press: Press = { element, depth: depthOf(element), animation: null, timer: null }
    current = press
    if (event.pointerType === 'touch') {
      press.timer = setTimeout(() => sink(press), TOUCH_DELAY_MS)
    } else {
      sink(press)
    }
  }

  // Enter or Space on a focused control fires a click with no pointer behind it (detail 0):
  // give it the same press, played in one go.
  const onClick = (event: MouseEvent) => {
    if (event.detail !== 0 || reducedMotion()) return
    const element = pressTarget(event.target)
    if (!element) return
    springBack(element, depthOf(element))
  }

  doc.addEventListener('pointerdown', onPointerDown, { passive: true })
  doc.addEventListener('pointerup', release, { passive: true })
  doc.addEventListener('pointercancel', release, { passive: true })
  doc.addEventListener('dragstart', release, { passive: true })
  doc.addEventListener('click', onClick, { passive: true })
  // A dialog or another app taking focus mid-press swallows the pointerup.
  doc.defaultView?.addEventListener('blur', release)

  return () => {
    doc.removeEventListener('pointerdown', onPointerDown)
    doc.removeEventListener('pointerup', release)
    doc.removeEventListener('pointercancel', release)
    doc.removeEventListener('dragstart', release)
    doc.removeEventListener('click', onClick)
    doc.defaultView?.removeEventListener('blur', release)
    if (current) drop(current)
    current = null
  }
}
