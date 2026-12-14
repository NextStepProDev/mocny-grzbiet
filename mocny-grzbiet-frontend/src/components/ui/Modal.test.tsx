import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Modal } from './Modal'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

/**
 * Nesting is the normal case here — a delete confirmation over a training's details, the video
 * picker over the training form — and both of these went wrong before the modals shared a stack.
 */
describe('Modal nesting', () => {
  it('shouldKeepPageLockedWhenInnerModalCloses', () => {
    const { rerender } = render(
      <>
        <Modal isOpen onClose={() => {}} title="Szczegóły">outer</Modal>
        <Modal isOpen onClose={() => {}} title="Na pewno?">inner</Modal>
      </>,
    )
    expect(document.body.style.overflow).toBe('hidden')

    // The confirmation goes away; the details behind it are still covering the page.
    rerender(
      <>
        <Modal isOpen onClose={() => {}} title="Szczegóły">outer</Modal>
        <Modal isOpen={false} onClose={() => {}} title="Na pewno?">inner</Modal>
      </>,
    )
    expect(document.body.style.overflow).toBe('hidden')

    rerender(
      <>
        <Modal isOpen={false} onClose={() => {}} title="Szczegóły">outer</Modal>
        <Modal isOpen={false} onClose={() => {}} title="Na pewno?">inner</Modal>
      </>,
    )
    expect(document.body.style.overflow).toBe('')
  })

  it('shouldCloseOnlyTheTopmostModalOnEscape', () => {
    const closeOuter = vi.fn()
    const closeInner = vi.fn()
    render(
      <>
        <Modal isOpen onClose={closeOuter} title="Szczegóły">outer</Modal>
        <Modal isOpen onClose={closeInner} title="Na pewno?">inner</Modal>
      </>,
    )

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(closeInner).toHaveBeenCalledTimes(1)
    expect(closeOuter).not.toHaveBeenCalled()
  })

  it('shouldCloseASingleModalOnEscape', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szczegóły">outer</Modal>)

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})

/**
 * The phone sheet shows a grab handle, and a handle promises a pull: dragging the header down past
 * a threshold closes the dialog, a short pull springs back, and the close button stays a button.
 */
describe('Modal sheet drag', () => {
  // The sheet is a phone layout. Newer jsdom ships its own matchMedia and reports a 1024px window,
  // which counts as the desktop card (no drag), so pin a phone viewport instead of relying on the default.
  let originalMatchMedia: typeof window.matchMedia
  beforeEach(() => {
    originalMatchMedia = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: false, media: query })) as unknown as typeof window.matchMedia
  })
  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  const header = () => screen.getByRole('heading', { name: 'Szablon' }).parentElement!.parentElement!

  function drag(from: Element, dy: number, pointerType = 'touch') {
    fireEvent.pointerDown(from, { pointerId: 1, clientY: 100, pointerType, isPrimary: true, button: 0 })
    fireEvent.pointerMove(from, { pointerId: 1, clientY: 100 + dy, pointerType })
    fireEvent.pointerUp(from, { pointerId: 1, clientY: 100 + dy, pointerType })
  }

  it('shouldCloseWhenTheSheetIsPulledDownFarEnough', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

    drag(header(), 160)

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shouldStayOpenAfterAShortPull', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

    drag(header(), 30)

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog').style.translate).toBe('')
  })

  it('shouldNotCloseOnAnUpwardPull', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

    drag(header(), -200)

    expect(onClose).not.toHaveBeenCalled()
  })

  it('shouldIgnoreAMouseDragSoDesktopDialogsStayPut', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

    drag(header(), 300, 'mouse')

    expect(onClose).not.toHaveBeenCalled()
  })

  it('shouldNotPullTheCentredDialogOnATouchTablet', () => {
    const original = window.matchMedia
    window.matchMedia = ((query: string) => ({ matches: query.includes('min-width'), media: query })) as unknown as typeof window.matchMedia
    try {
      const onClose = vi.fn()
      render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

      drag(header(), 300)

      expect(onClose).not.toHaveBeenCalled()
    } finally {
      window.matchMedia = original
    }
  })

  it('shouldNotStartADragFromTheCloseButton', () => {
    const onClose = vi.fn()
    render(<Modal isOpen onClose={onClose} title="Szablon">treść</Modal>)

    drag(screen.getByRole('button', { name: 'actions.close' }), 300)

    expect(onClose).not.toHaveBeenCalled()
  })
})
