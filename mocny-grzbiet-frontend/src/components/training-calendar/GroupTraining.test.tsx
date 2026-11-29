import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TrainingFormModal } from './TrainingFormModal'
import { TrainingDetailModal } from './TrainingDetailModal'
import { TrainingTile } from './TrainingTile'
import type { PartnerCandidate, TrainingCalendarAdapter } from './adapter'
import type { PersonalTraining } from '../../types'

vi.mock('react-i18next', () => ({
  // Interpolation spelled out, so a test can see which names went into a sentence.
  useTranslation: () => ({
    t: (key: string, vars?: Record<string, unknown>) =>
      vars?.names ? `${key}[${vars.names}]` : vars?.count != null ? `${key}[${vars.count}]` : key,
  }),
  initReactI18next: { type: '3rdParty', init: () => {} },
}))

vi.mock('../../api/notes', () => ({
  notesApi: { get: vi.fn().mockResolvedValue({ body: '', updatedAt: null }), save: vi.fn(), remove: vi.fn(), markers: vi.fn() },
  noteKey: () => ['admin', 'notes', 'training', 't1'],
  notePath: () => '/admin/notes/training/t1',
  NOTES_KEY_PREFIX: ['admin', 'notes'],
}))

const KASIA: PartnerCandidate = { id: 'u-kasia', name: 'Kasia Nowak' }
const OLA: PartnerCandidate = { id: 'u-ola', name: 'Ola Kowalska' }

const groupTraining: PersonalTraining = {
  id: 't1', kind: 'TRAINING', date: '2027-03-10', startTime: '18:00:00', endTime: null,
  title: 'Siła w parze', description: null, targetCalories: null, status: 'PLANNED',
  completedAt: null, feedback: null, rpe: null,
  createdByAdmin: true, lastModifiedByAdmin: true,
  unread: false, commentCount: 0, attachments: [], seriesId: null,
  groupId: 'g1', partners: ['Kasia', 'Ola'],
  version: 0, createdAt: '2027-03-01T10:00:00Z', updatedAt: '2027-03-01T10:00:00Z',
}

function renderForm(props: { partnerOptions?: PartnerCandidate[]; training?: PersonalTraining | null }) {
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  render(
    <TrainingFormModal training={props.training ?? null} date="2027-03-10" onClose={vi.fn()}
      onSubmit={onSubmit} onConflictRefresh={vi.fn()} canAttach={false} canRepeat
      partnerOptions={props.partnerOptions} />,
  )
  return onSubmit
}

describe('Group training — creating', () => {
  it('shouldSendThePickedPartners', async () => {
    const user = userEvent.setup()
    const onSubmit = renderForm({ partnerOptions: [KASIA, OLA] })

    await user.type(screen.getByLabelText('form.title'), 'Siła w parze')
    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByRole('button', { name: 'form.save' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ partnerIds: ['u-kasia'] })))
  })

  it('shouldSendNoPartnersForAOneToOne', async () => {
    const user = userEvent.setup()
    const onSubmit = renderForm({ partnerOptions: [KASIA] })

    await user.type(screen.getByLabelText('form.title'), 'Siła')
    await user.click(screen.getByRole('button', { name: 'form.save' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('partnerIds')
  })

  it('shouldDropThePartnersWhenTheEntryBecomesATask', async () => {
    const user = userEvent.setup()
    const onSubmit = renderForm({ partnerOptions: [KASIA] })

    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))
    // The server refuses a group task; the picker goes and so does what was picked in it.
    expect(screen.queryByLabelText('Kasia Nowak')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('form.title'), 'Kalorie')
    await user.click(screen.getByRole('button', { name: 'form.save' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('partnerIds')
  })

  /**
   * The picker going away was the whole signal, and nobody watches a section they already filled in:
   * a coach picked Kasia, switched to a task and saved believing Kasia had it too (29.11.2026).
   */
  it('shouldSayWhoWasDroppedWhenTheEntryBecomesATask', async () => {
    const user = userEvent.setup()
    renderForm({ partnerOptions: [KASIA, OLA] })

    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByLabelText('Ola Kowalska'))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))

    expect(screen.getByRole('status')).toHaveTextContent('group.droppedForTask[Kasia Nowak, Ola Kowalska]')
  })

  it('shouldKeepTheNoticeWhenTaskIsClickedAgain', async () => {
    const user = userEvent.setup()
    renderForm({ partnerOptions: [KASIA] })

    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))

    expect(screen.getByRole('status')).toHaveTextContent('group.droppedForTask[Kasia Nowak]')
  })

  it('shouldNotBringThePicksBackWhenSwitchingBackToATraining', async () => {
    const user = userEvent.setup()
    renderForm({ partnerOptions: [KASIA, OLA] })

    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))
    await user.click(screen.getByRole('button', { name: 'form.kind.TRAINING' }))

    // The notice said they were dropped; reviving them unseen would make that a lie.
    expect(screen.getByLabelText('group.toggle')).not.toBeChecked()
    expect(screen.queryByText(/group.droppedForTask/)).not.toBeInTheDocument()
  })

  it('shouldSayNothingWhenNobodyWasPicked', async () => {
    const user = userEvent.setup()
    renderForm({ partnerOptions: [KASIA] })

    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByRole('button', { name: 'form.kind.TASK' }))

    expect(screen.queryByText(/group.droppedForTask/)).not.toBeInTheDocument()
  })

  /** Most sessions are one-to-one: the list of every other client must not sit open in each form. */
  it('shouldKeepThePartnerListClosedUntilAsked', () => {
    renderForm({ partnerOptions: [KASIA, OLA] })

    expect(screen.getByLabelText('group.toggle')).not.toBeChecked()
    expect(screen.queryByLabelText('Kasia Nowak')).not.toBeInTheDocument()
    expect(screen.queryByText('group.pickLabel')).not.toBeInTheDocument()
  })

  it('shouldForgetThePicksWhenTheTickGoes', async () => {
    const user = userEvent.setup()
    const onSubmit = renderForm({ partnerOptions: [KASIA, OLA] })

    await user.type(screen.getByLabelText('form.title'), 'Siła')
    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByLabelText('Kasia Nowak'))
    await user.click(screen.getByLabelText('group.toggle'))
    await user.click(screen.getByRole('button', { name: 'form.save' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('partnerIds')

    // And ticking again starts from nobody, not from the forgotten pick.
    await user.click(screen.getByLabelText('group.toggle'))
    expect(screen.getByLabelText('Kasia Nowak')).not.toBeChecked()
  })

  /** Enter in a search box means "search", not "save the training": nothing is ready to save yet. */
  it('shouldNotSaveWhenEnterIsPressedInTheSearch', async () => {
    const user = userEvent.setup()
    const many: PartnerCandidate[] = Array.from({ length: 8 }, (_, i) => ({ id: `u${i}`, name: `Osoba Nr${i}` }))
    const onSubmit = renderForm({ partnerOptions: many })

    await user.type(screen.getByLabelText('form.title'), 'Siła')
    await user.click(screen.getByLabelText('group.toggle'))
    await user.type(screen.getByPlaceholderText('group.searchPlaceholder'), 'nr3{Enter}')

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Osoba Nr3')).toBeInTheDocument()
  })

  it('shouldNotOfferPartnersToTheClientOrWhenEditing', () => {
    renderForm({})
    expect(screen.queryByText('group.pickLabel')).not.toBeInTheDocument()
  })

  it('shouldWarnThatAnEditReachesThePartners', () => {
    renderForm({ partnerOptions: [KASIA], training: groupTraining })

    expect(screen.queryByText('group.pickLabel')).not.toBeInTheDocument()
    expect(screen.getByText('group.editHint[Kasia, Ola]')).toBeInTheDocument()
  })
})

