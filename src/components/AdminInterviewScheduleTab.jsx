import React, { useState, useEffect, useMemo, useId } from 'react';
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
  KeyRound,
} from 'lucide-react';
import {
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
import { authApi, panelistsApi } from '../services/apiClient';
import PaginationControls from './ui/PaginationControls';
import { useToast } from './ui/ToastProvider';

const SCHEDULE_PAGE_SIZE = 20;

export default function AdminInterviewScheduleTab({
  registrations,
  onOpenPanelistModal,
  onViewCandidateDetail,
  onRefreshRegistrations,
}) {
  const toast = useToast();
  const editTitleId = useId();

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [blockFilter, setBlockFilter] = useState('ALL');
  const [panelistFilter, setPanelistFilter] = useState('ALL');
  const [progressFilter, setProgressFilter] = useState('ALL'); // 'ALL' | '0' | '1' | '2'
  const [currentPage, setCurrentPage] = useState(1);

  const [panelistOptions, setPanelistOptions] = useState([]);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [editForm, setEditForm] = useState({
    interview_date: '',
    interview_batch: '',
    panelist_1: '',
    panelist_2: '',
  });
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .listPublicPanelists()
      .then((json) => {
        if (active && Array.isArray(json?.data)) {
          setPanelistOptions(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [registrations]);

  useEffect(() => {
    if (!editingCandidate) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isSavingSchedule) {
        setEditingCandidate(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingCandidate, isSavingSchedule]);

  const panelistLabelMap = useMemo(() => {
    const map = {};
    panelistOptions.forEach((p) => {
      map[p.username] = p.display_name;
    });
    return map;
  }, [panelistOptions]);

  const dateMetaMap = useMemo(() => {
    const map = {};
    INTERVIEW_DATES.forEach((d) => {
      map[d.value] = d;
    });
    return map;
  }, []);

  const pipelineRows = useMemo(() => {
    return (registrations || [])
      .filter((r) => isInInterviewPipeline(r))
      .map((r) => {
        const scores = calculateBuktyScores(r);
        const interviewEval = calculateInterviewEvaluation(r.interview_json);

        const p1 = (r.panelist_1 || '').trim().toLowerCase();
        const p2 = (r.panelist_2 || '').trim().toLowerCase();

        const p1Eval = p1
          ? calculateSingleEvaluation(getPanelistEvaluationState(r.interview_json, p1))
          : null;
        const p2Eval = p2
          ? calculateSingleEvaluation(getPanelistEvaluationState(r.interview_json, p2))
          : null;

        let assessedSlots = 0;
        if (p1Eval?.isAssessed) assessedSlots += 1;
        if (p2Eval?.isAssessed) assessedSlots += 1;
        if (assessedSlots === 0 && interviewEval.assessedPanelistsCount > 0) {
          assessedSlots = interviewEval.assessedPanelistsCount;
        }

        return {
          ...r,
          ...scores,
          interviewEval,
          p1Eval,
          p2Eval,
          assessedSlots,
        };
      })
      .sort((a, b) => {
        const dateA = a.interview_date || '9999-99-99';
        const dateB = b.interview_date || '9999-99-99';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        const batchA = a.interview_batch || 'ZZZ';
        const batchB = b.interview_batch || 'ZZZ';
        if (batchA !== batchB) return batchA.localeCompare(batchB);
        if (b.score_total !== a.score_total) return b.score_total - a.score_total;
        return a.id - b.id;
      });
  }, [registrations]);

  const stats = useMemo(() => {
    let scheduled = 0;
    let complete2 = 0;
    let partial1 = 0;
    let none0 = 0;
    for (const r of pipelineRows) {
      if (r.interview_date) scheduled += 1;
      if (r.assessedSlots >= 2) complete2 += 1;
      else if (r.assessedSlots === 1) partial1 += 1;
      else none0 += 1;
    }
    return {
      total: pipelineRows.length,
      scheduled,
      unscheduled: pipelineRows.length - scheduled,
      complete2,
      partial1,
      none0,
    };
  }, [pipelineRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pipelineRows.filter((item) => {
      if (dateFilter !== 'ALL' && (item.interview_date || '') !== dateFilter) return false;
      if (blockFilter !== 'ALL' && (item.interview_batch || '') !== blockFilter) return false;
      if (panelistFilter !== 'ALL') {
        const p1 = (item.panelist_1 || '').toLowerCase();
        const p2 = (item.panelist_2 || '').toLowerCase();
        if (p1 !== panelistFilter && p2 !== panelistFilter) return false;
      }
      if (progressFilter === '0' && item.assessedSlots !== 0) return false;
      if (progressFilter === '1' && item.assessedSlots !== 1) return false;
      if (progressFilter === '2' && item.assessedSlots < 2) return false;

      if (!q) return true;
      return (
        String(item.nama || '').toLowerCase().includes(q) ||
        String(item.nim || '').toLowerCase().includes(q) ||
        String(item.perguruan_tinggi || '').toLowerCase().includes(q) ||
        String(item.reg_id || '').toLowerCase().includes(q) ||
        String(item.provinsi || '').toLowerCase().includes(q)
      );
    });
  }, [pipelineRows, dateFilter, blockFilter, panelistFilter, progressFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / SCHEDULE_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * SCHEDULE_PAGE_SIZE, safePage * SCHEDULE_PAGE_SIZE),
    [filteredRows, safePage]
  );

  const openEditModal = (candidate) => {
    setEditingCandidate(candidate);
    setEditForm({
      interview_date: candidate.interview_date || '',
      interview_batch: candidate.interview_batch || '',
      panelist_1: candidate.panelist_1 || '',
      panelist_2: candidate.panelist_2 || '',
    });
  };

  const handleSaveCandidateSchedule = async (e) => {
    e.preventDefault();
    if (!editingCandidate) return;
    if (
      editForm.panelist_1 &&
      editForm.panelist_2 &&
      editForm.panelist_1 === editForm.panelist_2
    ) {
      toast.warning('Panelis 1 dan Panelis 2 tidak boleh orang yang sama.');
      return;
    }

    setIsSavingSchedule(true);
    try {
      const res = await panelistsApi.updateCandidateSchedule({
        id: editingCandidate.id,
        interview_date: editForm.interview_date,
        interview_batch: editForm.interview_batch,
        panelist_1: editForm.panelist_1,
        panelist_2: editForm.panelist_2,
      });
      toast.success(res?.message || `Jadwal wawancara ${editingCandidate.nama} berhasil disimpan.`);
      setEditingCandidate(null);
      await onRefreshRegistrations?.();
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan jadwal wawancara pendaftar.');
    } finally {
      setIsSavingSchedule(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Masuk Pipeline Wawancara</p>
            <h3 className="text-2xl font-black text-[#111827] font-heading mt-0.5">{stats.total}</h3>
            <p className="text-[11px] font-bold text-[#1D4ED8] mt-0.5">
              Terjadwal: {stats.scheduled} • Belum: {stats.unscheduled}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Selesai 2/2 Panelis</p>
            <h3 className="text-2xl font-black text-[#15803D] font-heading mt-0.5">{stats.complete2}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Nilai lengkap masuk</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Baru 1 Panelis Menilai</p>
            <h3 className="text-2xl font-black text-amber-700 font-heading mt-0.5">{stats.partial1}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Menunggu panelis pasangan</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF9C3] text-amber-800 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Belum Diwawancara</p>
            <h3 className="text-2xl font-black text-gray-700 font-heading mt-0.5">{stats.none0}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">0 nilai tercatat</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-700 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="bg-white border-[3px] border-[#111827] p-4 rounded-3xl shadow-[4px_4px_0px_#111827] space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-gray-600" />
            <input
              type="text"
              aria-label="Cari kandidat wawancara"
              placeholder="Cari nama, NIM, kampus, no. reg..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="form-input pl-9 pr-3 py-1.5 text-xs font-bold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter tanggal wawancara"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-[#EFF6FF] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              <option value="ALL">Semua Tanggal</option>
              {INTERVIEW_DATES.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter blok wawancara"
              value={blockFilter}
              onChange={(e) => {
                setBlockFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              <option value="ALL">Semua Blok</option>
              {DEFAULT_INTERVIEW_BLOCKS.map((b) => (
                <option key={b.batch} value={b.batch}>
                  {b.batch} ({b.range_label})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter panelis wawancara"
              value={panelistFilter}
              onChange={(e) => {
                setPanelistFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-[#FEF9C3] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              <option value="ALL">Semua Panelis</option>
              {panelistOptions.map((p) => (
                <option key={p.username} value={p.username.toLowerCase()}>
                  {p.display_name} ({p.username})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter progres penilaian"
              value={progressFilter}
              onChange={(e) => {
                setProgressFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-white border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              <option value="ALL">Semua Progres</option>
              <option value="0">Belum Dinilai (0)</option>
              <option value="1">Baru 1 Panelis</option>
              <option value="2">Lengkap (2 Panelis)</option>
            </select>

            <button
              type="button"
              onClick={onOpenPanelistModal}
              className="btn-yellow min-h-[38px] py-1.5 px-3 text-xs"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Atur Blok &amp; Panelis</span>
            </button>

            <button
              type="button"
              onClick={() => onRefreshRegistrations?.()}
              aria-label="Muat ulang jadwal wawancara"
              className="min-w-[38px] min-h-[38px] p-2 bg-white border-2 border-[#111827] rounded-xl hover:bg-[#EFF6FF] cursor-pointer flex items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table with Pagination */}
      <div className="bg-white border-[3px] border-[#111827] rounded-3xl overflow-hidden shadow-[6px_6px_0px_#111827]">
        <div className="bg-[#EFF6FF] px-4 py-2.5 border-b-2 border-[#111827] flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-[#1D4ED8]" />
            <span>Daftar Peserta Jadwal Wawancara ({filteredRows.length} Kandidat)</span>
          </span>
          <span className="text-[11px] font-bold text-gray-600">
            Halaman {safePage} / {totalPages}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FFFDF5] border-b-2 border-[#111827] text-[10px] font-black uppercase">
              <tr>
                <th className="p-3.5">No. Reg &amp; Tanggal</th>
                <th className="p-3.5">Kandidat &amp; Kampus</th>
                <th className="p-3.5">Blok</th>
                <th className="p-3.5">Panelis 1</th>
                <th className="p-3.5">Panelis 2</th>
                <th className="p-3.5 text-center">Progres &amp; Nilai</th>
                <th className="p-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-semibold text-[#111827]">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-gray-600 font-bold">
                    Belum ada peserta yang cocok di jadwal wawancara ini.
                  </td>
                </tr>
              ) : (
                pagedRows.map((item) => {
                  const dMeta = dateMetaMap[item.interview_date];
                  const p1Label = panelistLabelMap[item.panelist_1] || item.panelist_1 || '-';
                  const p2Label = panelistLabelMap[item.panelist_2] || item.panelist_2 || '-';
                  return (
                    <tr key={item.id} className="hover:bg-[#FFFDF5]">
                      <td className="p-3.5">
                        <div className="font-mono-code font-black text-[#1D4ED8] text-[11px]">
                          {item.reg_id}
                        </div>
                        <div className="text-[11px] font-bold text-gray-600 mt-0.5">
                          {dMeta ? dMeta.label : item.interview_date || 'Belum Dijadwalkan'}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-black uppercase">{item.nama}</div>
                        <div className="text-[11px] text-gray-600">
                          {item.perguruan_tinggi} • {item.provinsi}
                        </div>
                      </td>
                      <td className="p-3.5">
                        {item.interview_batch ? (
                          <span className="px-2 py-0.5 rounded bg-[#FFD60A] border border-[#111827] text-[10px] font-black">
                            {item.interview_batch}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-600">-</span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-xs">{p1Label}</div>
                        {item.panelist_1 && (
                          <div className="text-[10px] font-mono-code text-gray-600">
                            {item.p1Eval?.isAssessed
                              ? `Nilai: ${item.p1Eval.totalWeightedScore}`
                              : 'Belum nilai'}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-xs">{p2Label}</div>
                        {item.panelist_2 && (
                          <div className="text-[10px] font-mono-code text-gray-600">
                            {item.p2Eval?.isAssessed
                              ? `Nilai: ${item.p2Eval.totalWeightedScore}`
                              : 'Belum nilai'}
                          </div>
                        )}
                      </td>
                      <td className="p-3.5 text-center">
                        {item.interviewEval.isAssessed ? (
                          <div>
                            <span className="inline-block px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#15803D] font-mono-code text-[11px] font-black">
                              {item.interviewEval.totalWeightedScore} • {item.assessedSlots}/2 Panelis
                            </span>
                          </div>
                        ) : (
                          <span className="inline-block px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-300 text-[10px] font-black">
                            Menunggu Wawancara
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="min-w-[36px] min-h-[36px] px-2.5 py-1.5 bg-[#EFF6FF] hover:bg-[#FFD60A] border-2 border-[#111827] rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer"
                            title="Ubah jadwal atau panelis"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Jadwal</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewCandidateDetail?.(item)}
                            aria-label={`Lihat detail ${item.nama}`}
                            className="min-w-[36px] min-h-[36px] p-1.5 bg-white hover:bg-[#FFD60A] border-2 border-[#111827] rounded-lg flex items-center justify-center cursor-pointer"
                            title="Lihat detail & berkas kandidat"
                          >
                            <Eye className="w-4 h-4" />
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

        <PaginationControls
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Edit Schedule Modal */}
      {editingCandidate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={editTitleId}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (!isSavingSchedule) setEditingCandidate(null);
          }}
        >
          <div
            className="bg-white border-[3px] border-[#111827] w-full max-w-md rounded-3xl p-6 shadow-[8px_8px_0px_#111827] space-y-4 text-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b-2 border-[#111827] pb-3">
              <div>
                <span className="text-[10px] font-black text-[#1D4ED8] uppercase">
                  ATUR JADWAL WAWANCARA
                </span>
                <h3 id={editTitleId} className="text-base font-black uppercase">
                  {editingCandidate.nama}
                </h3>
                <p className="text-[11px] font-mono-code text-gray-600">
                  {editingCandidate.reg_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCandidate(null)}
                disabled={isSavingSchedule}
                aria-label="Tutup modal edit jadwal"
                className="min-w-[44px] min-h-[44px] bg-[#EFF6FF] hover:bg-[#FFD60A] border-2 border-[#111827] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCandidateSchedule} className="space-y-3 text-xs">
              <div>
                <label htmlFor="edit-sched-date" className="form-label text-[11px]">
                  Tanggal Wawancara
                </label>
                <select
                  id="edit-sched-date"
                  value={editForm.interview_date}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, interview_date: e.target.value }))
                  }
                  className="form-input font-bold cursor-pointer"
                >
                  <option value="">— Belum Dijadwalkan —</option>
                  {INTERVIEW_DATES.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="edit-sched-batch" className="form-label text-[11px]">
                  Blok Wawancara
                </label>
                <select
                  id="edit-sched-batch"
                  value={editForm.interview_batch}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, interview_batch: e.target.value }))
                  }
                  className="form-input font-bold cursor-pointer"
                >
                  <option value="">— Tanpa Blok —</option>
                  {DEFAULT_INTERVIEW_BLOCKS.map((b) => (
                    <option key={b.batch} value={b.batch}>
                      {b.batch} ({b.date_label} • {b.range_label})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-sched-p1" className="form-label text-[11px]">
                    Panelis 1
                  </label>
                  <select
                    id="edit-sched-p1"
                    value={editForm.panelist_1}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, panelist_1: e.target.value }))
                    }
                    className="form-input font-bold cursor-pointer"
                  >
                    <option value="">— Kosong —</option>
                    {panelistOptions.map((p) => (
                      <option key={p.username} value={p.username}>
                        {p.display_name} ({p.username})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-sched-p2" className="form-label text-[11px]">
                    Panelis 2
                  </label>
                  <select
                    id="edit-sched-p2"
                    value={editForm.panelist_2}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, panelist_2: e.target.value }))
                    }
                    className="form-input font-bold cursor-pointer"
                  >
                    <option value="">— Kosong —</option>
                    {panelistOptions.map((p) => (
                      <option key={p.username} value={p.username}>
                        {p.display_name} ({p.username})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCandidate(null)}
                  disabled={isSavingSchedule}
                  className="btn-secondary flex-1 min-h-[44px] py-2 text-xs"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingSchedule}
                  className="btn-primary flex-1 min-h-[44px] py-2 text-xs disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingSchedule ? 'Menyimpan...' : 'Simpan Jadwal'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
