import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AdminExerciseVideos } from './AdminExerciseVideos'
import type { ExerciseVideo } from '../../types'

vi.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => {} },
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts?.total !== undefined ? `${key}:${String(opts.shown)}/${String(opts.total)}` : key,
  }),
}))

vi.mock('../../api/admin', () => ({
  adminApi: {
    getExerciseVideos: vi.fn(),
    setExerciseVideoArchived: vi.fn(),
    deleteExerciseVideo: vi.fn(),
  },
}))

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}))

const video = (n: number): ExerciseVideo => ({
  id: `v${n}`, name: `Film ${n}`, url: `https://youtu.be/${n}`, description: null,
  thumbnailUrl: '', archived: false,
} as unknown as ExerciseVideo)

/** A library of `total` clips, served in pages the way the backend does. */
async function renderLibrary(total: number) {
  const { adminApi } = await import('../../api/admin')
  vi.mocked(adminApi.getExerciseVideos).mockImplementation(async ({ page = 0, size = 50 } = {}) => {
    const all = Array.from({ length: total }, (_, i) => video(i + 1))
    return {
      content: all.slice(page * size, (page + 1) * size),
      page, size, totalElements: total, totalPages: Math.ceil(total / size),
    }
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><AdminExerciseVideos /></QueryClientProvider>)
  return adminApi
}

describe('AdminExerciseVideos', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shouldLoadTheRestOfALongLibraryOnShowMore', async () => {
    const api = await renderLibrary(70)

    expect(await screen.findByText('Film 30')).toBeInTheDocument()
    expect(screen.queryByText('Film 31')).not.toBeInTheDocument()
    expect(screen.getByText('videos.shown:30/70')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'videos.showMore' }))
    expect(await screen.findByText('Film 60')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'videos.showMore' }))
    expect(await screen.findByText('Film 70')).toBeInTheDocument()
    expect(screen.getByText('videos.shown:70/70')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'videos.showMore' })).not.toBeInTheDocument()
    expect(api.getExerciseVideos).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, size: 30 }))
  })

  it('shouldNotOfferMoreWhenEverythingFitsOnePage', async () => {
    await renderLibrary(3)

    expect(await screen.findByText('Film 3')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'videos.showMore' })).not.toBeInTheDocument()
  })

  it('shouldSayNothingMatchesRatherThanTheLibraryIsEmptyWhileSearching', async () => {
    await renderLibrary(0)
    expect(await screen.findByText('videos.empty')).toBeInTheDocument()

    await userEvent.type(screen.getByPlaceholderText('videos.searchPlaceholder'), 'przysiad')

    expect(await screen.findByText('videos.noMatches')).toBeInTheDocument()
  })
})
