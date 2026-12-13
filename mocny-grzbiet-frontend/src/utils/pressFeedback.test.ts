import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent } from '@testing-library/react'
import { installPressFeedback } from './pressFeedback'

type Frames = Keyframe[]

let animate: ReturnType<typeof vi.fn>
let uninstall: () => void

function setReducedMotion(reduce: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function mount(html: string): HTMLElement {
  document.body.innerHTML = html
  return document.body.firstElementChild as HTMLElement
}

/** The scales an animation passes through, first to last. */
const scales = (call: unknown[]) => (call[0] as Frames).map(frame => Number(frame.scale))

const down = (el: Element, pointerType = 'mouse') =>
  fireEvent.pointerDown(el, { button: 0, isPrimary: true, pointerType })

describe('press feedback', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setReducedMotion(false)
    animate = vi.fn(() => ({ cancel: vi.fn() }))
    HTMLElement.prototype.animate = animate as unknown as typeof HTMLElement.prototype.animate
    uninstall = installPressFeedback(document)
  })

  afterEach(() => {
    uninstall()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('shouldSinkOnPressAndSpringPastRestOnRelease', () => {
    const button = mount('<button>Zapisz</button>')

    down(button)
    expect(animate).toHaveBeenCalledTimes(1)
    const [from, to] = scales(animate.mock.calls[0])
    expect(from).toBe(1)
    expect(to).toBeLessThan(1)

    fireEvent.pointerUp(button)
    expect(animate).toHaveBeenCalledTimes(2)
    const release = scales(animate.mock.calls[1])
    expect(Math.max(...release)).toBeGreaterThan(1)
    expect(release.at(-1)).toBe(1)
  })

  it('shouldSettleWithoutOvershootWhenTheElementSpansTheScreen', () => {
    const row = mount('<button>Ania</button>')
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(390)
    row.getBoundingClientRect = () => ({ left: 0, right: 390, width: 390, height: 56 }) as DOMRect

    down(row)
    fireEvent.pointerUp(row)

    expect(Math.max(...scales(animate.mock.calls[1]))).toBe(1)
  })

  it('shouldPressARowWithFewerPixelsThanASmallButtonWouldScale', () => {
    const row = mount('<button>Ania</button>')
    row.getBoundingClientRect = () => ({ left: 0, right: 1200, width: 1200, height: 56 }) as DOMRect

    down(row)

    // 6 px across 1200 px, not the 6% cap a small icon button gets.
    expect(scales(animate.mock.calls[0])[1]).toBeCloseTo(1 - 6 / 1200)
  })

  it('shouldReactToTheControlWhenItsIconIsPressed', () => {
    mount('<button><svg><path id="icon"></path></svg></button>')

    down(document.getElementById('icon')!)

    expect(animate).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a disabled button', '<button disabled>Zapisz</button>'],
    ['an aria-disabled control', '<a href="/x" style="display:block" aria-disabled="true">Dalej</a>'],
    ['a link inside a sentence', '<a href="/regulamin">regulamin</a>'],
    ['an opted-out control', '<div data-no-press><button>X</button></div>'],
    ['plain text', '<p>Tekst</p>'],
  ])('shouldIgnore %s', (_, html) => {
    const root = mount(html)
    const target = root.querySelector('button') ?? root

    down(target)
    fireEvent.pointerUp(target)

    expect(animate).not.toHaveBeenCalled()
  })

  it('shouldPressABlockLinkStyledAsAButton', () => {
    const link = mount('<a href="/admin" style="display:flex">Panel</a>')

    down(link)

    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldNotSinkARowWhenATouchTurnsIntoAScroll', () => {
    const row = mount('<button>Ania</button>')

    down(row, 'touch')
    fireEvent.pointerCancel(row)
    vi.advanceTimersByTime(500)

    expect(animate).not.toHaveBeenCalled()
  })

  it('shouldStillClickOnAQuickTap', () => {
    const row = mount('<button>Ania</button>')

    down(row, 'touch')
    fireEvent.pointerUp(row)

    expect(animate).toHaveBeenCalledTimes(1)
    expect(Math.max(...scales(animate.mock.calls[0]))).toBeGreaterThan(1)
  })

  it('shouldSinkAHeldTouchAfterTheGracePeriod', () => {
    const row = mount('<button>Ania</button>')

    down(row, 'touch')
    expect(animate).not.toHaveBeenCalled()
    vi.advanceTimersByTime(100)

    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldLetGoWithoutABounceWhenThePressIsCancelled', () => {
    const button = mount('<button>Zapisz</button>')
    down(button)
    const sinkAnimation = animate.mock.results[0].value as { cancel: ReturnType<typeof vi.fn> }

    fireEvent.pointerCancel(button)

    expect(sinkAnimation.cancel).toHaveBeenCalled()
    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldNotBounceWhenTheMouseSlidesOffBeforeLettingGo', () => {
    document.body.innerHTML = '<button>Zapisz</button><p>obok</p>'
    const button = document.querySelector('button')!
    down(button)

    fireEvent.pointerUp(document.querySelector('p')!)

    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldLetGoWhenTheWindowLosesFocusMidPress', () => {
    const button = mount('<button>Zapisz</button>')
    down(button)
    const sinkAnimation = animate.mock.results[0].value as { cancel: ReturnType<typeof vi.fn> }

    fireEvent.blur(window)

    expect(sinkAnimation.cancel).toHaveBeenCalled()
    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldDropAPendingTouchWhenAnotherPressStarts', () => {
    document.body.innerHTML = '<button id="a">A</button><button id="b">B</button>'
    down(document.getElementById('a')!, 'touch')

    down(document.getElementById('b')!)
    vi.advanceTimersByTime(500)

    // Only B sank; A's delayed press never fired.
    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldPressOnKeyboardActivation', () => {
    const button = mount('<button>Zapisz</button>')

    fireEvent.click(button, { detail: 0 })

    expect(animate).toHaveBeenCalledTimes(1)
  })

  it('shouldNotPressTwiceForAPointerClick', () => {
    const button = mount('<button>Zapisz</button>')

    down(button)
    fireEvent.pointerUp(button)
    fireEvent.click(button, { detail: 1 })

    expect(animate).toHaveBeenCalledTimes(2)
  })

  it('shouldStayStillWhenReducedMotionIsOn', () => {
    setReducedMotion(true)
    const button = mount('<button>Zapisz</button>')

    down(button)
    fireEvent.pointerUp(button)
    fireEvent.click(button, { detail: 0 })

    expect(animate).not.toHaveBeenCalled()
  })

  it('shouldIgnoreSecondaryButtons', () => {
    const button = mount('<button>Zapisz</button>')

    fireEvent.pointerDown(button, { button: 2, isPrimary: true, pointerType: 'mouse' })

    expect(animate).not.toHaveBeenCalled()
  })

  it('shouldStopListeningOnceUninstalled', () => {
    uninstall()
    const button = mount('<button>Zapisz</button>')

    down(button)

    expect(animate).not.toHaveBeenCalled()
    uninstall = () => {}
  })
})
