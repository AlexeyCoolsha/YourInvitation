CREATE TABLE template_categories (
  slug TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
) STRICT;

CREATE TABLE templates (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL REFERENCES template_categories(slug),
  price_minor INTEGER NOT NULL CHECK (price_minor >= 0),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
) STRICT;

CREATE INDEX templates_category ON templates (category_id, id);

CREATE TABLE template_versions (
  release_order INTEGER PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES templates(id),
  version TEXT NOT NULL,
  manifest_json TEXT NOT NULL CHECK (json_valid(manifest_json)),
  schema_json TEXT NOT NULL CHECK (json_valid(schema_json)),
  defaults_json TEXT NOT NULL CHECK (json_valid(defaults_json)),
  preview_path TEXT NOT NULL,
  published_path TEXT NOT NULL,
  checksum TEXT NOT NULL CHECK (length(checksum) = 64 AND checksum NOT GLOB '*[^0-9a-f]*'),
  UNIQUE (template_id, version)
) STRICT;

CREATE INDEX template_versions_latest ON template_versions (template_id, release_order DESC);

CREATE TRIGGER template_versions_no_replace BEFORE INSERT ON template_versions
WHEN EXISTS (
  SELECT 1 FROM template_versions
  WHERE release_order = NEW.release_order
    OR (template_id = NEW.template_id AND version = NEW.version)
)
BEGIN
  SELECT RAISE(ABORT, 'Template versions are immutable');
END;

CREATE TRIGGER template_versions_no_update BEFORE UPDATE ON template_versions
BEGIN
  SELECT RAISE(ABORT, 'Template versions are immutable');
END;

CREATE TRIGGER template_versions_no_delete BEFORE DELETE ON template_versions
BEGIN
  SELECT RAISE(ABORT, 'Template versions are immutable');
END;
