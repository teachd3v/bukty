-- Migration 0002: Idempotent Indexes, 3NF Announcement Files Table & Cleanup
-- Safe to run against both fresh 0001 databases and existing production D1 databases.

-- Drop redundant non-unique index on reg_id (already backed by UNIQUE constraint)
DROP INDEX IF EXISTS idx_registrations_reg_id;

-- Indexes for duplicate checks (nik, nim, email) and common filter/sort paths
CREATE INDEX IF NOT EXISTS idx_registrations_nik ON registrations(nik);
CREATE INDEX IF NOT EXISTS idx_registrations_nim ON registrations(nim);
CREATE INDEX IF NOT EXISTS idx_registrations_email ON registrations(email);
CREATE INDEX IF NOT EXISTS idx_registrations_status_id ON registrations(status_seleksi, id DESC);

-- Forward-compatible normalized 3NF table for announcement attachments
CREATE TABLE IF NOT EXISTS announcement_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id INTEGER NOT NULL DEFAULT 1,
  slot_key TEXT UNIQUE NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_announcement_files_ann_id ON announcement_files(announcement_id);
