import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdminAthletes } from './AdminAthletes'

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}))

const person = (id: string, firstName: string, lastName: string, email: string) => ({
  id, firstName, lastName, email, avatarUrl: null, unreadCount: 0, recordingConsent: false,
})

vi.mock('../../api/admin', () => ({
  adminApi: {
    getAthletes: vi.fn(async () => [
      person('1', 'Anna', 'Kowalska', 'ania@example.com'),
      person('2', 'Łukasz', 'Nowak', 'lukasz@firma.pl'),
      person('3', 'Ola', 'Wiśniewska', 'ola@example.com'),
    ]),
  },
}))

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <AdminAthletes openAthlete={null} onOpen={() => {}} />
    </QueryClientProvider>,
  )
}

const names = () => screen.queryAllByRole('button').map(b => b.textContent ?? '')

describe('AdminAthletes search', () => {
  it('shouldNarrowTheListAsTheCoachTypes', async () => {
    renderList()
    await screen.findByText('Anna Kowalska')

    await userEvent.type(screen.getByRole('searchbox', { name: 'athletes.search' }), 'lukasz')

    expect(names()).toHaveLength(1)
    expect(names()[0]).toContain('Łukasz Nowak')
  })

  it('shouldFindByEmail', async () => {
    renderList()
    await screen.findByText('Anna Kowalska')

    await userEvent.type(screen.getByRole('searchbox'), 'firma.pl')

    expect(names()).toHaveLength(1)
    expect(names()[0]).toContain('Łukasz')
  })

  it('shouldSayNobodyMatches', async () => {
    renderList()
    await screen.findByText('Anna Kowalska')

    await userEvent.type(screen.getByRole('searchbox'), 'zzz')

    expect(screen.getByText('athletes.noMatches')).toBeInTheDocument()
    expect(names()).toHaveLength(0)
  })

  it('shouldShowEveryoneAgainWhenTheSearchIsCleared', async () => {
    renderList()
    await screen.findByText('Anna Kowalska')
    const box = screen.getByRole('searchbox')

    await userEvent.type(box, 'ola')
    await userEvent.clear(box)

    expect(names()).toHaveLength(3)
  })
})
