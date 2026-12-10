import React, { useState, useMemo } from 'react';
import {
  Award,
  ClipboardCheck,
  Clock,
  Download,
  FileSpreadsheet,
  Search,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  BUKTY_RECIPIENT_QUOTA,
  INTERVIEW_VERIFICATION_ITEMS,
  isInInterviewPipeline,
  rankInterviewCandidates,
} from '../../utils/buktyConfig';
import { exportInterviewToExcel, exportRowsToCSV } from './exportUtils';
import PaginationControls from '../ui/PaginationControls';
import { useToast } from '../ui/ToastProvider';

const RANKING_PAGE_SIZE = 25;

export default function AdminRankingTab({
  registrations,
  recipientQuotaLimit,
  onQuotaLimitChange,
  isApplyingQuota,
  isApplyingPantukhirPreset,
  pantukhirPresetCount,
  pantukhirPresetReport,
  onApplyTopQuota,
  onApplyPantukhirPreset,
  onUpdateStatus,
  onSelectCandidate,
}) {
  const toast = useToast();
  const [approvedSearchQuery, setApprovedSearchQuery] = useState('');
  const [approvedNameSort, setApprovedNameSort] = useState('default');
  const [interviewQuotaFilter, setInterviewQuotaFilter] = useState('ALL_ASSESSED');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);

  const toggleApprovedNameSort = () => {
    setApprovedNameSort((prev) => (prev === 'default' ? 'asc' : prev === 'asc' ? 'desc' : 'default'));
  };

  const allRanked = useMemo(() => {
    const pipelineList = registrations.filter((r) => isInInterviewPipeline(r));
    return rankInterviewCandidates(pipelineList, recipientQuotaLimit);
  }, [registrations, recipientQuotaLimit]);

  const filteredRanked = useMemo(() => {
    let filtered = allRanked;
    if (interviewQuotaFilter === 'ALL_ASSESSED') {
      filtered = allRanked.filter(
        (r) =>
          r.interviewEval.isAssessed ||
          r.status_seleksi === 'Diterima' ||
          r.status_seleksi === 'Cadangan'
      );
    } else if (interviewQuotaFilter === 'DITERIMA') {
      filtered = allRanked.filter((r) => r.status_seleksi === 'Diterima');
    } else if (interviewQuotaFilter === 'TOP_QUOTA') {
      filtered = allRanked.filter((r) => r.quotaCategory === 'TOP_QUOTA');
    } else if (interviewQuotaFilter === 'CADANGAN') {
      filtered = allRanked.filter((r) => r.quotaCategory === 'CADANGAN');
    } else if (interviewQuotaFilter === 'GUGUR') {
      filtered = allRanked.filter((r) => r.quotaCategory === 'GUGUR');
    }

    if (approvedNameSort === 'asc') {
      filtered = [...filtered].sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
    } else if (approvedNameSort === 'desc') {
      filtered = [...filtered].sort((a, b) => (b.nama || '').localeCompare(a.nama || ''));
    }

    const search = approvedSearchQuery.trim().toLowerCase();
    if (!search) return filtered;
    return filtered.filter(
      (x) =>
        (x.nama || '').toLowerCase().includes(search) ||
        (x.nim || '').toLowerCase().includes(search) ||
        (x.perguruan_tinggi || '').toLowerCase().includes(search) ||
        (x.provinsi || '').toLowerCase().includes(search) ||
        (x.reg_id || '').toLowerCase().includes(search)
    );
  }, [allRanked, interviewQuotaFilter, approvedNameSort, approvedSearchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRanked.length / RANKING_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const visibleRanked = showAll
    ? filteredRanked
    : filteredRanked.slice((safePage - 1) * RANKING_PAGE_SIZE, safePage * RANKING_PAGE_SIZE);

  const totalAssessedCount = allRanked.filter((r) => r.interviewEval.isAssessed).length;
  const diterimaCount = registrations.filter((r) => r.status_seleksi === 'Diterima').length;
  const topQuotaList = allRanked.filter((r) => r.quotaCategory === 'TOP_QUOTA');
  const cadanganList = allRanked.filter((r) => r.quotaCategory === 'CADANGAN');
  const gugurList = allRanked.filter((r) => r.quotaCategory === 'GUGUR');
  const belumWawancaraList = allRanked.filter((r) => !r.interviewEval.isAssessed);

  const totalTopQuotaUkt = topQuotaList.reduce((acc, curr) => {
    const val = parseInt(String(curr.nominal_ukt || '0').replace(/\D/g, ''), 10) || 0;
    return acc + val;
  }, 0);

  return (
    <div className="space-y-4">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">
              Kuota Utama Penerima (Top {recipientQuotaLimit})
            </p>
            <h3 className="text-2xl font-black text-[#15803D] font-heading mt-0.5">
              {topQuotaList.length} / {recipientQuotaLimit}
            </h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">
              Total UKT: Rp {(totalTopQuotaUkt / 1000000).toFixed(1)} Jt/Smt
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">
              Cadangan (Rank #{recipientQuotaLimit + 1}+)
            </p>
            <h3 className="text-2xl font-black text-amber-700 font-heading mt-0.5">{cadanganList.length}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">
              Memenuhi syarat namun di luar kuota {recipientQuotaLimit}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FEF9C3] text-amber-800 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Total Sudah Diwawancara</p>
            <h3 className="text-2xl font-black text-[#1D4ED8] font-heading mt-0.5">
              {totalAssessedCount} <span className="text-xs text-gray-600">/ {allRanked.length}</span>
            </h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">
              Menunggu wawancara: {belumWawancaraList.length} lolos admin
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Gugur / Tidak Direkomendasikan</p>
            <h3 className="text-2xl font-black text-red-600 font-heading mt-0.5">{gugurList.length}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">
              Skor &lt; 60 atau Gugur Verifikasi Bagian 1
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white border-[3px] border-[#111827] p-4 rounded-3xl shadow-[4px_4px_0px_#111827] space-y-3">
        <div className="flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'ALL_ASSESSED', label: `Semua Hasil Wawancara (${totalAssessedCount})` },
              { key: 'DITERIMA', label: `🏆 Diterima Pantukhir (${diterimaCount})` },
              { key: 'TOP_QUOTA', label: `🟢 Top ${recipientQuotaLimit} Penerima (${topQuotaList.length})` },
              { key: 'CADANGAN', label: `🟡 Cadangan Rank ${recipientQuotaLimit + 1}+ (${cadanganList.length})` },
              { key: 'GUGUR', label: `🔴 Tidak Direkomendasikan (${gugurList.length})` },
              { key: 'ALL', label: `Semua Lolos Admin (${allRanked.length})` },
            ].map((tabItem) => (
              <button
                key={tabItem.key}
                type="button"
                onClick={() => {
                  setInterviewQuotaFilter(tabItem.key);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl border-2 text-[11px] font-black cursor-pointer transition-all ${
                  interviewQuotaFilter === tabItem.key
                    ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                    : 'bg-[#FFFDF5] text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#FEF9C3] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-black">
              <label htmlFor="quota-limit-input">Kuota Penerima:</label>
              <input
                id="quota-limit-input"
                type="number"
                min={1}
                max={500}
                value={recipientQuotaLimit}
                onChange={(e) =>
                  onQuotaLimitChange(Math.max(1, parseInt(e.target.value, 10) || BUKTY_RECIPIENT_QUOTA))
                }
                className="w-14 bg-white border border-[#111827] rounded-lg px-1.5 py-0.5 text-center font-mono-code font-black text-xs"
              />
            </div>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-600" />
              <input
                type="text"
                aria-label="Cari ranking kandidat"
                placeholder="Cari nama / kampus / reg..."
                value={approvedSearchQuery}
                onChange={(e) => {
                  setApprovedSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="form-input pl-9 pr-3 py-1.5 text-xs font-bold"
              />
            </div>
          </div>
        </div>

        <div className="pt-2.5 border-t-2 border-dashed border-[#111827]/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApplyTopQuota}
              disabled={isApplyingQuota || totalAssessedCount === 0}
              className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] shadow-[3px_3px_0px_#111827] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
            >
              <Zap className="w-4 h-4 text-[#FFD60A]" />
              <span>
                {isApplyingQuota
                  ? 'Menetapkan Kuota...'
                  : `Tetapkan Otomatis Top ${recipientQuotaLimit} Nilai Tertinggi = Diterima`}
              </span>
            </button>

            <button
              type="button"
              onClick={onApplyPantukhirPreset}
              disabled={isApplyingPantukhirPreset || registrations.length === 0}
              className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white border-2 border-[#111827] shadow-[3px_3px_0px_#111827] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
            >
              <Trophy className="w-4 h-4 text-[#FFD60A]" />
              <span>
                {isApplyingPantukhirPreset
                  ? 'Menerapkan Daftar SK...'
                  : `Terapkan ${pantukhirPresetCount} Penerima SK Pantukhir → Diterima`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportInterviewToExcel(filteredRanked, 'Ranking_Wawancara_BUKTY', recipientQuotaLimit, (msg) =>
                  toast.warning(msg)
                )
              }
              className="px-4 py-2 rounded-xl bg-[#FFD60A] hover:bg-[#1D4ED8] text-[#111827] hover:text-white border-2 border-[#111827] shadow-[3px_3px_0px_#111827] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ekspor Excel (.xls)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportRowsToCSV(filteredRanked, 'Ranking_Wawancara_BUKTY', {
                  sourceList: registrations,
                  recipientQuotaLimit,
                  onEmpty: (msg) => toast.warning(msg),
                })
              }
              className="btn-secondary py-2 px-3.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {pantukhirPresetReport}
      </div>

      {/* Ranking Table */}
      <div className="bg-white border-[3px] border-[#111827] rounded-3xl shadow-[6px_6px_0px_#111827] overflow-hidden">
        <div className="bg-[#EFF6FF] p-3.5 border-b-2 border-[#111827] flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-black text-sm flex items-center gap-2">
            <Award className="w-4 h-4 text-[#1D4ED8]" />
            <span>
              Tabel Ranking Hasil Akhir Wawancara ({filteredRanked.length} Kandidat)
            </span>
          </h3>
          {filteredRanked.length > RANKING_PAGE_SIZE && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-black text-[#1D4ED8] hover:underline cursor-pointer"
            >
              {showAll ? `Per Halaman (${RANKING_PAGE_SIZE})` : `Lihat Semua (${filteredRanked.length})`}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FFFDF5] border-b-2 border-[#111827] text-gray-700 font-black uppercase text-[10px]">
                <th className="py-3 px-3 w-20 text-center border-r-2 border-[#111827]">Rank WWC</th>
                <th className="py-3 px-3.5 border-r-2 border-[#111827]">
                  <button
                    type="button"
                    onClick={toggleApprovedNameSort}
                    className="font-black uppercase text-left cursor-pointer hover:text-[#1D4ED8]"
                  >
                    Mahasiswa &amp; No. Reg{' '}
                    {approvedNameSort === 'asc' ? '▲' : approvedNameSort === 'desc' ? '▼' : '⇅'}
                  </button>
                </th>
                <th className="py-3 px-3.5 border-r-2 border-[#111827]">Kampus, UKT &amp; Status Bayar</th>
                <th className="py-3 px-3 text-center border-r-2 border-[#111827]">Verifikasi Bagian 1 (8 Poin)</th>
                <th className="py-3 px-3 text-center border-r-2 border-[#111827]">Rincian Skor Bagian 2 (1–4)</th>
                <th className="py-3 px-3 text-center border-r-2 border-[#111827]">Nilai Akhir Wawancara</th>
                <th className="py-3 px-3.5 text-center">Status Kuota {recipientQuotaLimit} &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {visibleRanked.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-600 font-bold">
                    Belum ada data kandidat pada filter hasil wawancara ini.
                  </td>
                </tr>
              ) : (
                visibleRanked.map((item, idx) => {
                  const ev = item.interviewEval;
                  const parsed = item.parsedInterview;
                  const globalIdx = showAll ? idx : (safePage - 1) * RANKING_PAGE_SIZE + idx;
                  const isExactQuotaBoundary =
                    approvedNameSort === 'default' &&
                    item.eligibleRank === recipientQuotaLimit &&
                    globalIdx < filteredRanked.length - 1;

                  let rowBgClass = 'hover:bg-[#EFF6FF]/40';
                  if (item.quotaCategory === 'TOP_QUOTA') rowBgClass = 'bg-[#DCFCE7]/25 hover:bg-[#DCFCE7]/50';
                  else if (item.quotaCategory === 'CADANGAN') rowBgClass = 'bg-[#FEF9C3]/25 hover:bg-[#FEF9C3]/50';
                  else if (item.quotaCategory === 'GUGUR') rowBgClass = 'bg-red-50/40 hover:bg-red-50';

                  return (
                    <React.Fragment key={item.id}>
                      <tr className={`${rowBgClass} font-bold transition-colors`}>
                        <td className="py-3 px-3 text-center border-r border-gray-200">
                          {item.quotaCategory === 'TOP_QUOTA' ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="w-8 h-8 rounded-xl bg-[#15803D] text-white border-2 border-[#111827] font-mono-code font-black text-xs flex items-center justify-center shadow-[2px_2px_0px_#111827]">
                                #{item.eligibleRank}
                              </span>
                              <span className="text-[9px] font-black text-[#15803D] uppercase mt-1">
                                TOP {recipientQuotaLimit}
                              </span>
                            </div>
                          ) : item.quotaCategory === 'CADANGAN' ? (
                            <div className="inline-flex flex-col items-center">
                              <span className="w-8 h-8 rounded-xl bg-[#FEF9C3] text-amber-900 border-2 border-[#111827] font-mono-code font-black text-xs flex items-center justify-center">
                                #{item.eligibleRank}
                              </span>
                              <span className="text-[9px] font-black text-amber-800 uppercase mt-1">
                                CAD #{item.waitingListNumber}
                              </span>
                            </div>
                          ) : item.quotaCategory === 'GUGUR' ? (
                            <span className="px-2 py-1 rounded-lg bg-red-100 text-red-700 border border-red-500 font-mono-code font-black text-[10px]">
                              GUGUR
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-gray-600">Belum</span>
                          )}
                        </td>

                        <td className="py-3 px-3.5 border-r border-gray-200">
                          <div className="font-black uppercase text-xs text-[#111827]">{item.nama}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="font-mono-code text-[10px] font-black text-[#1D4ED8]">{item.reg_id}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#FEF9C3] border border-[#111827] text-[10px] font-black">
                              {item.status_yatim}
                            </span>
                            <span className="text-[10px] text-gray-600">IPK: {item.ipk}</span>
                          </div>
                          {item.catatan_admin && (
                            <p className="text-[10px] text-gray-600 italic mt-1 line-clamp-2">
                              &quot;{item.catatan_admin}&quot;
                            </p>
                          )}
                        </td>

                        <td className="py-3 px-3.5 border-r border-gray-200">
                          <div className="font-black text-[11px]">{item.perguruan_tinggi}</div>
                          <div className="text-[10px] text-gray-600">
                            {item.fakultas_prodi} ({item.jenjang}-Sem {item.semester}) • {item.provinsi}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="font-black text-[#15803D] text-[11px]">UKT: Rp {item.nominal_ukt}</span>
                            {parsed.uktPaymentStatus && (
                              <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] border border-[#1D4ED8] text-[9px] font-black">
                                {parsed.uktPaymentStatus} BAYAR
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-center border-r border-gray-200">
                          {ev.isVerificationFailed ? (
                            <div className="space-y-1">
                              <span className="inline-block px-2 py-0.5 rounded bg-red-100 text-red-700 border border-red-500 text-[10px] font-black">
                                GUGUR ({ev.failedCount} Poin)
                              </span>
                              <div className="text-[10px] text-red-700 font-bold max-w-[160px] mx-auto leading-tight">
                                {ev.failedItems.join(', ')}
                              </div>
                            </div>
                          ) : ev.verifiedCount > 0 ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#15803D] text-[10px] font-black">
                              ✓ LOLOS ({ev.passedCount}/{INTERVIEW_VERIFICATION_ITEMS.length})
                            </span>
                          ) : (
                            <span className="text-[11px] text-gray-600">Belum Dicek</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center border-r border-gray-200">
                          {ev.scoredIndicatorsCount > 0 ? (
                            <div className="grid grid-cols-2 gap-1 text-[10px] font-mono-code max-w-[190px] mx-auto">
                              <span className="px-1.5 py-0.5 rounded bg-white border border-gray-300">
                                Eko(40%): <strong>{parsed.scores?.kondisi_ekonomi || 0}/4</strong>
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-gray-300">
                                Mot(20%): <strong>{parsed.scores?.motivasi_studi || 0}/4</strong>
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-gray-300">
                                Esai(20%): <strong>{parsed.scores?.konsistensi_esai || 0}/4</strong>
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-gray-300">
                                Sikap(20%): <strong>{parsed.scores?.sikap_komunikasi || 0}/4</strong>
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-gray-600">Belum Dinilai</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-center border-r border-gray-200">
                          {ev.scoredIndicatorsCount > 0 ? (
                            <div>
                              <div className="text-base font-black font-mono-code text-[#111827]">
                                {ev.totalWeightedScore}
                                <span className="text-[10px] text-gray-600">/100</span>
                              </div>
                              <div className="text-[10px] text-gray-600 font-mono-code mt-0.5">
                                Skor BUKTY: {item.score_total}
                                {item.interviewEval.panelistBreakdown?.length > 0 && (
                                  <span className="ml-1 px-1 py-0.5 bg-[#EFF6FF] text-[#1D4ED8] border border-[#1D4ED8]/40 rounded font-black">
                                    {item.interviewEval.assessedPanelistsCount}/2 Panelis
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-gray-600">
                              Skor BUKTY: <strong className="text-[#1D4ED8]">{item.score_total}</strong>
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3.5 text-center">
                          <div className="flex flex-col items-center gap-1.5">
                            {item.quotaCategory === 'TOP_QUOTA' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-[#DCFCE7] text-[#15803D] border-2 border-[#15803D]">
                                <Trophy className="w-3 h-3" />
                                <span>OTOMATIS DITERIMA (TOP {recipientQuotaLimit})</span>
                              </span>
                            ) : item.quotaCategory === 'CADANGAN' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-[#FEF9C3] text-amber-900 border-2 border-amber-600">
                                <span>CADANGAN #{item.waitingListNumber}</span>
                              </span>
                            ) : item.quotaCategory === 'GUGUR' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-red-100 text-red-700 border-2 border-red-500">
                                <span>TIDAK DIREKOMENDASIKAN</span>
                              </span>
                            ) : null}

                            <div className="flex items-center gap-1.5">
                              <select
                                aria-label={`Status akhir ${item.nama}`}
                                value={item.status_seleksi || 'Lolos Administrasi'}
                                onChange={(e) => onUpdateStatus(item.id, e.target.value)}
                                className={`px-2 py-1 rounded-lg font-extrabold text-[10px] outline-none cursor-pointer border ${
                                  item.status_seleksi === 'Diterima'
                                    ? 'bg-[#DBEAFE] text-[#1D4ED8] border-[#1D4ED8]'
                                    : item.status_seleksi === 'Cadangan'
                                    ? 'bg-[#FEF9C3] text-amber-900 border-amber-500'
                                    : item.status_seleksi === 'Lolos Administrasi'
                                    ? 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]'
                                    : item.status_seleksi === 'Tidak Lolos'
                                    ? 'bg-red-100 text-red-700 border-red-500'
                                    : 'bg-gray-100 text-gray-700 border-gray-400'
                                }`}
                              >
                                <option value="Lolos Administrasi">Status: Siap Wawancara</option>
                                <option value="Diterima">Status: Diterima (Pantukhir)</option>
                                <option value="Cadangan">Status: Cadangan</option>
                                <option value="Tidak Lolos">Status: Tidak Lolos</option>
                              </select>

                              <button
                                type="button"
                                onClick={() => onSelectCandidate(item)}
                                className="px-2.5 py-1 rounded-lg bg-white hover:bg-[#FFD60A] border border-[#111827] text-[10px] font-black cursor-pointer"
                                title="Lihat Detail & Berkas Kandidat Ini"
                              >
                                Detail
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>

                      {isExactQuotaBoundary && (
                        <tr className="bg-[#111827] text-[#FFD60A]">
                          <td colSpan={7} className="py-2 px-4 text-center font-black text-[11px] uppercase tracking-wider">
                            ▲ BATAS KUOTA UTAMA {recipientQuotaLimit} PENERIMA BANTUAN UKT YATIM (PERINGKAT 1 –{' '}
                            {recipientQuotaLimit} OTOMATIS DITERIMA) • DI BAWAH GARIS INI ADALAH DAFTAR CADANGAN ▼
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!showAll && (
          <PaginationControls
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        )}
      </div>
    </div>
  );
}
