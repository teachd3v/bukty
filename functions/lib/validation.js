// Server-Side Input Validation & File Magic-Byte Verification
import {
  AGAMA_LIST,
  STATUS_YATIM_LIST,
  parseRupiah,
  sanitizeExternalUrl,
} from '../../shared/buktyScoring.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_UPLOAD_EXT_MIME = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const ALLOWED_REGISTRATION_STATUSES = [
  'Pending',
  'Lolos Administrasi',
  'Diterima',
  'Cadangan',
  'Tidak Lolos',
];

function getFileExtension(fileName) {
  const lower = String(fileName || '').trim().toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  return dotIdx !== -1 ? lower.slice(dotIdx) : '';
}

function matchesBytes(bytes, offset, expected) {
  if (bytes.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected[i]) return false;
  }
  return true;
}

export function verifyFileMagicBytes(ext, bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 4) return false;
  switch (ext) {
    case '.pdf':
      // %PDF-
      return matchesBytes(bytes, 0, [0x25, 0x50, 0x44, 0x46, 0x2d]);
    case '.jpg':
    case '.jpeg':
      return matchesBytes(bytes, 0, [0xff, 0xd8, 0xff]);
    case '.png':
      return matchesBytes(bytes, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case '.webp':
      return (
        matchesBytes(bytes, 0, [0x52, 0x49, 0x46, 0x46]) &&
        matchesBytes(bytes, 8, [0x57, 0x45, 0x42, 0x50])
      );
    case '.heic':
      // ISO Base Media File Format: 'ftyp' at byte 4
      return matchesBytes(bytes, 4, [0x66, 0x74, 0x79, 0x70]);
    case '.docx':
      // ZIP header PK\x03\x04
      return matchesBytes(bytes, 0, [0x50, 0x4b, 0x03, 0x04]);
    case '.doc':
      // OLE2 Compound File
      return matchesBytes(bytes, 0, [0xd0, 0xcf, 0x11, 0xe0]);
    default:
      return false;
  }
}

export function validateUploadFile(fileName, arrayBuffer) {
  if (!arrayBuffer || !(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength === 0) {
    return { valid: false, status: 400, message: 'Berkas kosong atau tidak terbaca.' };
  }

  if (arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      status: 413,
      message: 'Ukuran berkas melebihi batas maksimal 5 MB per file.',
    };
  }

  const ext = getFileExtension(fileName);
  const mimeType = ALLOWED_UPLOAD_EXT_MIME[ext];
  if (!mimeType) {
    return {
      valid: false,
      status: 400,
      message: 'Format berkas tidak diizinkan. Gunakan PDF, JPG, PNG, WEBP, HEIC, DOC, atau DOCX.',
    };
  }

  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 16));
  if (!verifyFileMagicBytes(ext, headerBytes)) {
    return {
      valid: false,
      status: 400,
      message: 'Isi berkas tidak sesuai dengan format ekstensi file yang dipilih.',
    };
  }

  return { valid: true, status: 200, ext, mimeType };
}

export function generateRegId() {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const num = 100000 + (bytes[0] % 900000);
  return `BUKTY-2026-${num}`;
}

export function isValidUploadedFilesMap(uploadedFiles) {
  if (uploadedFiles === undefined || uploadedFiles === null) return true;
  if (typeof uploadedFiles !== 'object' || Array.isArray(uploadedFiles)) return false;

  for (const val of Object.values(uploadedFiles)) {
    if (!val || typeof val !== 'object') return false;
    if (val.fileUrl && val.fileUrl !== '#') {
      const safeUrl = sanitizeExternalUrl(val.fileUrl, { allowRelativeFiles: true });
      if (!safeUrl || !safeUrl.startsWith('/api/files/')) {
        return false;
      }
    }
  }
  return true;
}

