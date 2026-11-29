import React, { useState, useEffect } from 'react';
import {
  Search,
  Users,
  Calendar,
  CheckCircle,
  Clock,
  RefreshCw,
  Eye,
  Edit3,
  X,
  Save,
  ClipboardCheck,
} from 'lucide-react';
import {
  DEFAULT_PANELISTS,
  DEFAULT_INTERVIEW_BLOCKS,
  INTERVIEW_DATES,
} from '../utils/interviewSchedulePreset';
import {
  calculateBuktyScores,
  calculateInterviewEvaluation,
  getPanelistEvaluationState,
  calculateSingleEvaluation,
  isInInterviewPipeline,
} from '../utils/buktyConfig';

export default function AdminInterviewScheduleTab({
  registrations,
  onOpenPanelistModal,
  onViewCandidateDetail,
  onSyncGoogleSheets,
  isSyncing,
  onRefreshRegistrations,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [panelistFilter, setPanelistFilter] = useState('ALL');
  const [progressFilter, setProgressFilter] = useState('ALL'); // 'ALL' | '0' | '1' | '2'
  const [panelistOptions, setPanelistOptions] = useState(() => DEFAULT_PANELISTS);

  useEffect(() => {
    fetch('/api/admin/panelists?public=1', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          setPanelistOptions(json.data);
        }
      })
      .catch(() => {});
  }, [registrations]);

  const [editingCandidate, setEditingCandidate] = useState(null);
  const [editForm, setEditForm] = useState({
    interview_date: '',
    interview_batch: '',
    panelist_1: '',
    panelist_2: '',
  });
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  const panelistLabelMap = {};
  panelistOptions.forEach((p) => {
    panelistLabelMap[p.username] = p.display_name;
  });

  // All candidates in Stage 2 Interview Pipeline
  const pipelineRows = registrations
    .filter((r) => isInInterviewPipeline(r))
    .map((r) => {
      const scores = calculateBuktyScores(r);
      const interviewEval = calculateInterviewEvaluation(r.interview_json);
      const p1Eval = r.panelist_1
        ? calculateSingleEvaluation(getPanelistEvaluationState(r.interview_json, r.panelist_1))
        : null;
      const p2Eval = r.panelist_2
        ? calculateSingleEvaluation(getPanelistEvaluationState(r.interview_json, r.panelist_2))
        : null;

      const assignedPanelistsCount = (r.panelist_1 ? 1 : 0) + (r.panelist_2 ? 1 : 0) || 1;
      const isFullyDone = interviewEval.assessedPanelistsCount >= assignedPanelistsCount;
      const isPartialDone = interviewEval.assessedPanelistsCount > 0 && !isFullyDone;

      return {
        ...r,
        scores,
        interviewEval,
        p1Eval,
        p2Eval,
        assignedPanelistsCount,
        isFullyDone,
        isPartialDone,
      };
    })
    .sort((a, b) => {
      const dateA = a.interview_date || '9999-99-99';
      const dateB = b.interview_date || '9999-99-99';
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      const batchA = a.interview_batch || 'ZZZ';
      const batchB = b.interview_batch || 'ZZZ';
      if (batchA !== batchB) return batchA.localeCompare(batchB);
      return b.scores.score_total - a.scores.score_total;
    });

  // KPI metrics
  const totalPipeline = pipelineRows.length;
  const scheduledCount = pipelineRows.filter((r) => r.panelist_1 || r.panelist_2).length;
  const done2Count = pipelineRows.filter((r) => r.isFullyDone).length;
  const partial1Count = pipelineRows.filter((r) => r.isPartialDone).length;
  const pending0Count = pipelineRows.filter((r) => r.interviewEval.assessedPanelistsCount === 0).length;

  // Filtered list
  const filteredRows = pipelineRows.filter((r) => {
    if (dateFilter !== 'ALL' && (r.interview_date || '') !== dateFilter) return false;
    if (blockFilter !== 'ALL' && (r.interview_batch || '') !== blockFilter) return false;
    if (
      panelistFilter !== 'ALL' &&
      (r.panelist_1 || '') !== panelistFilter &&
      (r.panelist_2 || '') !== panelistFilter
    ) {
      return false;
    }
    if (progressFilter === '0' && r.interviewEval.assessedPanelistsCount !== 0) return false;
    if (progressFilter === '1' && !r.isPartialDone) return false;
    if (progressFilter === '2' && !r.isFullyDone) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.nama || '').toLowerCase().includes(q) ||
      (r.perguruan_tinggi || '').toLowerCase().includes(q) ||
      (r.provinsi || '').toLowerCase().includes(q) ||
      (r.reg_id || '').toLowerCase().includes(q)
    );
  });

  const openEditSchedule = (row) => {
    setEditingCandidate(row);
    setEditForm({
      interview_date: row.interview_date || '2026-11-30',
      interview_batch: row.interview_batch || 'Blok 01',
      panelist_1: row.panelist_1 || 'panelis1',
      panelist_2: row.panelist_2 || 'panelis2',
    });
  };

  const handleSaveCandidateSchedule = async () => {
    if (!editingCandidate) return;
    if (editForm.panelist_1 && editForm.panelist_1 === editForm.panelist_2) {
      alert('Panelis 1 dan Panelis 2 tidak boleh akun yang sama.');
      return;
    }
    setIsSavingSchedule(true);
    try {
      const res = await fetch('/api/admin/panelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_candidate_schedule',
          id: editingCandidate.id,
          ...editForm,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (onRefreshRegistrations) await onRefreshRegistrations();
        setEditingCandidate(null);
      } else {
        alert(`Gagal menyimpan jadwal: ${json.message || 'Error'}`);
      }
    } catch (e) {
      alert(`Error: ${e.message}`);
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const renderPanelistCell = (username, evalObj) => {
    if (!username) {
      return <span className="text-[10px] text-gray-400 italic">Belum diatur</span>;
    }
    const label = panelistLabelMap[username] || username;
    if (!evalObj || !evalObj.isAssessed) {
      return (
        <div className="space-y-0.5">
          <div className="font-black text-[11px] text-[#111827]">{label}</div>
          <span className="inline-block px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-300 text-[9px] font-bold">
            Belum Menilai
          </span>
        </div>
      );
    }
    let pillCls = 'bg-[#FEF9C3] text-amber-800 border-amber-500';
    if (evalObj.recommendationColor === 'green') pillCls = 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]';
    else if (evalObj.recommendationColor === 'red') pillCls = 'bg-red-100 text-red-700 border-red-500';

    return (
      <div className="space-y-0.5">
        <div className="font-black text-[11px] text-[#1D4ED8]">{evalObj.interviewerName || label}</div>
        <div className="flex items-center gap-1 flex-wrap">
          <span className={`px-1.5 py-0.5 rounded border font-mono-code font-black text-[9.5px] ${pillCls}`}>
            {evalObj.totalWeightedScore}/100
          </span>
          {evalObj.isVerificationFailed && (
            <span className="px-1 py-0.5 rounded bg-red-600 text-white text-[8px] font-black">GUGUR VERIF</span>
          )}
        </div>
        {evalObj.notes && (
          <div className="text-[9px] text-gray-500 truncate max-w-[160px]" title={evalObj.notes}>
            “{evalObj.notes}”
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold text-gray-500 uppercase">Peserta Wawancara</p>
            <h3 className="text-2xl font-black text-[#1D4ED8] font-heading mt-0.5">{totalPipeline}</h3>
            <p className="text-[10px] font-bold text-gray-500 mt-0.5">{scheduledCount} sudah terjadwal panelis</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold text-gray-500 uppercase">Selesai (2/2 Panelis)</p>
            <h3 className="text-2xl font-black text-[#15803D] font-heading mt-0.5">{done2Count}</h3>
            <p className="text-[10px] font-bold text-gray-500 mt-0.5">Nilai rata-rata lengkap</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold text-gray-500 uppercase">Sebagian (1/2 Panelis)</p>
            <h3 className="text-2xl font-black text-amber-600 font-heading mt-0.5">{partial1Count}</h3>
            <p className="text-[10px] font-bold text-gray-500 mt-0.5">Menunggu 1 panelis lagi</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF9C3] text-amber-700 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold text-gray-500 uppercase">Belum Dinilai (0/2)</p>
            <h3 className="text-2xl font-black text-[#111827] font-heading mt-0.5">{pending0Count}</h3>
            <p className="text-[10px] font-bold text-gray-500 mt-0.5">Menunggu sesi wawancara</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-700 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Action Bar */}
      <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] space-y-3">
        <div className="flex flex-col xl:flex-row gap-3 items-stretch xl:items-center justify-between">
          {/* Date Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { value: 'ALL', label: `Semua Hari (${totalPipeline})` },
              ...INTERVIEW_DATES.map((d) => ({
                value: d.value,
                label: `${d.shortLabel} (${pipelineRows.filter((r) => r.interview_date === d.value).length})`,
              })),
            ].map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setDateFilter(item.value)}
                className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer transition-all ${
                  dateFilter === item.value
                    ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                    : 'bg-[#FFFDF5] text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenPanelistModal}
              className="px-3.5 py-2 bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[#FFD60A]" />
              <span>Kelola {panelistOptions.length} Panelis &amp; 10 Blok</span>
            </button>

            <button
              type="button"
              onClick={onSyncGoogleSheets}
              disabled={isSyncing}
              className="px-3 py-2 bg-[#FFD60A] hover:bg-[#1D4ED8] text-[#111827] hover:text-white border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sync...' : 'Sync Sheets'}</span>
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="pt-2.5 border-t-2 border-dashed border-[#111827]/15 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              placeholder="Cari nama / kampus / reg..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="form-input pl-9 pr-3 py-1.5 text-xs font-bold"
            />
          </div>

          <select
            value={blockFilter}
            onChange={(e) => setBlockFilter(e.target.value)}
            className="bg-[#EFF6FF] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
          >
            <option value="ALL">Semua Blok (1–10)</option>
            {DEFAULT_INTERVIEW_BLOCKS.map((b) => (
              <option key={b.batch} value={b.batch}>
                {b.batch} — {b.date_label}
              </option>
            ))}
          </select>

          <select
            value={panelistFilter}
            onChange={(e) => setPanelistFilter(e.target.value)}
            className="bg-[#FEF9C3] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
          >
            <option value="ALL">Semua Panelis ({panelistOptions.length})</option>
            {panelistOptions.map((p) => (
              <option key={p.username} value={p.username}>
                {p.display_name} ({p.username})
              </option>
            ))}
          </select>

          <select
            value={progressFilter}
            onChange={(e) => setProgressFilter(e.target.value)}
            className="bg-white border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
          >
            <option value="ALL">Semua Progres</option>
            <option value="0">0/2 Belum Dinilai</option>
            <option value="1">1/2 Baru 1 Panelis</option>
            <option value="2">2/2 Selesai Dinilai</option>
          </select>

          <span className="text-[11px] font-extrabold text-gray-500 ml-auto">
            Menampilkan <strong>{filteredRows.length}</strong> dari {totalPipeline} peserta
          </span>
        </div>
      </div>

      {/* Schedule & Panelist Monitoring Table */}
      <div className="bg-white border-[3px] border-[#111827] rounded-2xl overflow-x-auto shadow-[6px_6px_0px_#111827]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#EFF6FF] text-[#111827] font-black uppercase border-b-2 border-[#111827] text-[10px]">
            <tr>
              <th className="p-3 w-10 text-center">No</th>
              <th className="p-3">Tanggal &amp; Blok</th>
              <th className="p-3">Pendaftar &amp; Kampus</th>
              <th className="p-3">Panelis 1</th>
              <th className="p-3">Panelis 2</th>
              <th className="p-3 text-center">Rata-rata &amp; Progres</th>
              <th className="p-3 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 font-semibold text-[#111827]">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-8 text-center text-gray-500 font-bold">
                  Tidak ada jadwal wawancara yang cocok dengan filter saat ini.
                </td>
              </tr>
            ) : (
              filteredRows.map((row, idx) => {
                const dateObj = INTERVIEW_DATES.find((d) => d.value === row.interview_date);
                const ev = row.interviewEval;
                let avgBadge = 'bg-gray-100 text-gray-600 border-gray-300';
                if (ev.isAssessed) {
                  if (ev.recommendationColor === 'green') avgBadge = 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]';
                  else if (ev.recommendationColor === 'amber') avgBadge = 'bg-[#FEF9C3] text-amber-800 border-amber-500';
                  else if (ev.recommendationColor === 'red') avgBadge = 'bg-red-100 text-red-700 border-red-500';
                }

                return (
                  <tr key={row.id} className="hover:bg-[#FFFDF5] transition-colors">
                    <td className="p-3 text-center font-mono-code font-black text-gray-400">{idx + 1}</td>
                    <td className="p-3">
                      {dateObj ? (
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A] border border-[#1D4ED8] text-[10px] font-black">
                            {dateObj.label}
                          </span>
                          <div className="text-[10px] font-mono-code font-black text-[#111827] mt-1">
                            {row.interview_batch || '-'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] text-amber-700 font-black bg-[#FEF9C3] px-2 py-0.5 rounded border border-amber-500">
                          Belum Terjadwal
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="font-black uppercase text-xs">{row.nama}</div>
                      <div className="text-[10px] text-gray-600 font-bold">
                        {row.perguruan_tinggi} • {row.provinsi}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono-code text-[9.5px] font-black text-[#1D4ED8]">{row.reg_id}</span>
                        <span className="text-[9px] font-bold text-gray-500">
                          Skor Admin: <strong>{row.scores.score_total}</strong>
                        </span>
                      </div>
                    </td>
                    <td className="p-3">{renderPanelistCell(row.panelist_1, row.p1Eval)}</td>
                    <td className="p-3">{renderPanelistCell(row.panelist_2, row.p2Eval)}</td>
                    <td className="p-3 text-center">
                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg border font-mono-code font-black text-xs ${avgBadge}`}
                        >
                          {ev.isAssessed ? `${ev.totalWeightedScore} / 100` : 'Belum'}
                        </span>
                        <span className="text-[9px] font-black text-gray-600">
                          {ev.assessedPanelistsCount}/{row.assignedPanelistsCount} Panelis
                        </span>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditSchedule(row)}
                          className="p-1.5 bg-white border-2 border-[#111827] hover:bg-[#FFD60A] rounded-lg transition-colors cursor-pointer"
                          title="Ubah Tanggal / Panelis Kandidat Ini"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewCandidateDetail(row)}
                          className="p-1.5 bg-white border-2 border-[#111827] hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer"
                          title="Lihat Detail & Berkas Pendaftar"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Inline Modal: Edit Single Candidate Schedule & Panelists */}
      {editingCandidate && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border-[3px] border-[#111827] w-full max-w-md rounded-3xl p-5 shadow-[8px_8px_0px_#111827] space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[#111827] pb-2.5">
              <div>
                <span className="text-[10px] font-black text-[#1D4ED8] uppercase">UBAH JADWAL &amp; PANELIS</span>
                <h4 className="font-black text-sm uppercase">{editingCandidate.nama}</h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingCandidate(null)}
                className="p-1.5 bg-[#EFF6FF] border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="form-label text-xs">Tanggal Wawancara</label>
                <select
                  value={editForm.interview_date}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, interview_date: e.target.value }))}
                  className="form-input text-xs font-bold bg-white"
                >
                  {INTERVIEW_DATES.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="form-label text-xs">Blok Sesi</label>
                <select
                  value={editForm.interview_batch}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, interview_batch: e.target.value }))}
                  className="form-input text-xs font-bold bg-white"
                >
                  {DEFAULT_INTERVIEW_BLOCKS.map((b) => (
                    <option key={b.batch} value={b.batch}>
                      {b.batch} ({b.date_label})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="form-label text-xs">Panelis Utama</label>
                  <select
                    value={editForm.panelist_1 || ''}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, panelist_1: e.target.value }))}
                    className="form-input text-xs font-bold bg-white"
                  >
                    <option value="">— Belum Diatur (Kosong) —</option>
                    {panelistOptions.map((p) => (
                      <option key={p.username} value={p.username}>
                        {p.display_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label text-xs">Co-Panelis (Opsional)</label>
                  <select
                    value={editForm.panelist_2 || ''}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, panelist_2: e.target.value }))}
                    className="form-input text-xs font-bold bg-white"
                  >
                    <option value="">— Tidak Ada (1 Panelis) —</option>
                    {panelistOptions.map((p) => (
                      <option key={p.username} value={p.username}>
                        {p.display_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t-2 border-[#111827]/15">
              <button
                type="button"
                onClick={() => setEditingCandidate(null)}
                className="btn-secondary py-2 px-3.5 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSavingSchedule}
                onClick={handleSaveCandidateSchedule}
                className="btn-primary py-2 px-4 text-xs disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5 text-[#FFD60A]" />
                <span>{isSavingSchedule ? 'Menyimpan...' : 'Simpan Jadwal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
