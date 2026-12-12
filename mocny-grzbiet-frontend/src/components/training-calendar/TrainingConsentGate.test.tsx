import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import calendar from '../../locales/pl/calendar.json'
import { CONTACT_EMAIL } from '../../config/site'
import { TrainingConsentGate } from './TrainingConsentGate'

const grantTrainingConsent = vi.fn()
vi.mock('../../api/client', () => ({
  authApi: { grantTrainingConsent: (...args: unknown[]) => grantTrainingConsent(...args) },
}))

/**
 * A real i18next with the real translations, not a mocked t(): the point is the interpolation. A
 * missed `email` argument renders the literal "{{email}}" and a mocked t() would never notice.
 */
async function renderGate(onAccepted: () => Promise<void> = async () => {}) {
  const i18n = createInstance()
  await i18n.use(initReactI18next).init({
    lng: 'pl',
    resources: { pl: { calendar } },
    interpolation: { escapeValue: false },
  })
  render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <TrainingConsentGate onAccepted={onAccepted} />
      </MemoryRouter>
    </I18nextProvider>,
  )
}

describe('TrainingConsentGate', () => {
  it('shouldNotPromiseThatOnlyTheCoachSeesThePlanWhenPartnersDoToo', async () => {
    // Found in manual testing: the screen said nobody but the client and the coach can see the plan,
    // while a group training shows the session and the client's first name to the other participants.
    await renderGate()

    const note = screen.getByText(/trener prowadzący/)
    expect(note.textContent).toMatch(/trening(u)? wspóln/)
    expect(note.textContent).toMatch(/imię/)
  })

  it('shouldTellWhereToWriteToWithdrawTheConsent', async () => {
    await renderGate()

    const note = screen.getByText(/Zgodę możesz wycofać/)
    expect(note).toHaveTextContent(CONTACT_EMAIL)
    expect(note.textContent).not.toContain('{{')
  })

  describe('health statement and recording consent', () => {
    beforeEach(() => {
      grantTrainingConsent.mockReset().mockResolvedValue({})
    })

    const boxes = () => ({
      consent: screen.getByRole('checkbox', { name: /wyrażam zgodę na przetwarzanie/ }),
      statement: screen.getByRole('checkbox', { name: /nie występują u mnie przeciwwskazania/ }),
      recording: screen.getByRole('checkbox', { name: /zdjęcia i\snagrania wideo z\smoim udziałem/ }),
      accept: screen.getByRole('button', { name: /Akceptuję i\sprzechodzę do planu/ }),
    })

    it('shouldWaitForBothTheConsentAndTheHealthStatement', async () => {
      const user = userEvent.setup()
      await renderGate()
      const { consent, statement, accept } = boxes()

      expect(accept).toBeDisabled()
      await user.click(consent)
      expect(accept).toBeDisabled()
      await user.click(statement)
      expect(accept).toBeEnabled()
    })

    it('shouldOpenThePlanWithoutTheRecordingConsentWhichStartsUnticked', async () => {
      // Consent to being recorded must stay voluntary: the button never waits for it.
      const user = userEvent.setup()
      const onAccepted = vi.fn().mockResolvedValue(undefined)
      await renderGate(onAccepted)
      const { consent, statement, recording, accept } = boxes()

      expect(recording).not.toBeChecked()
      await user.click(consent)
      await user.click(statement)
      await user.click(accept)

      expect(grantTrainingConsent).toHaveBeenCalledWith(true, false)
      expect(onAccepted).toHaveBeenCalled()
    })

    it('shouldSendTheRecordingConsentWhenTheClientTicksIt', async () => {
      const user = userEvent.setup()
      await renderGate()
      const { consent, statement, recording, accept } = boxes()

      await user.click(consent)
      await user.click(statement)
      await user.click(recording)
      await user.click(accept)

      expect(grantTrainingConsent).toHaveBeenCalledWith(true, true)
    })
  })
})