export function validateRegistrationInput(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: ['Payload pendaftaran tidak valid.'] };
  }

  const str = (v) => String(v ?? '').trim();

  const nama = str(data.nama);
  if (nama.length < 2 || nama.length > 150) {
    errors.push('Nama lengkap wajib diisi (2–150 karakter).');
  }

  const nik = str(data.nik);
  if (!/^\d{16}$/.test(nik)) {
    errors.push('NIK (No. KTP) wajib 16 digit angka.');
  }

  const ttl = str(data.ttl);
  if (!ttl || ttl.length > 150) {
    errors.push('Tempat, Tanggal Lahir wajib diisi.');
  }

  if (!['Laki-laki', 'Perempuan'].includes(str(data.gender))) {
    errors.push('Jenis Kelamin wajib Laki-laki atau Perempuan.');
  }

  if (!AGAMA_LIST.includes(str(data.agama))) {
    errors.push('Pilihan Agama tidak valid.');
  }

  const provinsi = str(data.provinsi);
  if (!provinsi || provinsi.length > 100) {
    errors.push('Provinsi wajib diisi.');
  }

  const alamatDomisili = str(data.alamatDomisili);
  if (!alamatDomisili || alamatDomisili.length > 500) {
    errors.push('Alamat Domisili wajib diisi (maks. 500 karakter).');
  }

  const hpDigits = str(data.noHp).replace(/\D/g, '');
  if (hpDigits.length < 9 || hpDigits.length > 16) {
    errors.push('Nomor HP / WhatsApp tidak valid (9–16 digit).');
  }

  const email = str(data.email);
  if (!email || email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('Alamat Email aktif tidak valid.');
  }

  const instagram = str(data.instagram);
  let validIg = false;
  if (instagram.startsWith('http://') || instagram.startsWith('https://')) {
    try {
      new URL(instagram);
      validIg = true;
    } catch {
      validIg = false;
    }
  }
  if (!validIg) {
    errors.push('Akun Instagram wajib berupa tautan URL http(s):// yang valid.');
  }

  if (!['Ya', 'Tidak'].includes(str(data.followSosmed))) {
    errors.push('Konfirmasi follow media sosial wajib dipilih.');
  }

  const statusMahasiswa = str(data.statusMahasiswa || 'Mahasiswa Aktif');
  if (!['Mahasiswa Aktif', 'Mahasiswa Baru'].includes(statusMahasiswa)) {
    errors.push('Status Mahasiswa tidak valid.');
  }
  const isMaba = statusMahasiswa === 'Mahasiswa Baru';

  const jenisPt = str(data.jenisPt || 'PTN').toUpperCase();
  if (!['PTN', 'PTS'].includes(jenisPt)) {
    errors.push('Jenis Perguruan Tinggi tidak valid.');
  }

  const perguruanTinggi = str(data.perguruanTinggi);
  if (!perguruanTinggi || perguruanTinggi.length > 200) {
    errors.push('Nama Perguruan Tinggi wajib diisi (maks. 200 karakter).');
  }

  const fakultasProdi = str(data.fakultasProdi);
  if (!fakultasProdi || fakultasProdi.length > 200) {
    errors.push('Fakultas / Program Studi wajib diisi.');
  }

  if (!['S1', 'D4'].includes(str(data.jenjang))) {
    errors.push('Jenjang Pendidikan wajib S1 atau D4.');
  }

  const semesterNum = parseInt(str(data.semester), 10);
  if (!Number.isFinite(semesterNum) || semesterNum < 1 || semesterNum > 14) {
    errors.push('Semester saat ini wajib berupa angka 1–14.');
  }

  const nim = str(data.nim);
  if (!isMaba && (!nim || nim.length > 50)) {
    errors.push('Nomor Induk Mahasiswa (NIM) wajib diisi.');
  }

  const ipkVal = parseFloat(str(data.ipk).replace(',', '.'));
  if (!Number.isFinite(ipkVal) || ipkVal < 0 || (isMaba ? ipkVal > 100 : ipkVal > 4.0)) {
    errors.push(
      isMaba
        ? 'Rata-rata Nilai Rapor wajib antara 0 sampai 100.'
        : 'IPK Terakhir wajib antara 0.00 sampai 4.00.'
    );
  }

  const tahunKelulusan = parseInt(str(data.tahunKelulusan), 10);
  if (!Number.isFinite(tahunKelulusan) || tahunKelulusan < 2025 || tahunKelulusan > 2035) {
    errors.push('Perkiraan Tahun Kelulusan wajib antara 2025–2035.');
  }

  if (parseRupiah(data.nominalUkt) <= 0) {
    errors.push('Nominal UKT per semester wajib lebih dari Rp0.');
  }

  const statusUkt = str(data.statusUkt);
  if (!['Sudah Dibayarkan', 'Belum Dibayarkan'].includes(statusUkt)) {
    errors.push('Status Pembayaran UKT wajib dipilih.');
  } else if (statusUkt === 'Belum Dibayarkan') {
    if (!str(data.kendalaUkt)) errors.push('Kendala pembayaran UKT wajib diisi.');
    if (!str(data.upayaUkt)) errors.push('Upaya mengatasi kendala UKT wajib diisi.');
  }

  if (!STATUS_YATIM_LIST.includes(str(data.statusYatim))) {
    errors.push('Status Orang Tua (Yatim / Yatim Piatu / Lengkap) tidak valid.');
  }

  if (!str(data.namaOrtu) || str(data.namaOrtu).length > 150) {
    errors.push('Nama Orang Tua / Wali wajib diisi.');
  }

  if (!str(data.pekerjaanOrtu) || str(data.pekerjaanOrtu).length > 150) {
    errors.push('Pekerjaan Orang Tua / Wali wajib diisi.');
  }

  const rawPenghasilan = str(data.penghasilanOrtu);
  if (!rawPenghasilan || parseRupiah(rawPenghasilan) < 0) {
    errors.push('Penghasilan Orang Tua / Bulan wajib diisi (minimal 0).');
  }

  const tanggungan = parseInt(str(data.jumlahTanggungan), 10);
  if (!Number.isFinite(tanggungan) || tanggungan < 0 || tanggungan > 30) {
    errors.push('Jumlah Tanggungan Keluarga wajib antara 0–30.');
  }

  if (!str(data.kondisiPekerjaan)) {
    errors.push('Kondisi pekerjaan orang tua/wali wajib dipilih.');
  }

  if (!['Milik Sendiri', 'Sewa', 'Menumpang'].includes(str(data.statusRumah))) {
    errors.push('Status Rumah Tinggal tidak valid.');
  }

  if (!str(data.kondisiKhusus)) {
    errors.push('Kondisi khusus keluarga wajib dipilih.');
  }

  if (!['Ya', 'Tidak'].includes(str(data.bersediaProgramSosial))) {
    errors.push('Kesediaan mengikuti program sosial wajib Ya atau Tidak.');
  }

  if (!['Ya', 'Tidak'].includes(str(data.bersediaPublikasi))) {
    errors.push('Kesediaan publikasi wajib Ya atau Tidak.');
  }

  if (!isValidUploadedFilesMap(data.uploadedFiles)) {
    errors.push('Metadata tautan berkas unggahan tidak valid.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
