import { describe, it, expect } from 'vitest';
import {
  ADMIN_PASSING_SCORE,
  TARGET_PROVINCES,
  calculateBuktyScores,
  checkBuktyEligibility,
  escapeCsvCell,
  evaluateAdminScreening,
  isTargetProvince,
  matchCandidateByNameAndCampus,
  neutralizeFormula,
  sanitizeExternalUrl,
} from '../shared/buktyScoring.js';
import {
  rankInterviewCandidates,
  BUKTY_RECIPIENT_QUOTA,
} from '../src/utils/buktyConfig.js';

describe('shared/buktyScoring & buktyConfig', () => {
  it('defines 13 target provinces and handles aliases accurately', () => {
    expect(TARGET_PROVINCES).toHaveLength(13);
    expect(isTargetProvince('Jawa Timur')).toBe(true);
    expect(isTargetProvince('Yogyakarta')).toBe(true);
    expect(isTargetProvince('Nanggroe Aceh Darussalam')).toBe(true);
    expect(isTargetProvince('Bali')).toBe(false);
    expect(isTargetProvince('')).toBe(false);
  });

  it('checks BUKTY eligibility across religion, province, PTN, and IPK rules', () => {
    const validAktif = {
      agama: 'Islam',
      provinsi: 'Jawa Barat',
      jenis_pt: 'PTN',
      status_mahasiswa: 'Mahasiswa Aktif',
      ipk: '3.45',
    };
    expect(checkBuktyEligibility(validAktif)).toEqual({ isQualified: true, flags: [] });

    const validMaba = {
      agama: 'Islam',
      provinsi: 'Aceh',
      jenis_pt: 'PTN',
      status_mahasiswa: 'Mahasiswa Baru',
      ipk: '88', // Rapor average, should not fail < 3.0 check
    };
    expect(checkBuktyEligibility(validMaba).isQualified).toBe(true);

    const invalidAll = {
      agama: 'Hindu',
      provinsi: 'Bali',
      jenis_pt: 'PTS',
      status_mahasiswa: 'Mahasiswa Aktif',
      ipk: '2.75',
    };
    const res = checkBuktyEligibility(invalidAll);
    expect(res.isQualified).toBe(false);
    expect(res.flags).toHaveLength(4);
  });

  it('computes deterministic priority scores and passing threshold screening', () => {
    const highPriority = {
      agama: 'Islam',
      provinsi: 'Jawa Timur',
      jenis_pt: 'PTN',
      status_mahasiswa: 'Mahasiswa Aktif',
      ipk: '3.70',
      status_yatim: 'Yatim Piatu',
      nominal_ukt: '3.000.000',
      penghasilan_ortu: '500.000',
      jumlah_tanggungan: '4',
    };
    const scores = calculateBuktyScores(highPriority);
    expect(scores.score_yatim).toBe(100);
    expect(scores.score_total).toBeGreaterThanOrEqual(ADMIN_PASSING_SCORE);
    const screening = evaluateAdminScreening(highPriority);
    expect(screening.isRecommendedPass).toBe(true);
    expect(screening.recommendation).toBe('SARAN_LOLOS');

    const lowPriority = {
      agama: 'Islam',
      provinsi: 'Jawa Timur',
      jenis_pt: 'PTN',
      status_mahasiswa: 'Mahasiswa Aktif',
      ipk: '3.40',
      status_yatim: 'Orang Tua Lengkap',
      nominal_ukt: '500.000',
      penghasilan_ortu: '5.000.000',
      jumlah_tanggungan: '1',
    };
    const lowScreen = evaluateAdminScreening(lowPriority);
    expect(lowScreen.isRecommendedPass).toBe(false);
    expect(lowScreen.recommendation).toBe('SARAN_GUGUR');
  });

  it('ranks interview candidates with Top N quota, Cadangan, Gugur, and tie-breaking', () => {
    const makePassVerif = () => ({
      identitas_kampus: 'pass',
      status_yatim: 'pass',
      agama_islam: 'pass',
      jenjang_mahasiswa: 'pass',
      foto_rumah: 'pass',
      sktm: 'pass',
      slip_ukt: 'pass',
      kesan_kejujuran: 'pass',
    });

    const candidates = [
      {
        id: 1,
        nama: 'Kandidat Skor 80 Eko 3',
        status_yatim: 'Yatim',
        nominal_ukt: '2.000.000',
        penghasilan_ortu: '500.000',
        jumlah_tanggungan: '3',
        interview_json: JSON.stringify({
          verifications: makePassVerif(),
          scores: { kondisi_ekonomi: 3, motivasi_studi: 3, konsistensi_esai: 3, sikap_komunikasi: 4 },
        }),
      },
      {
        id: 2,
        nama: 'Kandidat Skor Tinggi Eko 4 (Tie-break wins)',
        status_yatim: 'Yatim Piatu',
        nominal_ukt: '3.000.000',
        penghasilan_ortu: '500.000',
        jumlah_tanggungan: '4',
        interview_json: JSON.stringify({
          verifications: makePassVerif(),
          scores: { kondisi_ekonomi: 4, motivasi_studi: 4, konsistensi_esai: 4, sikap_komunikasi: 4 },
        }),
      },
      {
        id: 3,
        nama: 'Kandidat Cadangan (Quota=2)',
        status_yatim: 'Yatim',
        nominal_ukt: '1.500.000',
        penghasilan_ortu: '800.000',
        jumlah_tanggungan: '2',
        interview_json: JSON.stringify({
          verifications: makePassVerif(),
          scores: { kondisi_ekonomi: 3, motivasi_studi: 3, konsistensi_esai: 2, sikap_komunikasi: 3 },
        }),
      },
      {
        id: 4,
        nama: 'Kandidat Gugur Verifikasi',
        status_yatim: 'Yatim Piatu',
        nominal_ukt: '3.000.000',
        penghasilan_ortu: '300.000',
        jumlah_tanggungan: '3',
        interview_json: JSON.stringify({
          verifications: { ...makePassVerif(), sktm: 'fail' },
          scores: { kondisi_ekonomi: 4, motivasi_studi: 4, konsistensi_esai: 4, sikap_komunikasi: 4 },
        }),
      },
      {
        id: 5,
        nama: 'Belum Wawancara',
        status_yatim: 'Yatim',
        nominal_ukt: '2.000.000',
        penghasilan_ortu: '500.000',
        jumlah_tanggungan: '2',
        interview_json: '',
      },
    ];

    expect(BUKTY_RECIPIENT_QUOTA).toBe(32);
    const ranked = rankInterviewCandidates(candidates, 2);
    expect(ranked[0].id).toBe(2);
    expect(ranked[0].quotaCategory).toBe('TOP_QUOTA');
    expect(ranked[0].eligibleRank).toBe(1);

    expect(ranked[1].id).toBe(1);
    expect(ranked[1].quotaCategory).toBe('TOP_QUOTA');
    expect(ranked[1].eligibleRank).toBe(2);

    expect(ranked[2].id).toBe(3);
    expect(ranked[2].quotaCategory).toBe('CADANGAN');
    expect(ranked[2].waitingListNumber).toBe(1);

    expect(ranked[3].id).toBe(4);
    expect(ranked[3].quotaCategory).toBe('GUGUR');

    expect(ranked[4].id).toBe(5);
    expect(ranked[4].quotaCategory).toBe('BELUM_WAWANCARA');
  });

  it('sanitizes external URLs and neutralizes CSV/HTML formula injection', () => {
    expect(sanitizeExternalUrl('https://chat.whatsapp.com/abc')).toBe('https://chat.whatsapp.com/abc');
    expect(sanitizeExternalUrl('http://localhost:8788/test')).toBe('http://localhost:8788/test');
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeExternalUrl('data:text/html,<script>')).toBe('');
    expect(sanitizeExternalUrl('http://evil.example.com/phish')).toBe('');
    expect(sanitizeExternalUrl('/api/files/doc_123.pdf')).toBe('');
    expect(sanitizeExternalUrl('/api/files/doc_123.pdf', { allowRelativeFiles: true })).toBe('/api/files/doc_123.pdf');
    expect(sanitizeExternalUrl('/api/files/../secret', { allowRelativeFiles: true })).toBe('');

    expect(neutralizeFormula('=CMD|"/C calc"!A0')).toBe("'=CMD|\"/C calc\"!A0");
    expect(neutralizeFormula('+1+1')).toBe("'+1+1");
    expect(neutralizeFormula('-1+1')).toBe("'-1+1");
    expect(neutralizeFormula('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(neutralizeFormula(' =1+1')).toBe("' =1+1");
    expect(neutralizeFormula('Siti Aminah')).toBe('Siti Aminah');

    expect(escapeCsvCell('=1+1\n"Test"')).toBe('"\'=1+1 ""Test"""');
  });

  it('matches candidates by name and disambiguates duplicate names by campus tokens', () => {
    const regs = [
      { id: 1, nama: 'Ahmad Fauzi', perguruan_tinggi: 'Universitas Brawijaya', status_seleksi: 'Pending', interview_batch: '' },
      { id: 2, nama: 'Ahmad Fauzi', perguruan_tinggi: 'Universitas Diponegoro', status_seleksi: 'Lolos Administrasi', interview_batch: 'Blok 02' },
    ];
    const matched = matchCandidateByNameAndCampus(
      { nama: 'Ahmad Fauzi', perguruan_tinggi: 'Diponegoro' },
      regs
    );
    expect(matched?.id).toBe(2);
  });
});
