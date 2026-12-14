import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PhotoSlot } from './PhotoSlot'

describe('PhotoSlot', () => {
  it('shows the photo with its description when there is one', () => {
    render(<PhotoSlot src="/images/hero.jpg" alt="Kacper Dąbrowski podczas treningu" />)
    expect(screen.getByRole('img', { name: 'Kacper Dąbrowski podczas treningu' })).toBeInTheDocument()
  })

  // Every photo on the page is dimmed a little, so white text laid next to it stays readable.
  it('dims the photo by default', () => {
    render(<PhotoSlot src="/images/work-1.jpg" alt="Trening" />)
    expect(screen.getByRole('img', { name: 'Trening' })).toHaveClass('brightness-90')
  })

  // The hero takes the dimming off and lifts the photo on portrait screens, so Kacper's face sits
  // above the headline instead of under it. Both classes would fight if the default stayed alongside.
  it('replaces the default dimming with the classes the caller passes', () => {
    render(<PhotoSlot src="/images/hero.jpg" alt="Kacper" imageClassName="portrait:top-auto portrait:h-[140%]" />)
    const photo = screen.getByRole('img', { name: 'Kacper' })
    expect(photo).toHaveClass('portrait:top-auto', 'portrait:h-[140%]')
    expect(photo).not.toHaveClass('brightness-90')
  })

  // The placeholder is decoration. Announcing it with the photo's description would tell a
  // screen-reader user about a picture of Kacper that is not there.
  it('does not announce a photo that does not exist yet', () => {
    render(<PhotoSlot alt="Kacper Dąbrowski podczas treningu" />)
    expect(screen.queryByRole('img')).toBeNull()
  })
})
