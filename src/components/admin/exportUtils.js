// Formula-injection-safe Excel (.xls) and CSV export helpers for BUKTY Admin
import {
  BUKTY_RECIPIENT_QUOTA,
  INTERVIEW_VERIFICATION_ITEMS,
  calculateBuktyScores,
  calculateInterviewEvaluation,
  escapeCsvCell,
  neutralizeFormula,
  parseInterviewJson,
  rankInterviewCandidates,
} from '../../utils/buktyConfig';

function escHtmlSafeCell(val) {
  const safe = neutralizeFormula(val);
  return String(safe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportInterviewToExcel(
  dataset,
  filenamePrefix = 'Hasil_Akhir_Wawancara_BUKTY',
  recipientQuotaLimit = BUKTY_RECIPIENT_QUOTA,
  onEmpty = null
) {
  if (!Array.isArray(dataset) || dataset.length === 0) {
    onEmpty?.('Belum ada data hasil wawancara untuk diekspor ke Excel.');
    return;
  }

  const verifStatusLabel = (v) => (v === 'pass' ? 'SESUAI' : v === 'fail' ? 'GUGUR' : '-');

  const rowsHtml = dataset
    .map((r, idx) => {
      const parsed = r.parsedInterview || parseInterviewJson(r.interview_json);
      const ev = r.interviewEval || calculateInterviewEvaluation(parsed);
      const ver = parsed.verifications || {};

      let rowBg = '#FFFFFF';
      const quotaBadgeText = r.quotaLabel || 'Belum Diwawancara';
      if (r.quotaCategory === 'TOP_QUOTA') {
        rowBg = '#DCFCE7';
      } else if (r.quotaCategory === 'CADANGAN') {
        rowBg = '#FEF9C3';
      } else if (r.quotaCategory === 'GUGUR') {
        rowBg = '#FEE2E2';
      }

      const rankNumber = r.eligibleRank
        ? r.eligibleRank
        : r.interviewRank
        ? `G-${r.interviewRank}`
        : idx + 1;

      return `
        <tr style="background-color:${rowBg};">
          <td style="text-align:center;font-weight:bold;">${escHtmlSafeCell(rankNumber)}</td>
          <td style="font-weight:bold;">${escHtmlSafeCell(quotaBadgeText)}</td>
          <td style="font-weight:bold;">${escHtmlSafeCell(r.status_seleksi || 'Pending')}</td>
          <td style="mso-number-format:'\\@';">${escHtmlSafeCell(r.reg_id)}</td>
          <td style="font-weight:bold;">${escHtmlSafeCell(r.nama)}</td>
          <td style="mso-number-format:'\\@';">${escHtmlSafeCell(r.nik)}</td>
          <td>${escHtmlSafeCell(r.status_yatim)}</td>
          <td>${escHtmlSafeCell(r.perguruan_tinggi)}</td>
          <td>${escHtmlSafeCell(r.fakultas_prodi)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(r.jenjang)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(r.semester)}</td>
          <td style="mso-number-format:'\\@';">${escHtmlSafeCell(r.nim)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(r.ipk)}</td>
          <td>${escHtmlSafeCell(r.provinsi)}</td>
          <td style="mso-number-format:'\\@';">${escHtmlSafeCell(r.no_hp)}</td>
          <td>${escHtmlSafeCell(r.nominal_ukt)}</td>
          <td style="text-align:center;font-weight:bold;">${escHtmlSafeCell(parsed.uktPaymentStatus || r.status_ukt || '-')}</td>
          <td>${escHtmlSafeCell(r.bank_rekening)}</td>
          <td style="mso-number-format:'\\@';">${escHtmlSafeCell(r.nomor_rekening)}</td>
          <td>${escHtmlSafeCell(r.atas_nama_rekening)}</td>
          <td>${escHtmlSafeCell(r.nama_ortu)}</td>
          <td>${escHtmlSafeCell(r.pekerjaan_ortu)}</td>
          <td>${escHtmlSafeCell(r.penghasilan_ortu)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(r.jumlah_tanggungan)}</td>
          <td>${escHtmlSafeCell(r.status_rumah)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.identitas_kampus)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.status_yatim)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.agama_islam)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.jenjang_mahasiswa)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.foto_rumah)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.sktm)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.slip_ukt)}</td>
          <td style="text-align:center;">${verifStatusLabel(ver.kesan_kejujuran)}</td>
          <td style="text-align:center;font-weight:bold;">${escHtmlSafeCell(
            ev.isVerificationFailed
              ? `GUGUR (${ev.failedItems.join(', ')})`
              : ev.verifiedCount > 0
              ? `LOLOS (${ev.passedCount}/8)`
              : 'BELUM'
          )}</td>
          <td style="text-align:center;">${escHtmlSafeCell(parsed.scores?.kondisi_ekonomi || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(ev.breakdown?.kondisi_ekonomi?.weighted || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(parsed.scores?.motivasi_studi || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(ev.breakdown?.motivasi_studi?.weighted || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(parsed.scores?.konsistensi_esai || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(ev.breakdown?.konsistensi_esai?.weighted || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(parsed.scores?.sikap_komunikasi || 0)}</td>
          <td style="text-align:center;">${escHtmlSafeCell(ev.breakdown?.sikap_komunikasi?.weighted || 0)}</td>
          <td style="text-align:center;font-weight:bold;font-size:12pt;">${escHtmlSafeCell(
            ev.scoredIndicatorsCount > 0 ? ev.totalWeightedScore : ''
          )}</td>
          <td style="text-align:center;">${escHtmlSafeCell(r.score_total)}</td>
          <td style="font-weight:bold;">${escHtmlSafeCell(ev.isAssessed ? ev.recommendation : 'BELUM DIWAWANCARA')}</td>
          <td>${escHtmlSafeCell(r.catatan_admin || '')}</td>
        </tr>
      `;
    })
    .join('');

  const excelTemplate = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="UTF-8" />
      <style>
        table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 10pt; }
        th { background-color: #1D4ED8; color: #FFFFFF; font-weight: bold; border: 1px solid #111827; padding: 8px; text-align: center; }
        td { border: 1px solid #9CA3AF; padding: 6px; vertical-align: middle; }
      </style>
    </head>
    <body>
      <h3>LAPORAN RANKING HASIL AKHIR WAWANCARA &amp; PENETAPAN PENERIMA BUKTY (KUOTA ${escHtmlSafeCell(recipientQuotaLimit)} TERATAS)</h3>
      <p>Diekspor pada: ${escHtmlSafeCell(new Date().toLocaleString('id-ID'))} WIB • Kuota Utama Penerima Bantuan UKT Yatim: <strong>${escHtmlSafeCell(recipientQuotaLimit)} Mahasiswa Nilai Tertinggi</strong></p>
      <table>
        <thead>
          <tr>
            <th>Rank Wawancara</th>
            <th>Kategori Kuota (Top ${escHtmlSafeCell(recipientQuotaLimit)})</th>
            <th>Status Akhir</th>
            <th>No. Registrasi</th>
            <th>Nama Lengkap</th>
            <th>NIK</th>
            <th>Status Yatim</th>
            <th>Perguruan Tinggi</th>
            <th>Fakultas / Prodi</th>
            <th>Jenjang</th>
            <th>Semester</th>
            <th>NIM</th>
            <th>IPK</th>
            <th>Provinsi</th>
            <th>No. HP / WA</th>
            <th>Nominal UKT</th>
            <th>Status Bayar UKT</th>
            <th>Bank</th>
            <th>No. Rekening</th>
            <th>Atas Nama Rekening</th>
            <th>Nama Ortu</th>
            <th>Pekerjaan Ortu</th>
            <th>Penghasilan Ortu</th>
            <th>Tanggungan</th>
            <th>Status Rumah</th>
            <th>1. Identitas &amp; Kampus</th>
            <th>2. Status Yatim</th>
            <th>3. Agama Islam</th>
            <th>4. Jenjang S1/D4</th>
            <th>5. Foto Rumah</th>
            <th>6. SKTM</th>
            <th>7. Slip UKT</th>
            <th>8. Kejujuran</th>
            <th>Kesimpulan Verifikasi Bagian 1</th>
            <th>Skor Ekonomi (1-4)</th>
            <th>Bobot Ekonomi (40%)</th>
            <th>Skor Motivasi (1-4)</th>
            <th>Bobot Motivasi (20%)</th>
            <th>Skor Esai (1-4)</th>
            <th>Bobot Esai (20%)</th>
            <th>Skor Sikap (1-4)</th>
            <th>Bobot Sikap (20%)</th>
            <th>TOTAL SKOR WAWANCARA (0-100)</th>
            <th>Skor Awal BUKTY (0-100)</th>
            <th>Rekomendasi Rubrik</th>
            <th>Catatan Pewawancara</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob(['\uFEFF', excelTemplate], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `${filenamePrefix}_Top${recipientQuotaLimit}_${new Date().toISOString().slice(0, 10)}.xls`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRowsToCSV(
  dataset,
  filenamePrefix,
  { sourceList = null, recipientQuotaLimit = BUKTY_RECIPIENT_QUOTA, onEmpty = null } = {}
) {
  if (!Array.isArray(dataset) || dataset.length === 0) {
    onEmpty?.('Tidak ada data untuk diekspor.');
    return;
  }

  const baseRegistrations =
    Array.isArray(sourceList) && sourceList.length > 0 ? sourceList : dataset;

  const rankedMap = new Map(
    rankInterviewCandidates(baseRegistrations, recipientQuotaLimit).map((item) => [item.id, item])
  );

  const headers = [
    'No',
    'Ranking Wawancara',
    `Status Kuota Top ${recipientQuotaLimit}`,
    'No Registrasi',
    'Waktu Submit',
    'Nama Lengkap',
    'NIK',
    'TTL',
    'Jenis Kelamin',
    'Agama',
    'Provinsi',
    'Alamat Domisili',
    'Alamat KTP',
    'No HP',
    'Email',
    'Instagram',
    'Follow Sosmed',
    'Status Mahasiswa',
    'Jenis PT',
    'Perguruan Tinggi',
    'Fakultas / Prodi',
    'Jenjang',
    'Semester',
    'NIM',
    'IPK / Rapor',
    'Tahun Kelulusan',
    'Nominal UKT',
    'Status UKT',
    'Kendala UKT',
    'Upaya UKT',
    'Pernah Beasiswa UKT',
    'Detail Beasiswa Lama',
    'Sedang Beasiswa Lain',
    'Detail Beasiswa Lain',
    'Prestasi',
    'Bank',
    'No Rekening',
    'Atas Nama Rekening',
    'Status Orang Tua (Yatim)',
    'Nama Ortu/Wali',
    'Pekerjaan Ortu',
    'Penghasilan Ortu',
    'Jumlah Tanggungan',
    'Kondisi Pekerjaan',
    'Status Rumah',
    'Kondisi Khusus',
    'Pengalaman Sosial',
    'Bersedia Program Sosial DD',
    'Bersedia Publikasi',
    'Skor Total BUKTY',
    'Status Seleksi',
    'Catatan Admin',
    'Verifikasi Dokumen Wawancara',
    'Status Bayar UKT (Wawancara)',
    'Skor Ekonomi (1-4)',
    'Skor Motivasi (1-4)',
    'Skor Konsistensi Esai (1-4)',
    'Skor Sikap & Kejujuran (1-4)',
    'Total Skor Tertimbang Wawancara',
    'Rekomendasi Hasil Wawancara',
  ];

  const rows = dataset.map((r, idx) => {
    const scores = calculateBuktyScores(r);
    const rankInfo = rankedMap.get(r.id);
    const parsedInterview = parseInterviewJson(r.interview_json);
    const evalInterview = calculateInterviewEvaluation(parsedInterview);
    const verifSummary = evalInterview.isVerificationFailed
      ? `GUGUR (${evalInterview.failedItems.join(', ')})`
      : evalInterview.verifiedCount > 0
      ? `LOLOS (${evalInterview.passedCount}/${INTERVIEW_VERIFICATION_ITEMS.length})`
      : 'Belum Diverifikasi';

    return [
      escapeCsvCell(idx + 1),
      escapeCsvCell(rankInfo?.eligibleRank || rankInfo?.interviewRank || '-'),
      escapeCsvCell(rankInfo?.quotaLabel || 'Belum Diwawancara'),
      escapeCsvCell(r.reg_id),
      escapeCsvCell(r.submitted_at),
      escapeCsvCell(r.nama),
      escapeCsvCell(r.nik),
      escapeCsvCell(r.ttl),
      escapeCsvCell(r.gender),
      escapeCsvCell(r.agama),
      escapeCsvCell(r.provinsi),
      escapeCsvCell(r.alamat_domisili),
      escapeCsvCell(r.alamat_ktp),
      escapeCsvCell(r.no_hp),
      escapeCsvCell(r.email),
      escapeCsvCell(r.instagram),
      escapeCsvCell(r.follow_sosmed),
      escapeCsvCell(r.status_mahasiswa),
      escapeCsvCell(r.jenis_pt || 'PTN'),
      escapeCsvCell(r.perguruan_tinggi),
      escapeCsvCell(r.fakultas_prodi),
      escapeCsvCell(r.jenjang),
      escapeCsvCell(r.semester),
      escapeCsvCell(r.nim),
      escapeCsvCell(r.ipk),
      escapeCsvCell(r.tahun_kelulusan),
      escapeCsvCell(r.nominal_ukt),
      escapeCsvCell(r.status_ukt),
      escapeCsvCell(r.kendala_ukt),
      escapeCsvCell(r.upaya_ukt),
      escapeCsvCell(r.pernah_beasiswa_ukt),
      escapeCsvCell(r.detail_beasiswa_ukt_lama),
      escapeCsvCell(r.sedang_beasiswa_lain),
      escapeCsvCell(r.detail_beasiswa_lain),
      escapeCsvCell(r.prestasi_text),
      escapeCsvCell(r.bank_rekening),
      escapeCsvCell(r.nomor_rekening),
      escapeCsvCell(r.atas_nama_rekening),
      escapeCsvCell(r.status_yatim),
      escapeCsvCell(r.nama_ortu),
      escapeCsvCell(r.pekerjaan_ortu),
      escapeCsvCell(r.penghasilan_ortu),
      escapeCsvCell(r.jumlah_tanggungan),
      escapeCsvCell(r.kondisi_pekerjaan),
      escapeCsvCell(r.status_rumah),
      escapeCsvCell(r.kondisi_khusus),
      escapeCsvCell(r.pengalaman_sosial),
      escapeCsvCell(r.bersedia_program_sosial),
      escapeCsvCell(r.bersedia_publikasi),
      escapeCsvCell(scores.score_total),
      escapeCsvCell(r.status_seleksi),
      escapeCsvCell(r.catatan_admin),
      escapeCsvCell(verifSummary),
      escapeCsvCell(parsedInterview.uktPaymentStatus || '-'),
      escapeCsvCell(parsedInterview.scores?.kondisi_ekonomi || ''),
      escapeCsvCell(parsedInterview.scores?.motivasi_studi || ''),
      escapeCsvCell(parsedInterview.scores?.konsistensi_esai || ''),
      escapeCsvCell(parsedInterview.scores?.sikap_komunikasi || ''),
      escapeCsvCell(evalInterview.scoredIndicatorsCount > 0 ? evalInterview.totalWeightedScore : ''),
      escapeCsvCell(evalInterview.isAssessed ? evalInterview.recommendation : 'Belum Diwawancara'),
    ];
  });

  const headerRow = headers.map((h) => escapeCsvCell(h)).join(',');
  const csvContent = '\uFEFF' + [headerRow, ...rows.map((e) => e.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
