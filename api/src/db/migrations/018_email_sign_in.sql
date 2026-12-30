-- Signing in with a code sent by email. These accounts have no GitHub account behind them.

ALTER TABLE users ALTER COLUMN github_id DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;

-- Emails held so far came from GitHub, which only gives out ones it has checked.
UPDATE users SET email_verified = true WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS users_email_idx ON users (LOWER(email)) WHERE email_verified;

CREATE TABLE IF NOT EXISTS login_codes (
  id BIGSERIAL PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS login_codes_email_idx ON login_codes (email, id DESC);
CREATE INDEX IF NOT EXISTS login_codes_created_idx ON login_codes (created_at);
