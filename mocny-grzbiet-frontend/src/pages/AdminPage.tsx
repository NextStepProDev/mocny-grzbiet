import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams, Navigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '../components/ui/PageHeader'
import { AdminUsers } from './admin/AdminUsers'
import { AdminAthletes } from './admin/AdminAthletes'
import { AdminExerciseVideos } from './admin/AdminExerciseVideos'
import { AdminTrainingTemplates } from './admin/AdminTrainingTemplates'
import { AdminDaysOff } from './admin/AdminDaysOff'
import { AdminToolTiles } from './admin/AdminToolTiles'
import type { AthleteSummary } from '../types'
import { Seo } from '../components/seo/Seo'

/** The panel's home: the client list, with the occasional tools as tiles beneath it. */
const HOME = 'podopieczni'

/** Tools used now and then, each on its own page so they do not crowd the daily client list. */
const modules = {
  filmy: AdminExerciseVideos,
  szablony: AdminTrainingTemplates,
  'dni-wolne': AdminDaysOff,
  uzytkownicy: AdminUsers,
} as const

type ModuleKey = keyof typeof modules

function isModule(section: string): section is ModuleKey {
  return Object.hasOwn(modules, section)
}

export function AdminPage() {
  const { tab } = useParams<{ tab: string }>()
  const location = useLocation()

  if (!tab || (tab !== HOME && !isModule(tab))) {
    return <Navigate to={`/admin/${HOME}`} replace />
  }

  // Keyed by the navigation, so every visit starts on the client list: "← Panel" from a tool, or the
  // navbar's "Panel admina" clicked while a calendar is open, would otherwise reopen that calendar.
  return <AdminSection key={location.key} tab={tab} />
}

function AdminSection({ tab }: { tab: typeof HOME | ModuleKey }) {
  const { t } = useTranslation('common')
  // An open client's calendar replaces the home view, so the tool tiles do not hang underneath
  // looking like they belong to that one person.
  const [openAthlete, setOpenAthlete] = useState<AthleteSummary | null>(null)

  const Module = tab === HOME ? null : modules[tab]

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 sm:py-14">
      <Seo title={t('admin.kicker')} path={`/admin/${tab}`} />
      <PageHeader kicker={t('admin.kicker')} title={t('admin.title')} className="mb-8" />

      {Module ? (
        <>
          <Link
            to={`/admin/${HOME}`}
            className="mb-6 inline-flex items-center gap-2 text-sm text-surface-400 transition-colors hover:text-white"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {t('admin.back')}
          </Link>
          <Module />
        </>
      ) : (
        // One AdminAthletes in one place whether a calendar is open or not, so the list keeps what
        // the coach typed into its search while they look at a client and come back.
        <div className="space-y-12">
          <AdminAthletes openAthlete={openAthlete} onOpen={setOpenAthlete} />
          {!openAthlete && <AdminToolTiles />}
        </div>
      )}
    </div>
  )
}
