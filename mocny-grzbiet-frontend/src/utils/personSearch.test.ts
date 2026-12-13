import { describe, it, expect } from 'vitest'
import { matchesPerson } from './personSearch'

const ania = { firstName: 'Anna', lastName: 'Żółkiewska', email: 'ania.z@gmail.com' }

describe('matchesPerson', () => {
  it('finds by first name, surname and both in any order', () => {
    expect(matchesPerson(ania, 'ann')).toBe(true)
    expect(matchesPerson(ania, 'zolk')).toBe(true)
    expect(matchesPerson(ania, 'żółkiewska anna')).toBe(true)
  })

  it('finds by any fragment of the e-mail address', () => {
    expect(matchesPerson(ania, 'gmail')).toBe(true)
    expect(matchesPerson(ania, 'ia.z@')).toBe(true)
  })

  it('does not match in the middle of a name', () => {
    expect(matchesPerson({ ...ania, email: 'x@y.pl' }, 'kiew')).toBe(false)
  })

  it('lets everyone through for an empty or blank query', () => {
    expect(matchesPerson(ania, '')).toBe(true)
    expect(matchesPerson(ania, '   ')).toBe(true)
  })
})
