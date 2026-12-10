import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  RotateCcw,
  Search,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  INTERVIEW_SCORING_RUBRIC,
  INTERVIEW_VERIFICATION_ITEMS,
  calculateBuktyScores,
  calculateInterviewEvaluation,
  calculateSingleEvaluation,
  checkBuktyEligibility,
  createDefaultInterviewState,
  getPanelistEvaluationState,
  sanitizeExternalUrl,
} from '../../utils/buktyConfig';
import { INTERVIEW_DATES } from '../../utils/interviewSchedulePreset';
import { DOC_LABELS, DOC_ORDER } from './docConstants';
import { useToast } from '../ui/ToastProvider';
import ConfirmModal from '../ui/ConfirmModal';

const SELECTED_RANK_ID_STORAGE_KEY = 'bukty_admin_selected_rank_id';

export default function PanelistInterviewCockpit({
  registrations,
  panelistUsername,
  panelistDisplayName,
  onSaveEvaluation,
  savingStatus,
}) {
  const toast = useToast();
  const [interviewProgressFilter, setInterviewProgressFilter] = useState('ALL');
  const [interviewDateFilter, setInterviewDateFilter] = useState('ALL');
  const [leaderboardSearchQuery, setLeaderboardSearchQuery] = useState('');
  const [selectedLeaderboardItem, setSelectedLeaderboardItem] = useState(null);
  const [activeDocKey, setActiveDocKey] = useState(null);
  const [middlePanelMode, setMiddlePanelMode] = useState('detail');
  const [interviewSectionTab, setInterviewSectionTab] = useState('bagian1');
  const [interviewForm, setInterviewForm] = useState(() => createDefaultInterviewState());
  const [leaderboardComment, setLeaderboardComment] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const assignedAll = useMemo(() => {
    const uname = (panelistUsername || '').toLowerCase();
    const baseList = registrations.filter(
      (r) =>
        (r.panelist_1 || '').toLowerCase() === uname ||
        (r.panelist_2 || '').toLowerCase() === uname
    );
    const scored = baseList.map((r) => {
      const personalState = getPanelistEvaluationState(r.interview_json, uname);
      return {
        ...r,
        ...calculateBuktyScores(r),
        eligibility: checkBuktyEligibility(r),
        interviewEval: calculateInterviewEvaluation(r.interview_json),
        personalEval: calculateSingleEvaluation(personalState),
      };
    });

    return scored.sort((a, b) => {
      const dA = a.interview_date || '9999-99-99';
      const dB = b.interview_date || '9999-99-99';
      if (dA !== dB) return dA.localeCompare(dB);
      if (b.score_total !== a.score_total) return b.score_total - a.score_total;
      return a.id - b.id;
    });
  }, [registrations, panelistUsername]);

  const filteredCandidates = useMemo(() => {
    let list = assignedAll;
    if (interviewDateFilter !== 'ALL') {
      list = list.filter((x) => (x.interview_date || '') === interviewDateFilter);
    }
    if (interviewProgressFilter === 'UNASSESSED') {
      list = list.filter((x) => !x.personalEval?.isAssessed);
    } else if (interviewProgressFilter === 'ASSESSED') {
      list = list.filter((x) => Boolean(x.personalEval?.isAssessed));
    }
    const q = leaderboardSearchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (x) =>
        (x.nama || '').toLowerCase().includes(q) ||
        (x.nim || '').toLowerCase().includes(q) ||
        (x.perguruan_tinggi || '').toLowerCase().includes(q) ||
        (x.provinsi || '').toLowerCase().includes(q) ||
        (x.reg_id || '').toLowerCase().includes(q)
    );
  }, [assignedAll, interviewDateFilter, interviewProgressFilter, leaderboardSearchQuery]);

  const selectCandidate = (item) => {
    setSelectedLeaderboardItem(item);
    const personalState = getPanelistEvaluationState(item.interview_json, panelistUsername);
    setInterviewForm(personalState);
    setLeaderboardComment(personalState.notes || '');
    try {
      if (item?.id) localStorage.setItem(SELECTED_RANK_ID_STORAGE_KEY, String(item.id));
    } catch {
      // Ignore storage error
    }

    try {
      if (item.uploaded_files_json) {
        const parsed = JSON.parse(item.uploaded_files_json);
        const keys = Object.keys(parsed).sort((a, b) => {
          const idxA = DOC_ORDER.indexOf(a);
          const idxB = DOC_ORDER.indexOf(b);
          if (idxA === -1 && idxB === -1) return a.localeCompare(b);
          if (idxA === -1) return 1;
          if (idxB === -1) return -1;
          return idxA - idxB;
        });
        if (keys.length > 0) {
          const firstValidKey = keys.find((k) => {
            const f = parsed[k];
            const url = f?.fileUrl || (f?.fileName ? `/api/files/${f.fileName}` : null);
            return url && url !== '#';
          });
          setActiveDocKey(firstValidKey || keys[0]);
          return;
        }
      }
    } catch {
      // Ignore invalid JSON
    }
    setActiveDocKey(null);
  };

  useEffect(() => {
    if (filteredCandidates.length > 0) {
      const stillExists =
        selectedLeaderboardItem && filteredCandidates.some((x) => x.id === selectedLeaderboardItem.id);
      if (!stillExists) {
        let targetCandidate = filteredCandidates[0];
        try {
          const savedId = localStorage.getItem(SELECTED_RANK_ID_STORAGE_KEY);
          if (savedId) {
            const foundSaved = filteredCandidates.find((x) => String(x.id) === String(savedId));
            if (foundSaved) targetCandidate = foundSaved;
          }
        } catch {
          // Ignore storage error
        }
        selectCandidate(targetCandidate);
      } else {
        const current = filteredCandidates.find((x) => x.id === selectedLeaderboardItem.id);
        if (current) {
          const personalState = getPanelistEvaluationState(current.interview_json, panelistUsername);
          setInterviewForm(personalState);
          setLeaderboardComment(personalState.notes || '');
        }
      }
    } else {
      setSelectedLeaderboardItem(null);
      setActiveDocKey(null);
    }
  }, [filteredCandidates, panelistUsername]);

  const handleSetVerificationItem = (key, value) => {
    setInterviewForm((prev) => ({
      ...prev,
      verifications: {
        ...prev.verifications,
        [key]: prev.verifications[key] === value ? null : value,
      },
    }));
  };

  const handleMarkAllVerificationPass = () => {
    const allPass = {};
    INTERVIEW_VERIFICATION_ITEMS.forEach((item) => {
      allPass[item.key] = 'pass';
    });
    setInterviewForm((prev) => ({
      ...prev,
      verifications: allPass,
    }));
  };

  const handleSetIndicatorScore = (key, scoreVal) => {
    setInterviewForm((prev) => ({
      ...prev,
      scores: {
        ...prev.scores,
        [key]: prev.scores[key] === scoreVal ? 0 : scoreVal,
      },
    }));
  };

  const handleSaveCurrentInterview = async () => {
    if (!selectedLeaderboardItem) return false;
    return onSaveEvaluation(selectedLeaderboardItem.id, leaderboardComment, interviewForm);
  };

  const handleSaveAndNext = async () => {
    if (!selectedLeaderboardItem) return;
    const ok = await handleSaveCurrentInterview();
    if (!ok) return;

    const currentIndex = filteredCandidates.findIndex((x) => x.id === selectedLeaderboardItem.id);
    if (currentIndex !== -1 && currentIndex < filteredCandidates.length - 1) {
      selectCandidate(filteredCandidates[currentIndex + 1]);
    } else {
      toast.info('Selesai! Ini adalah kandidat terakhir di daftar wawancara Anda.');
    }
  };

  const assessedCount = assignedAll.filter((x) => x.personalEval?.isAssessed).length;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_minmax(0,1.35fr)] xl:grid-cols-[310px_minmax(0,1fr)_minmax(0,1.4fr)] gap-4 items-stretch">
        {/* COLUMN 1 (LEFT): Candidate List */}
        <div className="min-w-0">
          <div className="bg-white border-[3px] border-[#111827] p-3 rounded-3xl shadow-[4px_4px_0px_#111827] flex flex-col lg:h-[calc(100vh-62px)]">
            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap shrink-0">
              <h4 className="font-black text-xs sm:text-sm flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#1D4ED8]" />
                <span>Jadwal Saya ({filteredCandidates.length})</span>
              </h4>
            </div>

            <div className="mb-2 bg-[#DCFCE7] border border-[#15803D] px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold text-[#14532D] shrink-0">
              Akun <strong>{panelistDisplayName}</strong> • Fokus pendaftar terjadwal ({assessedCount}/{assignedAll.length}{' '}
              selesai)
            </div>

            {/* Date Filter Pills */}
            <div className="grid grid-cols-4 gap-1 mb-1.5 shrink-0">
              {[
                { value: 'ALL', shortLabel: 'Semua' },
                ...INTERVIEW_DATES.map((d) => ({ value: d.value, shortLabel: d.shortLabel })),
              ].map((df) => (
                <button
                  key={df.value}
                  type="button"
                  onClick={() => setInterviewDateFilter(df.value)}
                  className={`py-1.5 px-1 rounded-lg border text-[10px] font-black cursor-pointer transition-all truncate ${
                    interviewDateFilter === df.value
                      ? 'bg-[#FFD60A] text-[#111827] border-[#111827] shadow-[1.5px_1.5px_0px_#111827]'
                      : 'bg-white text-gray-700 border-[#111827]/30 hover:bg-[#EFF6FF]'
                  }`}
                >
                  {df.shortLabel}
                </button>
              ))}
            </div>

            {/* Progress Filter Pills */}
            <div className="grid grid-cols-3 gap-1 mb-2 shrink-0">
              {[
                { key: 'ALL', label: 'Semua' },
                { key: 'UNASSESSED', label: 'Belum WWC' },
                { key: 'ASSESSED', label: 'Sudah WWC' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setInterviewProgressFilter(f.key)}
                  className={`py-1.5 px-1.5 rounded-lg border text-[10px] font-black cursor-pointer transition-all ${
                    interviewProgressFilter === f.key
                      ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[1.5px_1.5px_0px_#111827]'
                      : 'bg-[#FFFDF5] text-[#111827] border-[#111827]/30 hover:bg-[#EFF6FF]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative mb-2 shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-600" />
              <input
                type="text"
                aria-label="Cari kandidat wawancara"
                placeholder="Cari nama / kampus / reg..."
                value={leaderboardSearchQuery}
                onChange={(e) => setLeaderboardSearchQuery(e.target.value)}
                className="form-input pl-8 pr-3 py-1.5 text-xs font-bold"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[520px] lg:max-h-none">
              {filteredCandidates.length === 0 ? (
                <div className="p-6 text-center text-gray-600 font-bold text-xs space-y-3">
                  <p>
                    {assignedAll.length === 0
                      ? 'Belum ada pendaftar yang dijadwalkan untuk akun panelis Anda. Hubungi Admin Utama.'
                      : 'Tidak ada pendaftar pada filter tanggal/status ini.'}
                  </p>
                </div>
              ) : (
                filteredCandidates.map((item, index) => {
                  const isSelected = selectedLeaderboardItem && selectedLeaderboardItem.id === item.id;
                  const itemInterviewEval = item.personalEval;
                  const badgeStyle = itemInterviewEval.isAssessed
                    ? 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]'
                    : 'bg-[#FEF9C3] text-amber-900 border-amber-600';
                  const badgeText = itemInterviewEval.isAssessed ? 'Dinilai' : 'Belum';

                  let interviewPillStyle = 'bg-gray-100 text-gray-700 border-gray-400';
                  if (itemInterviewEval.recommendationColor === 'green') {
                    interviewPillStyle = 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]';
                  } else if (itemInterviewEval.recommendationColor === 'amber') {
                    interviewPillStyle = 'bg-[#FEF9C3] text-amber-900 border-amber-600';
                  } else if (itemInterviewEval.recommendationColor === 'red') {
                    interviewPillStyle = 'bg-red-100 text-red-700 border-red-500';
                  }

                  const dateMeta = INTERVIEW_DATES.find((d) => d.value === item.interview_date);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectCandidate(item)}
                      className={`w-full text-left p-2.5 rounded-2xl border-2 cursor-pointer transition-all shadow-[2px_2px_0px_#111827] ${
                        isSelected ? 'bg-[#EFF6FF] border-[#1D4ED8]' : 'bg-white border-[#111827]/40 hover:bg-[#FFFDF5]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-lg bg-[#FFD60A] text-[#111827] font-mono-code font-black border-2 border-[#111827] flex items-center justify-center text-[10px] shrink-0">
                            {index + 1}
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-black text-[11px] uppercase truncate">{item.nama}</h4>
                            <p className="text-[10px] text-gray-600 font-bold truncate">
                              {item.perguruan_tinggi} • {item.provinsi}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-[11px] font-black font-mono-code text-[#111827]" title="Skor Prioritas BUKTY">
                            {item.score_total}
                          </div>
                          <span className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-black ${badgeStyle}`}>
                            {badgeText}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-1 mt-1 pt-1 border-t border-gray-200/70 flex-wrap">
                        <div className="flex items-center gap-1 min-w-0 flex-wrap">
                          {dateMeta ? (
                            <span className="text-[9px] font-black px-1 py-0.5 bg-[#DBEAFE] text-[#1E3A8A] border border-[#1D4ED8] rounded">
                              {dateMeta.shortLabel} • {item.interview_batch || ''}
                            </span>
                          ) : (
                            <span className="text-[9px] font-black text-[#1D4ED8] font-mono-code">{item.reg_id}</span>
                          )}
                        </div>
                        {itemInterviewEval.isAssessed && (
                          <span
                            className={`text-[9px] font-black px-1.5 py-0.5 rounded border font-mono-code shrink-0 ${interviewPillStyle}`}
                            title={itemInterviewEval.recommendationDesc}
                          >
                            WWC: {itemInterviewEval.totalWeightedScore} •{' '}
                            {itemInterviewEval.recommendation === 'DIREKOMENDASIKAN'
                              ? 'REKOM'
                              : itemInterviewEval.recommendation === 'CADANGAN'
                              ? 'CADANGAN'
                              : itemInterviewEval.recommendation === 'TIDAK DIREKOMENDASIKAN'
                              ? 'TDK REKOM'
                              : 'PROSES'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* COLUMN 2 (MIDDLE): Candidate Detail & Document Previewer */}
        <div className="min-w-0">
          {selectedLeaderboardItem ? (
            (() => {
              let uploadedFiles = {};
              try {
                if (selectedLeaderboardItem.uploaded_files_json) {
                  uploadedFiles = JSON.parse(selectedLeaderboardItem.uploaded_files_json);
                }
              } catch {
                uploadedFiles = {};
              }

              const fileKeys = Object.keys(uploadedFiles).sort((a, b) => {
                const idxA = DOC_ORDER.indexOf(a);
                const idxB = DOC_ORDER.indexOf(b);
                if (idxA === -1 && idxB === -1) return a.localeCompare(b);
                if (idxA === -1) return 1;
                if (idxB === -1) return -1;
                return idxA - idxB;
              });

              const fileObj = activeDocKey ? uploadedFiles[activeDocKey] : null;
              const rawFileUrl = fileObj
                ? fileObj.fileUrl || (fileObj.fileName ? `/api/files/${fileObj.fileName}` : null)
                : null;
              const fileUrl = sanitizeExternalUrl(rawFileUrl, { allowRelativeFiles: true });
              const hasValidUrl = Boolean(fileUrl);
              const checkName = fileObj?.fileName || fileObj?.name || '';
              const isImage = /\.(jpe?g|png|webp|gif)$/i.test(checkName);
              const isVideo = /\.(mp4|webm|mov)$/i.test(checkName);
              const isWordDoc = /\.(docx?|rtf)$/i.test(checkName);

              return (
                <div className="bg-white border-[3px] border-[#111827] rounded-3xl shadow-[4px_4px_0px_#111827] overflow-hidden flex flex-col lg:h-[calc(100vh-62px)]">
                  <div className="bg-[#1D4ED8] text-white border-b-2 border-[#111827] px-3.5 py-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-[#FFD60A] font-mono-code text-[11px]">
                            {selectedLeaderboardItem.reg_id}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#FFD60A] text-[#111827] text-[10px] font-black">
                            {selectedLeaderboardItem.status_yatim || '-'}
                          </span>
                        </div>
                        <h3 className="font-black text-sm uppercase mt-0.5 truncate !text-white">
                          {selectedLeaderboardItem.nama}
                        </h3>
                        <p className="text-[11px] font-bold text-blue-100 truncate">
                          {selectedLeaderboardItem.perguruan_tinggi} ({selectedLeaderboardItem.jenis_pt || 'PTN'}) •{' '}
                          {selectedLeaderboardItem.provinsi}
                        </p>
                      </div>

                      <div className="flex bg-[#1E3A8A] p-1 rounded-xl border border-[#111827] shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => setMiddlePanelMode('detail')}
                          className={`py-1.5 px-2.5 rounded-lg font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer transition-all ${
                            middlePanelMode === 'detail'
                              ? 'bg-[#FFD60A] text-[#111827] shadow-[1px_1px_0px_#111827]'
                              : 'text-blue-100 hover:text-white'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>Detail</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMiddlePanelMode('docs')}
                          className={`py-1.5 px-2.5 rounded-lg font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer transition-all ${
                            middlePanelMode === 'docs'
                              ? 'bg-[#FFD60A] text-[#111827] shadow-[1px_1px_0px_#111827]'
                              : 'text-blue-100 hover:text-white'
                          }`}
                        >
                          <FileText className="w-3 h-3" />
                          <span>Berkas ({fileKeys.length})</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Document Selector Strip */}
                  <div className="bg-[#FFFDF5] border-b-2 border-[#111827] px-3 py-1.5 shrink-0">
                    <div className="flex flex-wrap gap-1 items-center">
                      <span className="text-[10px] font-black uppercase text-gray-600 mr-1">Berkas:</span>
                      {fileKeys.length === 0 ? (
                        <span className="text-[11px] text-gray-600 font-bold">Tidak ada berkas diunggah.</span>
                      ) : (
                        fileKeys.map((k) => {
                          const itemFile = uploadedFiles[k];
                          const itemUrl = itemFile?.fileUrl || (itemFile?.fileName ? `/api/files/${itemFile.fileName}` : null);
                          const isMissing = !itemUrl || itemUrl === '#';
                          return (
                            <button
                              key={k}
                              type="button"
                              onClick={() => {
                                setActiveDocKey(k);
                                setMiddlePanelMode('docs');
                              }}
                              className={`px-1.5 py-0.5 border rounded-md font-black text-[10px] uppercase cursor-pointer transition-colors flex items-center gap-0.5 ${
                                middlePanelMode === 'docs' && activeDocKey === k
                                  ? isMissing
                                    ? 'bg-red-600 text-white border-[#111827]'
                                    : 'bg-[#1D4ED8] text-white border-[#111827]'
                                  : isMissing
                                  ? 'bg-red-50 text-red-700 border-red-500 hover:bg-red-100'
                                  : 'bg-white hover:bg-[#FEF9C3] text-[#111827] border-[#111827]'
                              }`}
                            >
                              <span>{DOC_LABELS[k] || k}</span>
                              {isMissing && <span>⚠️</span>}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {middlePanelMode === 'detail' ? (
                    <div className="p-3 overflow-y-auto space-y-2.5 flex-grow text-xs">
                      {!selectedLeaderboardItem.eligibility.isQualified && (
                        <div className="bg-red-50 border-2 border-red-500 p-2 rounded-xl text-[11px] font-bold text-red-700">
                          <strong>Catatan Auto-Screening (TMS):</strong>{' '}
                          {selectedLeaderboardItem.eligibility.flags.join(' • ')}
                        </div>
                      )}

                      <div className="bg-[#EFF6FF] p-2.5 rounded-2xl border-2 border-[#111827] text-[11px]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-black text-[#1D4ED8] uppercase">Skor Prioritas BUKTY (35/45/20)</span>
                          <span className="font-mono-code font-black text-xs text-[#1D4ED8]">
                            Total: {selectedLeaderboardItem.score_total} / 100
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center font-bold">
                          <div className="bg-white border border-[#111827]/20 rounded-lg py-1 px-1.5">
                            <span className="text-[10px] text-gray-600 block">Yatim (35%)</span>
                            <span className="font-mono-code font-black">
                              {(selectedLeaderboardItem.score_yatim * 0.35).toFixed(1)}
                            </span>
                          </div>
                          <div className="bg-white border border-[#111827]/20 rounded-lg py-1 px-1.5">
                            <span className="text-[10px] text-gray-600 block">Rasio UKT (45%)</span>
                            <span className="font-mono-code font-black">
                              {(selectedLeaderboardItem.score_ratio * 0.45).toFixed(1)}
                            </span>
                          </div>
                          <div className="bg-white border border-[#111827]/20 rounded-lg py-1 px-1.5">
                            <span className="text-[10px] text-gray-600 block">Tanggungan (20%)</span>
                            <span className="font-mono-code font-black">
                              {(selectedLeaderboardItem.score_tanggungan * 0.2).toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#FFFDF5] p-2.5 rounded-2xl border border-[#111827]/30 font-bold text-[11px]">
                        <div>
                          <span className="text-[10px] text-gray-600 block">IPK / Rapor</span>
                          <strong className="text-[#1D4ED8]">{selectedLeaderboardItem.ipk}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-gray-600 block">Nominal UKT</span>
                          <strong className="text-[#15803D]">Rp {selectedLeaderboardItem.nominal_ukt}</strong>
                          <span className="block text-[10px] text-gray-600">
                            ({selectedLeaderboardItem.status_ukt || '-'})
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-gray-600 block">Penghasilan Ortu</span>
                          <strong>Rp {selectedLeaderboardItem.penghasilan_ortu}</strong>
                        </div>
                        <div>
                          <span className="text-[10px] text-gray-600 block">Tanggungan / Rumah</span>
                          <strong>
                            {selectedLeaderboardItem.jumlah_tanggungan} / {selectedLeaderboardItem.status_rumah}
                          </strong>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5 font-bold text-[11px] bg-white p-2.5 rounded-2xl border border-gray-200">
                        <div>
                          <span className="text-gray-600 text-[10px] block">NIK / TTL:</span>
                          <span>
                            {selectedLeaderboardItem.nik} • {selectedLeaderboardItem.ttl}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Gender / Agama:</span>
                          <span>
                            {selectedLeaderboardItem.gender} •{' '}
                            <span className="px-1.5 py-0.5 bg-[#DCFCE7] text-[#15803D] rounded text-[10px] font-black">
                              {selectedLeaderboardItem.agama}
                            </span>
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Kampus / NIM:</span>
                          <span>
                            {selectedLeaderboardItem.perguruan_tinggi} ({selectedLeaderboardItem.nim || '-'})
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Prodi / Jenjang:</span>
                          <span>
                            {selectedLeaderboardItem.fakultas_prodi} (
                            <strong className="text-[#1D4ED8]">{selectedLeaderboardItem.jenjang}</strong> - Sem{' '}
                            {selectedLeaderboardItem.semester})
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">No. WA / Email:</span>
                          <span className="break-all">
                            {selectedLeaderboardItem.no_hp} • {selectedLeaderboardItem.email}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Ortu / Pekerjaan:</span>
                          <span>
                            {selectedLeaderboardItem.nama_ortu} ({selectedLeaderboardItem.pekerjaan_ortu} —{' '}
                            {selectedLeaderboardItem.kondisi_pekerjaan})
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Kondisi Khusus &amp; Beasiswa Lain:</span>
                          <span>
                            {selectedLeaderboardItem.kondisi_khusus} • Beasiswa:{' '}
                            {selectedLeaderboardItem.sedang_beasiswa_lain}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-600 text-[10px] block">Rekening &amp; Komitmen DD:</span>
                          <span>
                            {selectedLeaderboardItem.bank_rekening} {selectedLeaderboardItem.nomor_rekening} • Sosial:{' '}
                            {selectedLeaderboardItem.bersedia_program_sosial}
                          </span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-gray-600 text-[10px] block">Alamat Domisili:</span>
                          <span>{selectedLeaderboardItem.alamat_domisili}</span>
                        </div>
                      </div>

                      {(selectedLeaderboardItem.kendala_ukt || selectedLeaderboardItem.pengalaman_sosial) && (
                        <div className="grid grid-cols-1 gap-2">
                          {selectedLeaderboardItem.kendala_ukt && (
                            <div className="bg-[#FFFDF5] p-2 rounded-xl border border-gray-200">
                              <span className="block text-[10px] font-black text-gray-600 uppercase">
                                Kendala &amp; Upaya UKT:
                              </span>
                              <p className="text-[11px] font-semibold mt-0.5 whitespace-pre-wrap">
                                {selectedLeaderboardItem.kendala_ukt} — {selectedLeaderboardItem.upaya_ukt}
                              </p>
                            </div>
                          )}
                          {selectedLeaderboardItem.pengalaman_sosial && (
                            <div className="bg-[#FFFDF5] p-2 rounded-xl border border-gray-200">
                              <span className="block text-[10px] font-black text-gray-600 uppercase">
                                Pengalaman Aktivitas Sosial:
                              </span>
                              <p className="text-[11px] font-semibold mt-0.5 whitespace-pre-wrap">
                                {selectedLeaderboardItem.pengalaman_sosial}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* INLINE DOCUMENT PREVIEW (No third-party Office viewer PII leak) */
                    <div className="p-2.5 flex-grow flex flex-col overflow-hidden">
                      {fileObj && hasValidUrl ? (
                        <div className="bg-white border-2 border-[#111827] rounded-2xl overflow-hidden flex flex-col flex-grow h-full min-h-[480px]">
                          <div className="bg-[#EFF6FF] border-b border-[#111827] px-3 py-1.5 flex items-center justify-between text-[11px] font-bold shrink-0 gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 bg-[#1D4ED8] text-white rounded text-[10px] font-black uppercase shrink-0">
                                {DOC_LABELS[activeDocKey] || activeDocKey}
                              </span>
                              <span className="truncate" title={fileObj.name}>
                                {fileObj.name}
                              </span>
                            </div>
                            <a
                              href={fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#1D4ED8] underline flex items-center gap-1 font-extrabold shrink-0"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{isWordDoc ? 'Unduh Dokumen' : 'Tab Baru'}</span>
                            </a>
                          </div>
                          <div className="bg-gray-100 flex-grow flex items-center justify-center overflow-auto p-2">
                            {isImage ? (
                              <img
                                src={fileUrl}
                                alt={fileObj.name}
                                loading="lazy"
                                className="max-w-full max-h-full object-contain"
                              />
                            ) : isVideo ? (
                              <video src={fileUrl} controls className="max-w-full max-h-full" />
                            ) : isWordDoc ? (
                              <div className="bg-white border-2 border-[#111827] rounded-2xl p-6 text-center max-w-sm space-y-3 shadow-[4px_4px_0px_#111827]">
                                <div className="w-12 h-12 rounded-2xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center mx-auto">
                                  <FileText className="w-6 h-6" />
                                </div>
                                <h4 className="font-black text-sm text-[#111827]">Dokumen Word (.doc / .docx)</h4>
                                <p className="text-xs font-semibold text-gray-600 leading-relaxed">
                                  Demi menjaga privasi data pendaftar, berkas Word tidak dikirim ke penampil pihak ketiga. Silakan unduh berkas untuk membukanya secara lokal.
                                </p>
                                <a
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-yellow py-2.5 px-4 text-xs w-full"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  <span>Unduh {fileObj.name}</span>
                                </a>
                              </div>
                            ) : (
                              <iframe src={fileUrl} className="w-full h-full border-none bg-white" title={fileObj.name} />
                            )}
                          </div>
                        </div>
                      ) : fileObj && !hasValidUrl ? (
                        <div className="bg-red-50 border-2 border-dashed border-red-400 rounded-2xl p-6 text-center flex-grow flex flex-col items-center justify-center min-h-[480px] space-y-3">
                          <div className="w-11 h-11 rounded-2xl bg-red-100 border-2 border-red-600 text-red-700 flex items-center justify-center">
                            <AlertTriangle className="w-6 h-6" />
                          </div>
                          <div className="space-y-1 max-w-xs">
                            <p className="text-xs font-black text-red-800 uppercase">
                              {DOC_LABELS[activeDocKey] || activeDocKey} — File Tidak Masuk Server
                            </p>
                            <p className="text-[11px] font-bold text-gray-700 break-all">
                              Nama tercatat: {fileObj.name} ({fileObj.size || '-'})
                            </p>
                            <p className="text-[11px] font-semibold text-red-700 leading-relaxed pt-1">
                              Proses unggah berkas terputus saat pengisian formulir. Hubungi Admin Utama untuk unggah susulan.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#FFFDF5] border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center text-gray-600 font-bold text-xs flex-grow flex items-center justify-center">
                          Pilih salah satu tombol berkas di atas untuk pratinjau dokumen.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="bg-white border-[3px] border-[#111827] rounded-3xl p-10 text-center text-gray-600 font-bold text-xs shadow-[4px_4px_0px_#111827]">
              Pilih kandidat di daftar jadwal sebelah kiri untuk melihat detail &amp; pratinjau berkas.
            </div>
          )}
        </div>

        {/* COLUMN 3 (RIGHT): Panelist Interview Rubric */}
        <div className="min-w-0">
          {selectedLeaderboardItem ? (
            (() => {
              const evalResult = calculateSingleEvaluation(interviewForm);
              const combinedCandidateEval = calculateInterviewEvaluation(selectedLeaderboardItem.interview_json);
              const coPanelistUsername =
                (selectedLeaderboardItem.panelist_1 || '').toLowerCase() === (panelistUsername || '').toLowerCase()
                  ? selectedLeaderboardItem.panelist_2
                  : selectedLeaderboardItem.panelist_1;
              const coPanelistAssessed = Boolean(
                coPanelistUsername &&
                  combinedCandidateEval.panelistBreakdown?.some(
                    (pb) => pb.username.toLowerCase() === coPanelistUsername.toLowerCase()
                  )
              );

              let uploadedFiles = {};
              try {
                if (selectedLeaderboardItem.uploaded_files_json) {
                  uploadedFiles = JSON.parse(selectedLeaderboardItem.uploaded_files_json);
                }
              } catch {
                uploadedFiles = {};
              }

              let bannerBg = 'bg-white border-[#111827] text-gray-800';
              let badgeBg = 'bg-gray-700 text-white';
              if (evalResult.recommendationColor === 'green') {
                bannerBg = 'bg-[#DCFCE7] border-[#15803D] text-[#14532D]';
                badgeBg = 'bg-[#15803D] text-white';
              } else if (evalResult.recommendationColor === 'amber') {
                bannerBg = 'bg-[#FEF9C3] border-amber-600 text-amber-900';
                badgeBg = 'bg-amber-700 text-white';
              } else if (evalResult.recommendationColor === 'red') {
                bannerBg = 'bg-red-100 border-red-600 text-red-900';
                badgeBg = 'bg-red-600 text-white';
              }

              return (
                <div className="bg-white border-[3px] border-[#111827] rounded-3xl shadow-[4px_4px_0px_#111827] overflow-hidden flex flex-col lg:h-[calc(100vh-62px)]">
                  <div className="bg-[#FFD60A] border-b-2 border-[#111827] px-3.5 py-2.5 shrink-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-[#111827] text-[#FFD60A] flex items-center justify-center shrink-0">
                          <ClipboardCheck className="w-3.5 h-3.5" />
                        </div>
                        <h4 className="font-black text-xs sm:text-sm text-[#111827]">
                          Penilaian {panelistDisplayName}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className={`px-2.5 py-1 rounded-xl border-2 flex items-center gap-2 ${bannerBg}`}>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${badgeBg}`}>
                            {evalResult.recommendation}
                          </span>
                          <span className="font-mono-code text-xs font-black">
                            {evalResult.totalWeightedScore}
                            <span className="text-[10px] font-bold opacity-80">/100</span>
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(true)}
                          className="min-w-[36px] min-h-[36px] p-1.5 bg-white hover:bg-red-50 text-gray-700 hover:text-red-700 border border-[#111827] rounded-xl cursor-pointer flex items-center justify-center"
                          title="Reset isian form wawancara"
                          aria-label="Reset isian form wawancara"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {coPanelistUsername && (
                      <div className="bg-white/90 border border-[#111827] rounded-xl px-2.5 py-1 flex items-center justify-between gap-2 text-[10px] font-bold">
                        <span>
                          Pasangan Co-Panelis: <strong className="text-[#1D4ED8] uppercase">{coPanelistUsername}</strong>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-black text-[9px] border ${
                            coPanelistAssessed
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]'
                              : 'bg-gray-100 text-gray-700 border-gray-400'
                          }`}
                        >
                          {coPanelistAssessed ? 'Rekan Sudah Menilai' : 'Rekan Belum Menilai'}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-1 bg-white/80 p-1 rounded-xl border border-[#111827]">
                      {[
                        {
                          key: 'bagian1',
                          label: `1. Verifikasi (${evalResult.passedCount}/${INTERVIEW_VERIFICATION_ITEMS.length})`,
                        },
                        {
                          key: 'bagian2',
                          label: `2. Skoring 1–4 (${evalResult.scoredIndicatorsCount}/${INTERVIEW_SCORING_RUBRIC.length})`,
                        },
                        { key: 'all', label: 'Tampilkan Semua' },
                      ].map((st) => (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => setInterviewSectionTab(st.key)}
                          className={`py-1.5 px-2 rounded-lg font-black text-[10px] cursor-pointer transition-all truncate ${
                            interviewSectionTab === st.key
                              ? 'bg-[#1D4ED8] text-white shadow-[1px_1px_0px_#111827]'
                              : 'text-[#111827] hover:bg-white'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 overflow-y-auto space-y-3 flex-grow text-xs">
                    {(interviewSectionTab === 'bagian1' || interviewSectionTab === 'all') && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 bg-[#EFF6FF] border border-[#111827] px-2.5 py-1.5 rounded-xl">
                          <span className="font-black text-[10px] text-[#1D4ED8] uppercase">
                            Bagian 1 — 8 Ceklis Verifikasi Kelayakan Akhir
                          </span>
                          <button
                            type="button"
                            onClick={handleMarkAllVerificationPass}
                            className="px-2 py-1 bg-[#DCFCE7] hover:bg-[#15803D] text-[#15803D] hover:text-white border border-[#15803D] rounded-lg text-[10px] font-black shrink-0 cursor-pointer transition-colors"
                          >
                            ✓ Lolos Semua
                          </button>
                        </div>

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
                          {INTERVIEW_VERIFICATION_ITEMS.map((item) => {
                            const currentVal = interviewForm.verifications?.[item.key] || null;
                            let cardBorder = 'border-[#111827]/30 bg-[#FFFDF5]';
                            if (currentVal === 'pass') cardBorder = 'border-[#15803D] bg-[#DCFCE7]/35';
                            else if (currentVal === 'fail') cardBorder = 'border-red-600 bg-red-50';

                            return (
                              <div
                                key={item.key}
                                className={`p-2.5 rounded-xl border-2 transition-all flex flex-col justify-between gap-1.5 ${cardBorder}`}
                              >
                                <div>
                                  <div className="flex items-start justify-between gap-1.5">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="w-4 h-4 rounded bg-[#111827] text-white font-mono-code font-black text-[9px] flex items-center justify-center shrink-0">
                                        {item.no}
                                      </span>
                                      <h6 className="font-black text-[11px] text-[#111827] leading-tight truncate">
                                        {item.title}
                                      </h6>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleSetVerificationItem(item.key, 'pass')}
                                        className={`px-2 py-1 rounded-lg border font-black text-[10px] flex items-center gap-0.5 cursor-pointer transition-all ${
                                          currentVal === 'pass'
                                            ? 'bg-[#15803D] text-white border-[#111827]'
                                            : 'bg-white text-[#15803D] border-[#15803D]/50 hover:bg-[#DCFCE7]'
                                        }`}
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Sesuai</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleSetVerificationItem(item.key, 'fail')}
                                        className={`px-2 py-1 rounded-lg border font-black text-[10px] flex items-center gap-0.5 cursor-pointer transition-all ${
                                          currentVal === 'fail'
                                            ? 'bg-red-600 text-white border-[#111827]'
                                            : 'bg-white text-red-600 border-red-400 hover:bg-red-50'
                                        }`}
                                      >
                                        <XCircle className="w-3 h-3" />
                                        <span>Gugur</span>
                                      </button>
                                    </div>
                                  </div>

                                  <p className="text-[10px] font-semibold text-gray-600 mt-1 leading-snug">
                                    {item.howToVerify}
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-black/10">
                                  <div className="flex flex-wrap items-center gap-1">
                                    {item.docKeys.map((dk) => {
                                      const hasDoc = Boolean(uploadedFiles[dk]);
                                      return (
                                        <button
                                          key={dk}
                                          type="button"
                                          onClick={() => {
                                            setActiveDocKey(dk);
                                            setMiddlePanelMode('docs');
                                          }}
                                          disabled={!hasDoc}
                                          className={`px-1.5 py-0.5 rounded border text-[9px] font-black flex items-center gap-0.5 cursor-pointer ${
                                            hasDoc
                                              ? activeDocKey === dk && middlePanelMode === 'docs'
                                                ? 'bg-[#1D4ED8] text-white border-[#111827]'
                                                : 'bg-white hover:bg-[#FFD60A] text-[#111827] border-[#111827]'
                                              : 'bg-gray-100 text-gray-600 border-gray-300 cursor-not-allowed opacity-60'
                                          }`}
                                        >
                                          <FileText className="w-2.5 h-2.5" />
                                          <span>{DOC_LABELS[dk] || dk}</span>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {item.hasUktPaymentStatus && (
                                    <div className="flex items-center gap-1">
                                      {['SUDAH', 'BELUM'].map((stUkt) => (
                                        <button
                                          key={stUkt}
                                          type="button"
                                          onClick={() =>
                                            setInterviewForm((prev) => ({
                                              ...prev,
                                              uktPaymentStatus: prev.uktPaymentStatus === stUkt ? '' : stUkt,
                                            }))
                                          }
                                          className={`px-1.5 py-0.5 rounded border text-[9px] font-black cursor-pointer ${
                                            interviewForm.uktPaymentStatus === stUkt
                                              ? 'bg-[#1D4ED8] text-white border-[#111827]'
                                              : 'bg-white text-gray-700 border-gray-400 hover:bg-[#EFF6FF]'
                                          }`}
                                        >
                                          {stUkt}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {interviewSectionTab === 'bagian1' && (
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => setInterviewSectionTab('bagian2')}
                              className="px-3 py-1.5 bg-[#1D4ED8] text-white border-2 border-[#111827] rounded-xl text-[11px] font-black flex items-center gap-1 shadow-[2px_2px_0px_#111827] cursor-pointer"
                            >
                              <span>Lanjut ke Bagian 2 (Skoring 1–4)</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {(interviewSectionTab === 'bagian2' || interviewSectionTab === 'all') && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 bg-[#EFF6FF] border border-[#111827] px-2.5 py-1.5 rounded-xl">
                          <span className="font-black text-[10px] text-[#1D4ED8] uppercase">
                            Bagian 2 — Penilaian Terbobot Skala 1–4 (≥75 Rekom • 60–74 Cadangan • &lt;60 Gugur)
                          </span>
                        </div>

                        <div className="space-y-2">
                          {INTERVIEW_SCORING_RUBRIC.map((ind) => {
                            const selectedScore = Number(interviewForm.scores?.[ind.key]) || 0;
                            const indEval = evalResult.breakdown[ind.key] || {
                              raw: 0,
                              weighted: 0,
                              maxWeight: ind.weight,
                            };

                            return (
                              <div key={ind.key} className="bg-[#FFFDF5] border-2 border-[#111827] rounded-2xl p-2.5 space-y-1.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="w-4 h-4 rounded bg-[#1D4ED8] text-white font-mono-code font-black text-[9px] flex items-center justify-center shrink-0">
                                      {ind.no}
                                    </span>
                                    <h6 className="font-black text-[11px] text-[#111827]">{ind.title}</h6>
                                    <span className="px-1.5 py-0.5 rounded bg-[#FFD60A] border border-[#111827] text-[9px] font-black">
                                      {ind.badge}
                                    </span>
                                  </div>

                                  <span className="font-mono-code font-black text-[11px] text-[#1D4ED8] bg-white px-2 py-0.5 rounded-lg border border-[#111827]">
                                    {indEval.weighted}/{ind.weight}
                                  </span>
                                </div>

                                <div className="text-[10px] font-bold text-[#1E3A8A] bg-[#EFF6FF] px-2 py-1 rounded-lg border border-[#1D4ED8]/20">
                                  <span className="font-black uppercase mr-1">Tanya:</span>
                                  {ind.questions.join(' • ')}
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                  {ind.options.map((opt) => {
                                    const isChosen = selectedScore === opt.score;
                                    let activeStyle =
                                      'bg-white border-gray-300 hover:border-[#111827] hover:bg-gray-50 text-[#111827]';
                                    if (isChosen) {
                                      if (opt.score === 4) {
                                        activeStyle =
                                          'bg-[#DCFCE7] border-[#15803D] text-[#14532D] shadow-[1.5px_1.5px_0px_#15803D]';
                                      } else if (opt.score === 3) {
                                        activeStyle =
                                          'bg-[#DBEAFE] border-[#1D4ED8] text-[#1E3A8A] shadow-[1.5px_1.5px_0px_#1D4ED8]';
                                      } else if (opt.score === 2) {
                                        activeStyle =
                                          'bg-[#FEF9C3] border-amber-600 text-amber-900 shadow-[1.5px_1.5px_0px_#D97706]';
                                      } else {
                                        activeStyle =
                                          'bg-red-100 border-red-600 text-red-900 shadow-[1.5px_1.5px_0px_#DC2626]';
                                      }
                                    }

                                    return (
                                      <button
                                        key={opt.score}
                                        type="button"
                                        onClick={() => handleSetIndicatorScore(ind.key, opt.score)}
                                        className={`p-2 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between ${activeStyle}`}
                                      >
                                        <div className="flex items-center justify-between w-full mb-0.5">
                                          <span className="font-black text-[10px] uppercase">
                                            {opt.score}. {opt.label}
                                          </span>
                                          <span className="font-mono-code font-black text-[9px] px-1 rounded bg-black/10">
                                            +{((opt.score / 4) * ind.weight).toFixed(0)}
                                          </span>
                                        </div>
                                        <p className="text-[10px] font-semibold leading-tight opacity-90">{opt.desc}</p>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sticky Footer */}
                  <div className="bg-[#EFF6FF] border-t-2 border-[#111827] px-3 py-2 space-y-1.5 shrink-0">
                    <div className="bg-white border border-[#1D4ED8]/40 rounded-lg px-2.5 py-1 text-[10px] font-bold text-[#1E3A8A] flex items-center justify-between gap-2">
                      <span>
                        Disimpan atas nama <strong>{panelistDisplayName}</strong> (tidak menimpa nilai rekan panelis).
                      </span>
                      <span className="font-black text-[#15803D] shrink-0">Status akhir oleh Admin</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        aria-label="Catatan wawancara"
                        value={leaderboardComment}
                        onChange={(e) => setLeaderboardComment(e.target.value)}
                        placeholder={`Catatan ${panelistDisplayName} (temuan berkas, rumah, komitmen)...`}
                        className="flex-1 text-xs font-semibold px-2.5 py-2 bg-white border-2 border-[#111827] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleSaveCurrentInterview}
                        disabled={savingStatus}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-white hover:bg-[#EFF6FF] text-[#111827] border-2 border-[#111827] rounded-lg text-xs font-black shadow-[1.5px_1.5px_0px_#111827] shrink-0 cursor-pointer disabled:opacity-75 transition-colors"
                      >
                        <span>{savingStatus ? '...' : 'Simpan Nilai'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAndNext}
                        disabled={savingStatus}
                        className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#FFD60A] hover:bg-[#1D4ED8] text-[#111827] hover:text-white border-2 border-[#111827] rounded-lg text-xs font-black shadow-[1.5px_1.5px_0px_#111827] shrink-0 cursor-pointer disabled:opacity-75 transition-colors"
                      >
                        <span>{savingStatus ? 'Menyimpan...' : 'Simpan & Lanjut'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="bg-white border-[3px] border-[#111827] rounded-3xl p-10 text-center text-gray-600 font-bold text-xs shadow-[4px_4px_0px_#111827]">
              Form rubrik wawancara akan tampil di sini setelah kandidat dipilih.
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={confirmResetOpen}
        title="Reset Penilaian Wawancara"
        message="Reset seluruh isian verifikasi & nilai wawancara kandidat ini untuk sesi Anda?"
        confirmText="Ya, Reset"
        variant="danger"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setInterviewForm(createDefaultInterviewState());
          setConfirmResetOpen(false);
          toast.info('Isian rubrik direset.');
        }}
      />
    </>
  );
}
