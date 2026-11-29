import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { inputClass } from '../../utils/fieldClass'
import type { PartnerCandidate } from './adapter'

/** Below this many people the whole list fits in the box at a glance, and a search field is noise. */
export const PARTNER_SEARCH_FROM = 8

/**
 * Lower case without Polish diacritics, so "zolkiewska" finds "Żółkiewska" and "lukasz" finds
 * "Łukasz". `ł` needs its own line: it is a letter of its own in Unicode, not `l` plus a mark, so
 * NFD leaves it untouched.
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
}

/**
 * Every word typed has to start some word of the name, in any order: "kow" finds Ola Kowalska by
 * her surname, "ola k" narrows to her among several Olas, and "an" does not drag in every Joanna.
 */
export function matchesPartner(name: string, query: string): boolean {
  const words = normalizeForSearch(name).split(/\s+/).filter(Boolean)
  const typed = normalizeForSearch(query).split(/\s+/).filter(Boolean)
  return typed.every(part => words.some(word => word.startsWith(part)))
}

/**
 * The people a group training is shared with. Picked ones stay on top whatever is typed, so
 * narrowing the search never hides a choice already made.
 */
export function PartnerPicker({
  options, selected, onChange,
}: {
  options: PartnerCandidate[]
  selected: string[]
  onChange: (ids: string[]) => void
}) {
  const { t } = useTranslation('calendar')
  const [query, setQuery] = useState('')
  const countId = useId()
  const searching = options.length >= PARTNER_SEARCH_FROM
  const typed = searching && query.trim() !== ''

  const sorted = [...options].sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  const matches = typed ? sorted.filter(o => matchesPartner(o.name, query)) : sorted
  const shown = [
    ...sorted.filter(o => selected.includes(o.id)),
    ...matches.filter(o => !selected.includes(o.id)),
  ]

  const toggle = (id: string, on: boolean) =>
    onChange(on ? [...selected, id] : selected.filter(s => s !== id))

  return (
    <div className="space-y-2">
      {searching && (
        <div>
          <label htmlFor={`${countId}-search`} className="sr-only">{t('group.search')}</label>
          <input
            id={`${countId}-search`}
            type="search"
            className={`text-sm ${inputClass}`}
            placeholder={t('group.searchPlaceholder')}
            value={query}
            onChange={e => setQuery(e.target.value)}
            // Inside the training form, where Enter would save it. Pressed here it means "search",
            // and the list already follows every letter, so there is nothing for it to do.
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}
            aria-describedby={countId}
            autoComplete="off"
          />
          {/* Mounted even while empty: a screen reader only announces changes inside a live region
              that was already there, and the count changes with every letter. */}
          <p id={countId} aria-live="polite" className="mt-1 text-xs text-surface-400 empty:hidden">
            {typed && (matches.length > 0
              ? t('group.matches', { count: matches.length })
              : t('group.noMatches'))}
          </p>
        </div>
      )}
      <div className="max-h-40 space-y-1 overflow-y-auto">
        {shown.map(option => (
          <label key={option.id} className="flex items-center gap-2 text-sm text-surface-200">
            <input
              type="checkbox"
              checked={selected.includes(option.id)}
              onChange={e => toggle(option.id, e.target.checked)}
              className="h-4 w-4 accent-primary-500"
            />
            {option.name}
          </label>
        ))}
      </div>
    </div>
  )
}
