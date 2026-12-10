import { describe, it, expect } from 'vitest';
import {
  MAX_UPLOAD_BYTES,
  isValidUploadedFilesMap,
  validateRegistrationInput,
  validateUploadFile,
} from '../functions/lib/validation.js';

function makeValidPayload(overrides = {}) {
  return {
    nama: 'Siti Aisyah',
    nik: '3578012345670001',
    ttl: 'Surabaya, 12 Mei 2005',
    gender: 'Perempuan',
    agama: 'Islam',
    provinsi: 'Jawa Timur',
    alamatDomisili: 'Jl. Ketintang No. 10 Surabaya',
    alamatKtp: 'Jl. Ketintang No. 10 Surabaya',
    noHp: '081234567890',
    email: 'siti@student.ac.id',
    instagram: 'https://instagram.com/sitiaisyah',
    followSosmed: 'Ya',
    statusMahasiswa: 'Mahasiswa Aktif',
    jenisPt: 'PTN',
    perguruanTinggi: 'Universitas Airlangga',
    fakultasProdi: 'FEB / Ekonomi Islam',
    jenjang: 'S1',
    semester: '5',
    nim: '042111433001',
    ipk: '3.68',
    tahunKelulusan: '2027',
    nominalUkt: '2.500.000',
    statusUkt: 'Belum Dibayarkan',
    kendalaUkt: 'Keterbatasan ekonomi keluarga pasca wafatnya ayah',
    upayaUkt: 'Mengajukan penundaan UKT dan bekerja paruh waktu',
    statusYatim: 'Yatim',
    namaOrtu: 'Aminah',
    pekerjaanOrtu: 'Penjahit Rumahan',
    penghasilanOrtu: '900.000',
    jumlahTanggungan: '3',
    kondisiPekerjaan: 'Tidak Tetap',
    statusRumah: 'Sewa',
    kondisiKhusus: 'Tulang punggung keluarga',
    bersediaProgramSosial: 'Ya',
    bersediaPublikasi: 'Ya',
    uploadedFiles: {
      ktp: {
        name: 'ktp.pdf',
        fileName: 'doc_170000_abcd_ktp.pdf',
        fileUrl: '/api/files/doc_170000_abcd_ktp.pdf',
      },
    },
    ...overrides,
  };
}

describe('functions/lib/validation', () => {
  it('accepts valid student registration payloads and rejects invalid fields', () => {
    expect(validateRegistrationInput(makeValidPayload())).toEqual({
      valid: true,
      errors: [],
    });

    const invalid = validateRegistrationInput(
      makeValidPayload({
        nik: '1234',
        email: 'not-an-email',
        instagram: 'javascript:alert(1)',
        ipk: '4.75',
        statusUkt: 'Belum Dibayarkan',
        kendalaUkt: '',
        uploadedFiles: {
          ktp: { fileUrl: 'https://evil.example.com/steal' },
        },
      })
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('validates uploaded file size limits, extensions, and magic bytes', () => {
    // Valid PDF header
    const pdfBuf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]).buffer;
    expect(validateUploadFile('berkas.pdf', pdfBuf)).toEqual({
      valid: true,
      status: 200,
      ext: '.pdf',
      mimeType: 'application/pdf',
    });

    // Valid JPEG header
    const jpgBuf = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).buffer;
    expect(validateUploadFile('foto.JPG', jpgBuf).valid).toBe(true);

    // Valid PNG header
    const pngBuf = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
    expect(validateUploadFile('scan.png', pngBuf).valid).toBe(true);

    // Valid WEBP header
    const webpBuf = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]).buffer;
    expect(validateUploadFile('rumah.webp', webpBuf).valid).toBe(true);

    // Reject spoofed HTML disguised as .pdf
    const htmlBytes = new TextEncoder().encode('<script>alert(1)</script>').buffer;
    const spoofed = validateUploadFile('evil.pdf', htmlBytes);
    expect(spoofed.valid).toBe(false);
    expect(spoofed.status).toBe(400);

    // Reject forbidden extensions (.html, .svg, .js)
    const svgRes = validateUploadFile('xss.svg', htmlBytes);
    expect(svgRes.valid).toBe(false);
    expect(svgRes.status).toBe(400);

    // Reject oversized file > 5 MB with HTTP 413
    const huge = new ArrayBuffer(MAX_UPLOAD_BYTES + 1);
    const hugeRes = validateUploadFile('big.pdf', huge);
    expect(hugeRes.valid).toBe(false);
    expect(hugeRes.status).toBe(413);
  });

  it('validates uploadedFiles metadata maps safely', () => {
    expect(isValidUploadedFilesMap({ ktp: { fileUrl: '/api/files/doc_1_a.pdf' } })).toBe(true);
    expect(isValidUploadedFilesMap({ ktp: { fileUrl: 'javascript:alert(1)' } })).toBe(false);
    expect(isValidUploadedFilesMap({ ktp: { fileUrl: '/api/files/../etc/passwd' } })).toBe(false);
    expect(isValidUploadedFilesMap(['bad-array'])).toBe(false);
  });
});
