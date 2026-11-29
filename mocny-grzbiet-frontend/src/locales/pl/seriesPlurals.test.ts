import { describe, it, expect } from 'vitest'
import i18n from '../../i18n'

/**
 * Polish has three plural forms and the series preview names a count every time, so the forms are
 * checked against the real locale rather than a mocked `t`: "4 treningi", "5 treningów",
 * "22 treningi", "12 treningów" — the teens are where a wrong rule shows.
 */
describe('series preview plurals', () => {
  const save = (count: number) => i18n.t('calendar:form.saveSeries', { count })
  const saveTask = (count: number) => i18n.t('calendar:form.saveSeriesTask', { count })

  it('declines trainings', () => {
    expect(save(2)).toBe('Zapisz 2 treningi')
    expect(save(5)).toBe('Zapisz 5 treningów')
    expect(save(12)).toBe('Zapisz 12 treningów')
    expect(save(22)).toBe('Zapisz 22 treningi')
  })

  it('declines tasks', () => {
    expect(saveTask(4)).toBe('Zapisz 4 zadania')
    expect(saveTask(5)).toBe('Zapisz 5 zadań')
  })

  it('fills the preview sentence', () => {
    expect(i18n.t('calendar:form.seriesPreview', { count: 4, first: '1 grudnia', last: '22 grudnia 2026' }))
      .toBe('Powstaną 4 treningi: od 1 grudnia do 22 grudnia 2026, co tydzień.')
    expect(i18n.t('calendar:form.seriesPreview', { count: 27, first: '1 grudnia', last: '1 czerwca 2027' }))
      .toBe('Powstanie 27 treningów: od 1 grudnia do 1 czerwca 2027, co tydzień.')
  })
})
