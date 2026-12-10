-- BUKTY (Bantuan UKT Yatim) 2026 - Cloudflare D1 SQLite Database Schema

CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_id TEXT UNIQUE NOT NULL,
  submitted_at TEXT NOT NULL,

  -- A. Data Pribadi
  nama TEXT NOT NULL,
  nik TEXT NOT NULL,
  ttl TEXT NOT NULL,
  gender TEXT NOT NULL,
  agama TEXT NOT NULL,
  provinsi TEXT NOT NULL,
  alamat_domisili TEXT NOT NULL,
  alamat_ktp TEXT,
  no_hp TEXT NOT NULL,
  email TEXT NOT NULL,
  instagram TEXT NOT NULL,
  follow_sosmed TEXT NOT NULL,

  -- B. Data Akademik
  status_mahasiswa TEXT NOT NULL DEFAULT 'Mahasiswa Aktif',
  jenis_pt TEXT NOT NULL DEFAULT 'PTN',
  perguruan_tinggi TEXT NOT NULL,
  fakultas_prodi TEXT NOT NULL,
  jenjang TEXT NOT NULL,
  semester TEXT NOT NULL,
  nim TEXT,
  ipk TEXT NOT NULL,
  tahun_kelulusan TEXT NOT NULL,
  nominal_ukt TEXT NOT NULL,
  status_ukt TEXT NOT NULL,
  kendala_ukt TEXT,
  upaya_ukt TEXT,
  pernah_beasiswa_ukt TEXT,
  detail_beasiswa_ukt_lama TEXT,
  sedang_beasiswa_lain TEXT,
  detail_beasiswa_lain TEXT,
  prestasi_text TEXT,
  nomor_rekening TEXT,
  bank_rekening TEXT,
  atas_nama_rekening TEXT,

  -- C. Data Ekonomi Keluarga & Status Yatim
  status_yatim TEXT NOT NULL DEFAULT 'Yatim',
  nama_ortu TEXT NOT NULL,
  pekerjaan_ortu TEXT NOT NULL,
  penghasilan_ortu TEXT NOT NULL,
  jumlah_tanggungan TEXT NOT NULL,
  kondisi_pekerjaan TEXT NOT NULL,
  status_rumah TEXT NOT NULL,
  kondisi_khusus TEXT NOT NULL,

  -- D. Aktivitas Sosial & Komitmen
  pengalaman_sosial TEXT,
  bersedia_program_sosial TEXT NOT NULL DEFAULT 'Ya',
  bersedia_publikasi TEXT NOT NULL,

  -- E. Dokumen & Status Seleksi
  uploaded_files_json TEXT,
  status_seleksi TEXT DEFAULT 'Pending',
  catatan_admin TEXT,
  interview_json TEXT,
  interview_date TEXT,
  interview_batch TEXT,
  panelist_1 TEXT,
  panelist_2 TEXT
);

CREATE TABLE IF NOT EXISTS panelists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY,
  publish_time TEXT,
  file1_name TEXT,
  file1_url TEXT,
  file2_name TEXT,
  file2_url TEXT,
  file3_name TEXT,
  file3_url TEXT,
  wa_group_admin_url TEXT,
  pantukhir_publish_time TEXT,
  pantukhir_file_name TEXT,
  pantukhir_file_url TEXT,
  wa_group_pantukhir_url TEXT,
  timeline_json TEXT,
  registration_deadline TEXT,
  show_announcement_menus INTEGER DEFAULT 0,
  updated_at TEXT
);

-- Forward-compatible normalized 3NF table for announcement documents
CREATE TABLE IF NOT EXISTS announcement_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  announcement_id INTEGER NOT NULL DEFAULT 1,
  slot_key TEXT UNIQUE NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE
);

-- Note: reg_id already has a UNIQUE index via `reg_id TEXT UNIQUE NOT NULL`
CREATE INDEX IF NOT EXISTS idx_registrations_nik ON registrations(nik);
CREATE INDEX IF NOT EXISTS idx_registrations_nim ON registrations(nim);
CREATE INDEX IF NOT EXISTS idx_registrations_email ON registrations(email);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status_seleksi);
CREATE INDEX IF NOT EXISTS idx_registrations_status_id ON registrations(status_seleksi, id DESC);
CREATE INDEX IF NOT EXISTS idx_registrations_kampus ON registrations(perguruan_tinggi);
CREATE INDEX IF NOT EXISTS idx_registrations_provinsi ON registrations(provinsi);
CREATE INDEX IF NOT EXISTS idx_registrations_yatim ON registrations(status_yatim);
CREATE INDEX IF NOT EXISTS idx_registrations_panelist_1 ON registrations(panelist_1);
CREATE INDEX IF NOT EXISTS idx_registrations_panelist_2 ON registrations(panelist_2);
CREATE INDEX IF NOT EXISTS idx_registrations_interview_date ON registrations(interview_date);
CREATE INDEX IF NOT EXISTS idx_announcement_files_ann_id ON announcement_files(announcement_id);
