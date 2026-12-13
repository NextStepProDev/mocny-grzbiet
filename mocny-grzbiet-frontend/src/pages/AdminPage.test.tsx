import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { AdminPage } from './AdminPage'

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({ t: (key: string) => key }),
}))

vi.mock('../components/seo/Seo', () => ({ Seo: () => null }))

// The modules have their own tests; here only which one the URL shows matters.
vi.mock('./admin/AdminExerciseVideos', () => ({ AdminExerciseVideos: () => <p>modul-filmy</p> }))
vi.mock('./admin/AdminTrainingTemplates', () => ({ AdminTrainingTemplates: () => <p>modul-szablony</p> }))
vi.mock('./admin/AdminDaysOff', () => ({ AdminDaysOff: () => <p>modul-dni-wolne</p> }))
vi.mock('./admin/AdminUsers', () => ({ AdminUsers: () => <p>modul-uzytkownicy</p> }))
vi.mock('./admin/AdminToolTiles', () => ({
  AdminToolTiles: () => <Link to="/admin/filmy">kafelek-filmy</Link>,
}))
vi.mock('./admin/AdminAthletes', () => ({
  AdminAthletes: ({ openAthlete, onOpen }: {
    openAthlete: { firstName: string } | null
    onOpen: (a: { firstName: string } | null) => void
  }) => openAthlete
    ? <p>kalendarz-{openAthlete.firstName}</p>
    : <button type="button" onClick={() => onOpen({ firstName: 'Ania' })}>lista-podopiecznych</button>,
}))

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      {/* Stands in for the navbar's "Panel admina", which links to the same home URL. */}
      <Link to="/admin/podopieczni">navbar-panel</Link>
      <Routes>
        <Route path="admin/:tab" element={<AdminPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AdminPage', () => {
  it('shouldShowTheClientListWithToolTilesOnTheHomePage', () => {
    renderAt('/admin/podopieczni')

    expect(screen.getByRole('button', { name: 'lista-podopiecznych' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'kafelek-filmy' })).toBeInTheDocument()
    expect(screen.queryByText('modul-filmy')).not.toBeInTheDocument()
    expect(screen.queryByText('modul-dni-wolne')).not.toBeInTheDocument()
  })

  it.each([
    ['/admin/filmy', 'modul-filmy'],
    ['/admin/szablony', 'modul-szablony'],
    ['/admin/dni-wolne', 'modul-dni-wolne'],
    ['/admin/uzytkownicy', 'modul-uzytkownicy'],
  ])('shouldShowOnlyTheToolAt %s', (path, module) => {
    renderAt(path)

    expect(screen.getByText(module)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'lista-podopiecznych' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'admin.back' })).toHaveAttribute('href', '/admin/podopieczni')
  })

  it('shouldGoFromATileToItsToolAndBack', async () => {
    renderAt('/admin/podopieczni')

    await userEvent.click(screen.getByRole('link', { name: 'kafelek-filmy' }))
    expect(screen.getByText('modul-filmy')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'admin.back' }))
    expect(screen.getByRole('button', { name: 'lista-podopiecznych' })).toBeInTheDocument()
  })

  it('shouldReturnToTheClientListWhenThePanelLinkIsClickedWithACalendarOpen', async () => {
    renderAt('/admin/podopieczni')

    await userEvent.click(screen.getByRole('button', { name: 'lista-podopiecznych' }))
    expect(screen.getByText('kalendarz-Ania')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'kafelek-filmy' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'navbar-panel' }))
    expect(screen.getByRole('button', { name: 'lista-podopiecznych' })).toBeInTheDocument()
  })

  it('shouldSendAnUnknownSectionToTheHomePage', () => {
    renderAt('/admin/cokolwiek')

    expect(screen.getByRole('button', { name: 'lista-podopiecznych' })).toBeInTheDocument()
  })
})
