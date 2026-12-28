import type { ComponentType, CSSProperties, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarOff, ChevronRight, Film, LayoutTemplate, Users } from 'lucide-react'
import { adminApi } from '../../api/admin'
import { formatDate, formatDateRange } from '../../utils/dates'
import type { DayOff } from '../../types'

function rangeLabel(dayOff: DayOff): string {
  return dayOff.startDate === dayOff.endDate
    ? formatDate(dayOff.startDate)
    : formatDateRange(dayOff.startDate, dayOff.endDate)
}

/** Feeds the tile's pointer glow; a CSS variable, so moving the mouse never re-renders React. */
function followPointer(e: PointerEvent<HTMLElement>) {
  const box = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`)
  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`)
}

/**
 * The coach's occasional tools — library, templates, days off, accounts — as tiles under the client
 * list. Each opens its own page, so the panel stays the client list plus one glance at the rest.
 * <p>
 * A tile carries the one fact worth knowing without opening it. The days-off and templates queries
 * share their keys with the module pages, so opening one is served from cache; the video and user
 * counts ask for a single row, under a key of their own (a paged list has another shape) that the
 * modules' prefix invalidation still reaches.
 */
export function AdminToolTiles() {
  const { t } = useTranslation('common')

  const videos = useQuery({
    queryKey: ['admin', 'exercise-videos', 'count'],
    queryFn: () => adminApi.getExerciseVideos({ size: 1 }),
  })
  const templates = useQuery({
    queryKey: ['admin', 'training-templates'],
    queryFn: () => adminApi.getTrainingTemplates(),
  })
  const daysOff = useQuery({
    queryKey: ['admin', 'days-off'],
    queryFn: adminApi.getDaysOff,
  })
  const users = useQuery({
    queryKey: ['admin-users', 'count'],
    queryFn: () => adminApi.getUsers({ size: 1 }),
  })
  const invitations = useQuery({
    queryKey: ['admin-invitations'],
    queryFn: adminApi.getInvitations,
  })

  // The server lists only days off still ahead or under way, soonest first.
  const nextDayOff = daysOff.data?.[0]
  const pendingInvitations = invitations.data?.length ?? 0

  const tiles: Tile[] = [
    {
      to: '/admin/filmy',
      icon: Film,
      title: t('admin.tools.videos'),
      summary: videos.data && t('admin.tools.videosCount', { count: videos.data.totalElements }),
    },
    {
      to: '/admin/szablony',
      icon: LayoutTemplate,
      title: t('admin.tools.templates'),
      summary: templates.data && t('admin.tools.templatesCount', { count: templates.data.length }),
    },
    {
      to: '/admin/dni-wolne',
      icon: CalendarOff,
      title: t('admin.tools.daysOff'),
      summary: daysOff.data && (nextDayOff
        ? t('admin.tools.daysOffNext', { range: rangeLabel(nextDayOff) })
        : t('admin.tools.daysOffNone')),
    },
    {
      to: '/admin/uzytkownicy',
      icon: Users,
      title: t('admin.tools.users'),
      summary: users.data && [
        t('admin.tools.usersCount', { count: users.data.totalElements }),
        pendingInvitations > 0 && t('admin.tools.invitationsCount', { count: pendingInvitations }),
      ].filter(Boolean).join(' · '),
    },
  ]

  return (
    <section aria-labelledby="admin-tools-title">
      <h2 id="admin-tools-title" className="mb-4 text-display text-2xl text-white">{t('admin.tools.title')}</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile, index) => (
          <li key={tile.to}>
            {/* Look lives in index.css (.tool-tile): graphite gradient, drifting edge highlight,
                pointer glow and a sheen. --i staggers the touch-screen sheen tile by tile. */}
            <Link
              to={tile.to}
              style={{ '--i': index } as CSSProperties}
              onPointerMove={followPointer}
              className="tool-tile group flex h-full items-center gap-3 rounded-2xl p-4 sm:flex-col sm:items-start sm:gap-5 sm:p-5"
            >
              <span aria-hidden="true" className="tool-tile-reach" />
              <span aria-hidden="true" className="tool-tile-clip"><span className="tool-tile-sheen" /></span>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-white/[0.16] to-white/[0.02] shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] ring-1 ring-white/10">
                <tile.icon aria-hidden="true" className="h-5 w-5 text-surface-300 transition-colors group-hover:text-white" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-display text-xl text-white">{tile.title}</span>
                {/* Reserved height, so the grid does not jump when the counts arrive. */}
                <span className="mt-1 block min-h-5 truncate text-sm text-surface-400">{tile.summary || ''}</span>
              </span>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-surface-500 sm:hidden" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

interface Tile {
  to: string
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  title: string
  summary: string | false | undefined
}
