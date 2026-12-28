CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY,
  occurred_at INTEGER NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN (
    'account.bootstrap', 'account.create', 'session.login', 'session.logout',
    'session.revoke', 'invitation.create', 'draft.save'
  )),
  object_id TEXT,
  result TEXT NOT NULL CHECK (result IN ('success', 'denied', 'conflict', 'failed'))
) STRICT;

CREATE INDEX audit_by_object ON audit_events(object_id, id DESC);
