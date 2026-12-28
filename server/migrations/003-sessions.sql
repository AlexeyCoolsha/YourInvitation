CREATE TABLE credentials (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  login TEXT NOT NULL UNIQUE,
  salt BLOB NOT NULL CHECK (length(salt) = 16),
  password_hash BLOB NOT NULL CHECK (length(password_hash) = 64)
) STRICT;

CREATE TABLE sessions (
  token_hash BLOB PRIMARY KEY NOT NULL CHECK (length(token_hash) = 32),
  user_id TEXT NOT NULL REFERENCES credentials(user_id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_by_user ON sessions(user_id);
CREATE INDEX sessions_by_expiry ON sessions(expires_at);

CREATE TABLE login_attempts (
  bucket BLOB PRIMARY KEY NOT NULL,
  attempts INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE INDEX attempts_by_expiry ON login_attempts(expires_at);
