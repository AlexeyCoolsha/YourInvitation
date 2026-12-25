CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN'))
) STRICT;

CREATE TABLE invitations (
  id TEXT PRIMARY KEY NOT NULL CHECK (length(trim(id)) > 0),
  owner_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  template_id TEXT NOT NULL,
  template_version TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (template_id, template_version) REFERENCES template_versions(template_id, version)
) STRICT;

CREATE INDEX invitations_by_owner ON invitations (owner_id, created_at DESC, id);
CREATE INDEX invitations_by_version ON invitations (template_id, template_version);

CREATE TRIGGER invitations_pin_version BEFORE UPDATE OF template_id, template_version ON invitations
WHEN NEW.template_id <> OLD.template_id OR NEW.template_version <> OLD.template_version
BEGIN
  SELECT RAISE(ABORT, 'Invitation template version is pinned');
END;

CREATE TRIGGER invitations_no_replace BEFORE INSERT ON invitations
WHEN EXISTS (SELECT 1 FROM invitations WHERE id = NEW.id)
BEGIN
  SELECT RAISE(ABORT, 'Invitation already exists');
END;

CREATE TABLE invitation_drafts (
  invitation_id TEXT PRIMARY KEY NOT NULL REFERENCES invitations(id),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision BETWEEN 1 AND 9007199254740991),
  data_json TEXT NOT NULL CHECK (json_valid(data_json)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE invitation_publications (
  invitation_id TEXT NOT NULL REFERENCES invitations(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  protocol_version INTEGER NOT NULL CHECK (protocol_version > 0),
  data_json TEXT NOT NULL CHECK (json_valid(data_json)),
  published_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (invitation_id, revision)
) STRICT;

CREATE TRIGGER publications_no_replace BEFORE INSERT ON invitation_publications
WHEN EXISTS (
  SELECT 1 FROM invitation_publications WHERE invitation_id = NEW.invitation_id AND revision = NEW.revision
)
BEGIN
  SELECT RAISE(ABORT, 'Publication already exists');
END;

CREATE TRIGGER publications_no_update BEFORE UPDATE ON invitation_publications
BEGIN
  SELECT RAISE(ABORT, 'Publications are immutable');
END;

CREATE TRIGGER publications_no_delete BEFORE DELETE ON invitation_publications
BEGIN
  SELECT RAISE(ABORT, 'Publications are immutable');
END;

CREATE TABLE active_publications (
  invitation_id TEXT PRIMARY KEY NOT NULL,
  revision INTEGER NOT NULL,
  FOREIGN KEY (invitation_id, revision) REFERENCES invitation_publications(invitation_id, revision)
) STRICT;
