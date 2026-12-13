import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PARTNER_SEARCH_FROM, PartnerPicker } from './PartnerPicker'
import { matchesName as matchesPartner } from '../../utils/personSearch'
import type { PartnerCandidate } from './adapter'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, vars?: { count?: number }) => vars?.count != null ? `${key}[${vars.count}]` : key,
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}))

const PEOPLE: PartnerCandidate[] = [
  { id: '1', name: 'Ola Kowalska' },
  { id: '2', name: 'Ola Nowak' },
  { id: '3', name: 'Anna Kowal' },
  { id: '4', name: 'Joanna Wiśniewska' },
  { id: '5', name: 'Łukasz Żółkiewski' },
  { id: '6', name: 'Kasia Zielińska' },
  { id: '7', name: 'Beata Lis' },
  { id: '8', name: 'Piotr Mazur' },
]

function Harness({ options = PEOPLE, initial = [] as string[] }) {
  const [selected, setSelected] = useState(initial)
  return <PartnerPicker options={options} selected={selected} onChange={setSelected} />
}

const visibleNames = () => screen.queryAllByRole('checkbox').map(box => box.closest('label')!.textContent)

describe('matchesPartner', () => {
  it('finds a person by the surname as well as the first name', () => {
    expect(matchesPartner('Ola Kowalska', 'kow')).toBe(true)
    expect(matchesPartner('Ola Kowalska', 'ola')).toBe(true)
  })

  it('needs every typed word, in any order', () => {
    expect(matchesPartner('Ola Kowalska', 'kowalska ola')).toBe(true)
    expect(matchesPartner('Ola Nowak', 'ola kow')).toBe(false)
  })

  it('matches the start of a word, so "an" does not find every Joanna', () => {
    expect(matchesPartner('Joanna Wiśniewska', 'an')).toBe(false)
    expect(matchesPartner('Anna Kowal', 'an')).toBe(true)
  })

  it('ignores letter case and Polish diacritics, including ł', () => {
    expect(matchesPartner('Łukasz Żółkiewski', 'lukasz zolk')).toBe(true)
    expect(matchesPartner('Joanna Wiśniewska', 'WISN')).toBe(true)
  })
})

describe('PartnerPicker', () => {
  it('narrows the list and says how many match after every letter', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const search = screen.getByPlaceholderText('group.searchPlaceholder')

    await user.type(search, 'k')
    expect(screen.getByText('group.matches[3]')).toBeInTheDocument()
    await user.type(search, 'ow')
    expect(screen.getByText('group.matches[2]')).toBeInTheDocument()
    expect(visibleNames()).toEqual(['Anna Kowal', 'Ola Kowalska'])
    await user.type(search, 'x')
    expect(screen.getByText('group.noMatches')).toBeInTheDocument()
    expect(visibleNames()).toEqual([])
  })

  it('keeps a picked person on top whatever is typed', async () => {
    const user = userEvent.setup()
    render(<Harness initial={['8']} />)

    await user.type(screen.getByPlaceholderText('group.searchPlaceholder'), 'kow')

    expect(visibleNames()).toEqual(['Piotr Mazur', 'Anna Kowal', 'Ola Kowalska'])
    expect(screen.getByLabelText('Piotr Mazur')).toBeChecked()
  })

  it('shows no count before anything is typed', () => {
    render(<Harness />)
    expect(screen.queryByText(/group.matches|group.noMatches/)).not.toBeInTheDocument()
  })

  it('offers no search field for a list short enough to see at once', () => {
    render(<Harness options={PEOPLE.slice(0, PARTNER_SEARCH_FROM - 1)} />)
    expect(screen.queryByPlaceholderText('group.searchPlaceholder')).not.toBeInTheDocument()
    expect(visibleNames()).toHaveLength(PARTNER_SEARCH_FROM - 1)
  })
})
