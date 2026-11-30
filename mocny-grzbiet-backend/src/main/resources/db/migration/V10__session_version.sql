-- "Log out everywhere" used to delete only the refresh tokens, so every open tab kept working until its
-- access token ran out (up to 15 minutes). Each access token now carries the version it was issued
-- under; ending all sessions bumps it, and the JWT filter rejects any token with an older number.
ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
