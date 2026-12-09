import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PrivacyPolicyPage } from './PrivacyPolicyPage'

vi.mock('../components/seo/Seo', () => ({ Seo: () => null }))

describe('PrivacyPolicyPage', () => {
  it('shouldNotDescribeGoogleSignInWhileItIsSwitchedOff', () => {
    // GOOGLE_LOGIN_ENABLED is false: the policy describes what the site does, and a sign-in method the
    // client did not ask for has no place in it — not even marked "w przygotowaniu".
    render(<MemoryRouter><PrivacyPolicyPage /></MemoryRouter>)

    expect(screen.queryByText(/logowanie przez konto Google/i)).toBeNull()
    expect(screen.queryByText(/w przygotowaniu/i)).toBeNull()
    // Google stays where it really is: the encrypted backups on Google Drive.
    expect(screen.getByText('Google LLC (kopie zapasowe)')).toBeInTheDocument()
  })

  it('shouldNameTheTechnicalMaintainerAmongRecipientsAndInTheHealthDataAccess', () => {
    // The developer who runs the server, the database and the backups has technical access to all of it,
    // health data included (a processor under art. 28 GDPR). Section 7 calls its list "the only" parties and
    // section 5 said "only you and your coach", so leaving the maintainer out made both statements untrue.
    render(<MemoryRouter><PrivacyPolicyPage /></MemoryRouter>)

    expect(screen.getByText('Obsługa techniczna serwisu (programista)')).toBeInTheDocument()
    expect(screen.getByText(/umowy powierzenia przetwarzania danych/i)).toBeInTheDocument()
    expect(screen.getByText(/techniczny dostęp do bazy danych ma też osoba obsługująca serwis/i)).toBeInTheDocument()
  })
})
