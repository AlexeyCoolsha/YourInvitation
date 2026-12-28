CREATE TABLE account_profiles (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES credentials(user_id),
  nickname TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  consent_at INTEGER NOT NULL
) STRICT;

-- Before this migration only the operator could create a single administrator.
CREATE TABLE primary_admin (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  user_id TEXT NOT NULL UNIQUE REFERENCES credentials(user_id)
) STRICT;
INSERT INTO primary_admin
SELECT 1, u.id FROM users u JOIN credentials c ON c.user_id = u.id
WHERE u.role = 'ADMIN' AND EXISTS (
  SELECT 1 FROM audit_events WHERE action = 'account.bootstrap' AND object_id = u.id AND result = 'success'
);
CREATE TRIGGER primary_admin_stays_admin BEFORE UPDATE OF role ON users
WHEN OLD.id IN (SELECT user_id FROM primary_admin) AND NEW.role <> 'ADMIN'
BEGIN SELECT RAISE(ABORT, 'Primary administrator is permanent'); END;
CREATE TRIGGER primary_admin_no_change BEFORE UPDATE ON primary_admin
BEGIN SELECT RAISE(ABORT, 'Primary administrator is permanent'); END;
CREATE TRIGGER primary_admin_no_delete BEFORE DELETE ON primary_admin
BEGIN SELECT RAISE(ABORT, 'Primary administrator is permanent'); END;

ALTER TABLE audit_events RENAME TO previous_events;
CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY,
  occurred_at INTEGER NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN (
    'account.bootstrap', 'account.create', 'session.login', 'session.logout',
    'session.revoke', 'invitation.create', 'draft.save', 'template.register',
    'account.register', 'account.promote', 'account.demote'
  )),
  object_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('success', 'denied', 'conflict', 'failed', 'unchanged'))
) STRICT;
INSERT INTO audit_events SELECT * FROM previous_events;
DROP TABLE previous_events;
CREATE INDEX audit_by_object ON audit_events(object_id, id DESC);
