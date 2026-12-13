import { describe, it, expect } from 'vitest'

/**
 * The press feel is app-wide (`utils/pressFeedback`, mounted once in App). A per-element
 * `active:scale-*` class would fight it: both write the `scale` property, so the control would get
 * two different presses depending on which won. Nothing looks wrong at the call site, hence a gate.
 * An element that must not move opts out with `data-no-press`.
 */

const sources = import.meta.glob('../**/*.{ts,tsx}', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

const OWNER = '../utils/pressFeedback.ts'

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
}

describe('press feedback', () => {
  it('leaves the press to the app-wide handler', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !/\.test\.tsx?$/.test(path))
      .filter(([, source]) => /active:(-?scale|translate)/.test(stripComments(source)))
      .map(([path]) => path)

    expect(
      offenders,
      'Pressing is handled app-wide by utils/pressFeedback; drop the active:scale-* class ' +
        '(or mark the element data-no-press if it must stay still).\n' + offenders.join('\n'),
    ).toEqual([])
  })

  it('sees the files it is meant to guard', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20)
    expect(sources[OWNER]).toBeDefined()
  })
})
