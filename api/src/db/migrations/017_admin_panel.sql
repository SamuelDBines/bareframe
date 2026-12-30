-- Owner admin panel: when an account was last here, and suspending one.

ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

-- Start from the latest sign-in or design change, the best that is known so far.
UPDATE users u SET last_seen_at = GREATEST(
  u.created_at,
  (SELECT MAX(s.created_at) FROM sessions s WHERE s.user_id = u.id),
  (SELECT MAX(p.updated_at) FROM projects p WHERE p.owner_user_id = u.id)
) WHERE u.last_seen_at IS NULL;

-- Usernames are kept so the record still reads after an account is gone.
CREATE TABLE IF NOT EXISTS admin_actions (
  id BIGSERIAL PRIMARY KEY,
  action TEXT NOT NULL CHECK (action IN ('suspend', 'restore')),
  admin_user_id BIGINT REFERENCES users (id) ON DELETE SET NULL,
  admin_login TEXT NOT NULL,
  target_user_id BIGINT REFERENCES users (id) ON DELETE SET NULL,
  target_login TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
