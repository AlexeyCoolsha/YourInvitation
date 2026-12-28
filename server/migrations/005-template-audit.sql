ALTER TABLE audit_events RENAME TO audit_events_old;
CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY,
  occurred_at INTEGER NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN (
    'account.bootstrap', 'account.create', 'session.login', 'session.logout',
    'session.revoke', 'invitation.create', 'draft.save', 'template.register'
  )),
  object_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('success', 'denied', 'conflict', 'failed', 'unchanged'))
) STRICT;
INSERT INTO audit_events SELECT * FROM audit_events_old;
DROP TABLE audit_events_old;
CREATE INDEX audit_by_object ON audit_events(object_id, id DESC);