describe('Group training — seeing and deleting', () => {
  function renderDetail(entry: PersonalTraining) {
    const onDelete = vi.fn().mockResolvedValue(undefined)
    const adapter: TrainingCalendarAdapter = {
      role: 'coach', athleteId: 'a1', rangeKey: (from, to) => ['test', from, to],
      fetchRange: vi.fn(), createTraining: vi.fn(), updateTraining: vi.fn(),
      deleteTraining: vi.fn(), duplicateTraining: vi.fn(), pasteTraining: vi.fn(),
      getComments: vi.fn().mockResolvedValue([]), addComment: vi.fn(),
      deleteCommentPhoto: vi.fn(), markSeen: vi.fn(), dismissDeletions: vi.fn(),
    }
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TrainingDetailModal training={entry} adapter={adapter} onClose={vi.fn()} onEdit={vi.fn()}
          onDelete={onDelete} onDuplicate={vi.fn()} />
      </QueryClientProvider>,
    )
    return onDelete
  }

  async function confirmDelete(user: ReturnType<typeof userEvent.setup>, onlyThis: boolean) {
    await user.click(screen.getAllByRole('button', { name: 'detail.delete' })[0])
    if (onlyThis) {
      await user.click(screen.getByLabelText('group.deleteOnlyThis[Kasia, Ola]'))
    }
    const buttons = screen.getAllByRole('button', { name: 'detail.delete' })
    await user.click(buttons[buttons.length - 1])
  }

  it('shouldNameThePartners', () => {
    renderDetail(groupTraining)
    expect(screen.getByText('group.with[Kasia, Ola]')).toBeInTheDocument()
  })

  it('shouldCancelForEveryoneByDefault', async () => {
    const user = userEvent.setup()
    const onDelete = renderDetail(groupTraining)

    await confirmDelete(user, false)

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(groupTraining, false, false))
  })

  it('shouldTakeOnlyThisPersonOffWhenAsked', async () => {
    const user = userEvent.setup()
    const onDelete = renderDetail(groupTraining)

    await confirmDelete(user, true)

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(groupTraining, false, true))
  })

  it('shouldNotOfferOnlyThisForAOneToOne', async () => {
    const user = userEvent.setup()
    renderDetail({ ...groupTraining, groupId: null, partners: [] })

    await user.click(screen.getAllByRole('button', { name: 'detail.delete' })[0])
    expect(screen.queryByText(/group\.deleteOnlyThis/)).not.toBeInTheDocument()
  })

  it('shouldShowThePartnersOnTheCardAndAnIconInAMonthCell', () => {
    const labels = {
      onOpen: vi.fn(), copyLabel: 'c', cutLabel: 'x', unreadLabel: 'u', commentsLabel: 'k',
      taskLabel: 't', caloriesLabel: 'kcal', groupLabel: 'Trening wspólny',
    }
    const { unmount } = render(<TrainingTile training={groupTraining} {...labels} />)
    expect(screen.getByText('Kasia, Ola')).toBeInTheDocument()
    unmount()

    render(<TrainingTile training={groupTraining} compact {...labels} />)
    expect(screen.queryByText('Kasia, Ola')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Trening wspólny')).toBeInTheDocument()
  })
})
