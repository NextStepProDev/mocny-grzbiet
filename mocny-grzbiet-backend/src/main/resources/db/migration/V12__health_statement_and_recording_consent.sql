-- The client's health statement from the coach's terms (§8 point 5: no absolute contraindications
-- to training). Not a GDPR consent: a declaration the client makes once, together with the art. 9
-- consent, before the plan opens. NULL = not made; the timestamp is the proof. Cleared with the
-- athlete flag, so a new coaching arrangement asks again.
ALTER TABLE users ADD COLUMN health_statement_at TIMESTAMPTZ;

-- Optional consent to the coach recording the client (photos, videos of the exercise technique)
-- and keeping the recordings on the client's profile (§8 point 10). Separate from the art. 9
-- consent because it must stay voluntary: the plan opens without it, and it can be withdrawn at
-- any time in the account settings. NULL = no consent. Cleared with the athlete flag.
ALTER TABLE users ADD COLUMN recording_consent_at TIMESTAMPTZ;
