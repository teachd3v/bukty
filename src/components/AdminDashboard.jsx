import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle,
  FileSpreadsheet,
  Key,
  LogOut,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  BUKTY_RECIPIENT_QUOTA,
  SCHEDULE_EVENTS,
  isInInterviewPipeline,
  normalizeTimelineEvents,
  rankInterviewCandidates,
  toDatetimeLocalValue,
} from '../utils/buktyConfig';
import {
  announcementApi,
  authApi,
  presetsApi,
  registrationsApi,
  uploadApi,
} from '../services/apiClient';
import { useToast } from './ui/ToastProvider';
import ConfirmModal from './ui/ConfirmModal';
import AdminLoginView from './admin/AdminLoginView';
import AdminPendaftarTab from './admin/AdminPendaftarTab';
import PanelistInterviewCockpit from './admin/PanelistInterviewCockpit';
import AdminRankingTab from './admin/AdminRankingTab';
import AdminAnnouncementTab from './admin/AdminAnnouncementTab';
import CandidateDetailModal from './admin/CandidateDetailModal';
import { exportRowsToCSV } from './admin/exportUtils';
import AdminInterviewScheduleTab from './AdminInterviewScheduleTab';
import PanelistManagerModal from './PanelistManagerModal';

const ACTIVE_TAB_STORAGE_KEY = 'bukty_admin_active_tab';
const VALID_TABS = new Set(['pendaftar', 'jadwal', 'ranking', 'pengumuman']);
const DEFAULT_SUMMARY = {
  total: 0,
  pending: 0,
  lolos: 0,
  diterima: 0,
  cadangan: 0,
  tidakLolos: 0,
  pipeline: 0,
  uniqueCampuses: 0,
  totalNominal: 0,
  saranLolos: 0,
  saranGugur: 0,
  pendingSaranGugurIds: [],
};

export default function AdminDashboard({ onLeaveAdmin }) {
  const toast = useToast();

  // Cookie-based Auth State (NEVER persisted in localStorage)
  const [authChecking, setAuthChecking] = useState(true);
  const [session, setSession] = useState(null);

  // Active Admin Tab (non-PII UI preference only)
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
      return saved && VALID_TABS.has(saved) ? saved : 'pendaftar';
    } catch {
      return 'pendaftar';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TAB_STORAGE_KEY, activeTab);
    } catch {
      // Ignore storage error
    }
  }, [activeTab]);

  // Tab 1 (Pendaftar) Server-Side Pagination & Filter States
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [adminRecFilter, setAdminRecFilter] = useState('Semua');
  const [adminSortOrder, setAdminSortOrder] = useState('score_desc');
  const [yatimFilter, setYatimFilter] = useState('Semua');
  const [provinsiFilter, setProvinsiFilter] = useState('Semua');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Registration Data States
  const [pagedRows, setPagedRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [allRegistrations, setAllRegistrations] = useState([]);
  const [isLoadingPaged, setIsLoadingPaged] = useState(false);
  const [isLoadingAll, setIsLoadingAll] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // Action & Selection States
  const [selectedIds, setSelectedIds] = useState([]);
  const [detailCandidate, setDetailCandidate] = useState(null);
  const [showPanelistModal, setShowPanelistModal] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isBatchUpdating, setIsBatchUpdating] = useState(false);
  const [isRecoveringFiles, setIsRecoveringFiles] = useState(false);
  const [uploadingAdminDocKey, setUploadingAdminDocKey] = useState(null);
  const [savingPanelistStatus, setSavingPanelistStatus] = useState('');

  // Quota & Pantukhir Preset States
  const [recipientQuotaLimit, setRecipientQuotaLimit] = useState(BUKTY_RECIPIENT_QUOTA);
  const [isApplyingQuota, setIsApplyingQuota] = useState(false);
  const [pantukhirPreset, setPantukhirPreset] = useState([]);
  const [isApplyingPantukhirPreset, setIsApplyingPantukhirPreset] = useState(false);
  const [resetNonListedPantukhir, setResetNonListedPantukhir] = useState(true);
  const [pantukhirPresetResult, setPantukhirPresetResult] = useState(null);

  // Announcement & Timeline Config States (Tab 4)
  const [timelineEvents, setTimelineEvents] = useState(() =>
    SCHEDULE_EVENTS.map((item) => ({ ...item }))
  );
  const [registrationDeadline, setRegistrationDeadline] = useState('2026-11-25T23:59');
  const [showAnnouncementMenus, setShowAnnouncementMenus] = useState(false);
  const [announcementTime, setAnnouncementTime] = useState('');
  const [file1, setFile1] = useState({ name: '', url: '' });
  const [file2, setFile2] = useState({ name: '', url: '' });
  const [file3, setFile3] = useState({ name: '', url: '' });
  const [waGroupAdminUrl, setWaGroupAdminUrl] = useState('');
  const [pantukhirTime, setPantukhirTime] = useState('');
  const [pantukhirFile, setPantukhirFile] = useState({ name: '', url: '' });
  const [waGroupPantukhirUrl, setWaGroupPantukhirUrl] = useState('');

  const isAuthenticated = Boolean(session);
  const isPanelist = session?.role === 'panelist';
  const isAdmin = session?.role === 'admin';

  const handleApiError = useCallback(
    (err, fallbackMsg) => {
      if (err?.status === 401) {
        setSession(null);
        setPagedRows([]);
        setAllRegistrations([]);
        toast.error('Sesi Anda telah berakhir. Silakan login kembali.');
        return;
      }
      toast.error(err?.message || fallbackMsg || 'Terjadi kesalahan pada server.');
    },
    [toast]
  );

  // Initial Cookie Session Verification
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((res) => {
        if (!active) return;
        if (res?.authenticated && res?.session) {
          setSession(res.session);
        } else {
          setSession(null);
        }
      })
      .catch(() => {
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch Tab 1 Server-Paginated Registrations (Admin only)
  const fetchPagedRegistrations = useCallback(async () => {
    if (!isAdmin) return;
    setIsLoadingPaged(true);
    setLoadError(null);
    try {
      const json = await registrationsApi.list({
        page: currentPage,
        limit: 25,
        search: debouncedSearch,
        status: statusFilter !== 'Semua' ? statusFilter : undefined,
        provinsi: provinsiFilter !== 'Semua' ? provinsiFilter : undefined,
        status_yatim: yatimFilter !== 'Semua' ? yatimFilter : undefined,
        admin_rec: adminRecFilter !== 'Semua' ? adminRecFilter : undefined,
        sort: adminSortOrder,
      });
      setPagedRows(Array.isArray(json.data) ? json.data : []);
      if (json.pagination) setPagination(json.pagination);
      if (json.summary) setSummary(json.summary);
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat daftar pendaftar.');
      handleApiError(err, 'Gagal memuat daftar pendaftar.');
    } finally {
      setIsLoadingPaged(false);
    }
  }, [
    isAdmin,
    currentPage,
    debouncedSearch,
    statusFilter,
    provinsiFilter,
    yatimFilter,
    adminRecFilter,
    adminSortOrder,
    handleApiError,
  ]);

  // Fetch Full Registration Set (Admin Tabs 2/3/4 & Exports) or Scoped List (Panelist)
  const fetchAllRegistrations = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoadingAll(true);
    setLoadError(null);
    try {
      const json = await registrationsApi.list({ all: 1 });
      const rows = Array.isArray(json.data) ? json.data : [];
      setAllRegistrations(rows);
      setDetailCandidate((prev) => {
        if (!prev) return null;
        return rows.find((item) => item.id === prev.id) || null;
      });
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat data seleksi BUKTY.');
      handleApiError(err, 'Gagal memuat data seleksi BUKTY.');
    } finally {
      setIsLoadingAll(false);
    }
  }, [isAuthenticated, handleApiError]);

  const fetchAdminConfigAndPresets = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [annRes, presetRes] = await Promise.all([
        announcementApi.getAdmin(),
        presetsApi.getAll(),
      ]);

      const cfg = annRes?.data;
      if (cfg) {
        setTimelineEvents(normalizeTimelineEvents(cfg.timeline_json));
        if (cfg.registration_deadline) {
          setRegistrationDeadline(toDatetimeLocalValue(cfg.registration_deadline));
        }
        setShowAnnouncementMenus(Boolean(Number(cfg.show_announcement_menus)));
        setAnnouncementTime(cfg.publish_time ? toDatetimeLocalValue(cfg.publish_time) : '');
        setFile1({ name: cfg.file1_name || '', url: cfg.file1_url || '' });
        setFile2({ name: cfg.file2_name || '', url: cfg.file2_url || '' });
        setFile3({ name: cfg.file3_name || '', url: cfg.file3_url || '' });
        setWaGroupAdminUrl(cfg.wa_group_admin_url || '');
        setPantukhirTime(
          cfg.pantukhir_publish_time ? toDatetimeLocalValue(cfg.pantukhir_publish_time) : ''
        );
        setPantukhirFile({
          name: cfg.pantukhir_file_name || '',
          url: cfg.pantukhir_file_url || '',
        });
        setWaGroupPantukhirUrl(cfg.wa_group_pantukhir_url || '');
      }

      if (Array.isArray(presetRes?.data?.pantukhir)) {
        setPantukhirPreset(presetRes.data.pantukhir);
      }
    } catch (err) {
      handleApiError(err, 'Gagal memuat konfigurasi pengumuman & preset panitia.');
    }
  }, [isAdmin, handleApiError]);

  useEffect(() => {
    if (isAdmin) {
      fetchPagedRegistrations();
    }
  }, [isAdmin, fetchPagedRegistrations]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAllRegistrations();
      if (isAdmin) {
        fetchAdminConfigAndPresets();
      }
    }
  }, [isAuthenticated, isAdmin, fetchAllRegistrations, fetchAdminConfigAndPresets]);

  const refreshAllAdminData = useCallback(async () => {
    if (isAdmin) {
      await Promise.all([fetchPagedRegistrations(), fetchAllRegistrations()]);
    } else if (isPanelist) {
      await fetchAllRegistrations();
    }
  }, [isAdmin, isPanelist, fetchPagedRegistrations, fetchAllRegistrations]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Proceed resetting client session state even if network hiccups
    }
    setSession(null);
    setPagedRows([]);
    setAllRegistrations([]);
    setSelectedIds([]);
    setDetailCandidate(null);
    toast.info('Anda telah keluar dari panel admin.');
  };

  // Single Status Update
  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await registrationsApi.update({ id, status_seleksi: newStatus });
      toast.success(`Status seleksi diperbarui menjadi "${newStatus}".`);
      await refreshAllAdminData();
    } catch (err) {
      handleApiError(err, 'Gagal memperbarui status seleksi.');
    }
  };

  // Batch Status Update (uses ConfirmModal)
  const handleBatchUpdateStatus = (ids, newStatus, confirmMessage) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    setConfirmDialog({
      title: `Konfirmasi Status "${newStatus}"`,
      message: confirmMessage || `Ubah status ${ids.length} pendaftar menjadi "${newStatus}"?`,
      confirmText: `Ubah ${ids.length} Data`,
      variant: newStatus === 'Tidak Lolos' ? 'danger' : 'success',
      onConfirm: async () => {
        setIsConfirmBusy(true);
        setIsBatchUpdating(true);
        try {
          const updates = ids.map((id) => ({ id, status_seleksi: newStatus }));
          const res = await registrationsApi.update({ updates });
          setSelectedIds((prev) => prev.filter((sid) => !ids.includes(sid)));
          setConfirmDialog(null);
          toast.success(res?.message || `${ids.length} pendaftar diperbarui ke ${newStatus}.`);
          await refreshAllAdminData();
        } catch (err) {
          handleApiError(err, 'Gagal melakukan pembaruan status massal.');
        } finally {
          setIsConfirmBusy(false);
          setIsBatchUpdating(false);
        }
      },
    });
  };

  // Delete Registration(s)
  const handleRequestDelete = (ids) => {
    if (!Array.isArray(ids) || ids.length === 0) return;
    setConfirmDialog({
      title: 'Hapus Data Pendaftar',
      message: `Hapus permanen ${ids.length} data pendaftar terpilih dari database?\nTindakan ini tidak dapat dibatalkan.`,
      confirmText: `Hapus Permanen (${ids.length})`,
      variant: 'danger',
      onConfirm: async () => {
        setIsConfirmBusy(true);
        try {
          const res = await registrationsApi.remove(ids);
          setSelectedIds((prev) => prev.filter((sid) => !ids.includes(sid)));
          if (detailCandidate && ids.includes(detailCandidate.id)) {
            setDetailCandidate(null);
          }
          setConfirmDialog(null);
          toast.success(res?.message || `${ids.length} pendaftar berhasil dihapus.`);
          await refreshAllAdminData();
        } catch (err) {
          handleApiError(err, 'Gagal menghapus data pendaftar.');
        } finally {
          setIsConfirmBusy(false);
        }
      },
    });
  };

  // Sync to Google Sheets Webhook
  const handleSyncGoogleSheets = async () => {
    setIsSyncing(true);
    try {
      const res = await registrationsApi.syncSheets();
      toast.success(res?.message || 'Sinkronisasi ke Google Sheets berhasil.');
    } catch (err) {
      handleApiError(err, 'Gagal melakukan sinkronisasi ke Google Sheets.');
    } finally {
      setIsSyncing(false);
    }
  };

  // R2 Orphan File Recovery
  const handleRecoverMissingFiles = async () => {
    setIsRecoveringFiles(true);
    try {
      const res = await registrationsApi.recoverFiles(true);
      const count = Number(res?.recoveredFilesCount || 0);
      if (count > 0) {
        toast.success(
          `Pemulihan R2 selesai: ${count} berkas pada ${res.recoveredRegistrationsCount || 0} pendaftar berhasil ditautkan kembali.`
        );
        await refreshAllAdminData();
      } else {
        toast.info(
          `Pemindaian R2 selesai (${res?.totalR2Objects || 0} objek): tidak ada berkas baru yang perlu ditautkan.`
        );
      }
    } catch (err) {
      handleApiError(err, 'Gagal memindai penyimpanan Cloudflare R2.');
    } finally {
      setIsRecoveringFiles(false);
    }
  };

  // Admin Upload Supplementary Doc for Candidate
  const handleAdminUploadCandidateDoc = async (candidate, docKey, file) => {
    if (!candidate || !docKey || !file) return;
    setUploadingAdminDocKey(`${candidate.id}_${docKey}`);
    try {
      const uploadRes = await uploadApi.uploadFile(file, 'applicant');
      let existingFiles = {};
      try {
        if (candidate.uploaded_files_json) {
          existingFiles = JSON.parse(candidate.uploaded_files_json);
        }
      } catch {
        existingFiles = {};
      }
      const nextFiles = {
        ...existingFiles,
        [docKey]: {
          name: file.name,
          size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
          fileName: uploadRes.fileName,
          fileUrl: uploadRes.fileUrl,
        },
      };
      const serialized = JSON.stringify(nextFiles);
      await registrationsApi.update({
        id: candidate.id,
        uploaded_files_json: serialized,
      });
      toast.success(`Berkas "${docKey}" untuk ${candidate.nama} berhasil diunggah dan ditautkan.`);
      await refreshAllAdminData();
    } catch (err) {
      handleApiError(err, 'Gagal mengunggah berkas susulan pendaftar.');
    } finally {
      setUploadingAdminDocKey(null);
    }
  };

  // Save Panelist Independent Interview Evaluation
  const handleSavePanelistEvaluation = async (candidateId, notes, interviewForm) => {
    if (!candidateId) return false;
    setSavingPanelistStatus('Menyimpan penilaian...');
    try {
      const payload = {
        id: candidateId,
        panelist_evaluation: {
          ...interviewForm,
          notes: notes || '',
        },
      };
      const res = await registrationsApi.update(payload);
      if (res?.interview_json) {
        setAllRegistrations((prev) =>
          prev.map((row) =>
            row.id === candidateId ? { ...row, interview_json: res.interview_json } : row
          )
        );
      }
      toast.success('Penilaian wawancara berhasil disimpan ke server.');
      return true;
    } catch (err) {
      handleApiError(err, 'Gagal menyimpan penilaian wawancara.');
      return false;
    } finally {
      setSavingPanelistStatus('');
    }
  };

  // Auto-Apply Top N Quota on Assessed Interview Ranking
  const handleManualApplyTop32Quota = () => {
    const pipelineList = allRegistrations.filter((r) => isInInterviewPipeline(r));
    const ranked = rankInterviewCandidates(pipelineList, recipientQuotaLimit);
    const updates = ranked
      .filter((r) => r.interviewEval?.isAssessed && r.autoTargetStatus && r.status_seleksi !== r.autoTargetStatus)
      .map((r) => ({ id: r.id, status_seleksi: r.autoTargetStatus }));

    if (updates.length === 0) {
      toast.info(`Seluruh kandidat yang telah dinilai sudah sesuai dengan pemeringkatan Top ${recipientQuotaLimit}.`);
      return;
    }

    setConfirmDialog({
      title: `Tetapkan Otomatis Top ${recipientQuotaLimit}`,
      message: `Sistem akan memperbarui status ${updates.length} kandidat yang sudah dinilai sesuai ranking wawancara (Top ${recipientQuotaLimit} → Diterima, di bawah kuota → Cadangan, Gugur/Skor < 60 → Tidak Lolos). Lanjutkan?`,
      confirmText: `Terapkan (${updates.length} Data)`,
      variant: 'success',
      onConfirm: async () => {
        setIsConfirmBusy(true);
        setIsApplyingQuota(true);
        try {
          const res = await registrationsApi.update({ updates });
          setConfirmDialog(null);
          toast.success(res?.message || `Penetapan Top ${recipientQuotaLimit} berhasil diterapkan.`);
          await refreshAllAdminData();
        } catch (err) {
          handleApiError(err, 'Gagal menerapkan penetapan kuota otomatis.');
        } finally {
          setIsConfirmBusy(false);
          setIsApplyingQuota(false);
        }
      },
    });
  };

  // Bulk Apply Official Pantukhir Preset (executed safely on server)
  const handleApplyPantukhirPreset = () => {
    const presetCount = pantukhirPreset.length || 42;
    setConfirmDialog({
      title: 'Terapkan Daftar Penerima SK Pantukhir',
      message: `Cocokkan ${presetCount} penerima resmi dari preset server dan ubah status menjadi "Diterima" (#pantukhir)?${
        resetNonListedPantukhir
          ? `\n\nPendaftar berstatus "Diterima" di luar daftar SK akan direset menjadi "Cadangan".`
          : ''
      }`,
      confirmText: 'Terapkan SK Pantukhir',
      variant: 'success',
      onConfirm: async () => {
        setIsConfirmBusy(true);
        setIsApplyingPantukhirPreset(true);
        try {
          const res = await registrationsApi.update({
            action: 'apply_pantukhir_preset',
            resetNonListed: resetNonListedPantukhir,
            resetStatus: 'Cadangan',
          });
          setPantukhirPresetResult(res);
          setConfirmDialog(null);
          toast.success(res?.message || 'Penetapan SK Pantukhir selesai.');
          await refreshAllAdminData();
        } catch (err) {
          handleApiError(err, 'Gagal menerapkan daftar penerima SK Pantukhir.');
        } finally {
          setIsConfirmBusy(false);
          setIsApplyingPantukhirPreset(false);
        }
      },
    });
  };

  // CSV Exports
  const handleExportFilteredCSV = async () => {
    try {
      const json = await registrationsApi.list({
        all: 1,
        search: debouncedSearch,
        status: statusFilter !== 'Semua' ? statusFilter : undefined,
        provinsi: provinsiFilter !== 'Semua' ? provinsiFilter : undefined,
        status_yatim: yatimFilter !== 'Semua' ? yatimFilter : undefined,
        admin_rec: adminRecFilter !== 'Semua' ? adminRecFilter : undefined,
        sort: adminSortOrder,
      });
      const filteredList = Array.isArray(json.data) ? json.data : [];
      exportRowsToCSV(filteredList, 'Pendaftar_BUKTY_Filter', {
        sourceList: allRegistrations,
        recipientQuotaLimit,
        onEmpty: (msg) => toast.warning(msg),
      });
    } catch (err) {
      handleApiError(err, 'Gagal mengekspor data filter ke CSV.');
    }
  };

  const handleExportAllCSV = () => {
    exportRowsToCSV(allRegistrations, 'Semua_Pendaftar_BUKTY', {
      sourceList: allRegistrations,
      recipientQuotaLimit,
      onEmpty: (msg) => toast.warning(msg),
    });
  };

  const pantukhirPresetReport = useMemo(() => {
    if (!pantukhirPresetResult) return null;
    const unmatchedList = Array.isArray(pantukhirPresetResult.unmatched)
      ? pantukhirPresetResult.unmatched
      : [];
    return (
      <div className="mt-3 p-3.5 rounded-2xl border-2 border-[#15803D] bg-[#DCFCE7] text-[#111827] text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 font-black">
          <span className="flex items-center gap-1.5 text-[#14532D]">
            <CheckCircle className="w-4 h-4" />
            <span>{pantukhirPresetResult.message}</span>
          </span>
          <span className="font-mono-code text-[11px] bg-white px-2.5 py-0.5 rounded-lg border border-[#15803D]">
            Total Diterima Saat Ini: {pantukhirPresetResult.totalDiterimaNow ?? 0}
          </span>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] font-bold text-[#14532D]">
          <span>Cocok: {pantukhirPresetResult.matchedCount || 0}</span>
          <span>Baru Diterima: {pantukhirPresetResult.updatedCount || 0}</span>
          <span>Sudah Diterima: {pantukhirPresetResult.alreadyAcceptedCount || 0}</span>
          <span>Direset ke Cadangan: {pantukhirPresetResult.resetCount || 0}</span>
          <span>Belum Cocok di DB: {unmatchedList.length}</span>
        </div>
        {unmatchedList.length > 0 && (
          <div className="bg-white/90 border border-[#111827]/30 rounded-xl p-2 text-[11px] text-red-700 font-bold">
            Belum ditemukan di database:{' '}
            {unmatchedList.map((u) => `${u.nama} (${u.perguruan_tinggi})`).join(', ')}
          </div>
        )}
      </div>
    );
  }, [pantukhirPresetResult]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex flex-col items-center justify-center p-6 text-[#111827]">
        <RefreshCw className="w-8 h-8 animate-spin text-[#1D4ED8] mb-3" />
        <p className="text-xs font-extrabold uppercase tracking-wider text-gray-600">
          Memverifikasi sesi admin BUKTY...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onLeaveAdmin={onLeaveAdmin}
        onLoginSuccess={(loggedInSession) => {
          setSession(loggedInSession);
          toast.success(`Selamat datang, ${loggedInSession.displayName}!`);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFDF5] text-[#111827] pb-16 selection:bg-[#FFD60A]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white border-b-[3px] border-[#111827] shadow-[0_4px_0px_#111827]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onLeaveAdmin}
              className="min-w-[44px] min-h-[44px] p-2 bg-[#EFF6FF] border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] cursor-pointer flex items-center justify-center shrink-0"
              aria-label="Kembali ke halaman utama"
              title="Kembali ke Beranda"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <picture>
                <source srcSet="/logo-ge.webp" type="image/webp" />
                <img
                  src="/logo-ge.png"
                  alt="Great Edunesia"
                  width="168"
                  height="60"
                  className="h-8 sm:h-9 w-auto object-contain"
                />
              </picture>
              <picture className="hidden sm:block">
                <source srcSet="/logo-dd.webp" type="image/webp" />
                <img
                  src="/logo-dd.png"
                  alt="Dompet Dhuafa"
                  width="150"
                  height="60"
                  className="h-7 sm:h-8 w-auto object-contain"
                />
              </picture>
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black font-heading uppercase truncate">
                  {isPanelist ? 'Panel Wawancara BUKTY' : 'Dashboard Admin BUKTY'}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded-full border border-[#111827] text-[10px] font-black shrink-0 ${
                    isPanelist ? 'bg-[#DBEAFE] text-[#1D4ED8]' : 'bg-[#FFD60A] text-[#111827]'
                  }`}
                >
                  {isPanelist ? `Panelis: ${session.displayName}` : 'Admin Utama'}
                </span>
              </div>
              <p className="text-[11px] font-bold text-gray-600 truncate">
                Seleksi &amp; Pengumuman Bantuan UKT Yatim 2026
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowPanelistModal(true)}
                  className="btn-secondary min-h-[44px] py-2 px-3 text-xs"
                >
                  <Key className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Kelola Panelis</span>
                </button>

                <button
                  type="button"
                  onClick={handleSyncGoogleSheets}
                  disabled={isSyncing}
                  className="btn-secondary min-h-[44px] py-2 px-3 text-xs disabled:opacity-60"
                  title="Kirim peringkat pendaftar memenuhi syarat ke Google Sheets"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>{isSyncing ? 'Menyinkron...' : 'Sync Sheets'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={refreshAllAdminData}
              disabled={isLoadingPaged || isLoadingAll}
              className="btn-secondary min-h-[44px] py-2 px-3 text-xs disabled:opacity-60"
              aria-label="Muat ulang data"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingPaged || isLoadingAll ? 'animate-spin' : ''}`}
              />
              <span className="hidden md:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Admin Sub-Navigation Tabs */}
        {isAdmin && (
          <div className="bg-[#FFFDF5] border-t-2 border-[#111827]/15">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap gap-2">
              {[
                { key: 'pendaftar', label: `1. Data Pendaftar (${summary.total})`, icon: Users },
                {
                  key: 'jadwal',
                  label: `2. Jadwal Wawancara (${summary.pipeline})`,
                  icon: Calendar,
                },
                {
                  key: 'ranking',
                  label: `3. Ranking & Penetapan (${summary.diterima} Diterima)`,
                  icon: BarChart3,
                },
                { key: 'pengumuman', label: '4. Pengumuman & Timeline', icon: Megaphone },
              ].map((t) => {
                const IconComp = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                        : 'bg-white text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {loadError && (
          <div
            role="alert"
            className="bg-red-50 border-[2.5px] border-red-600 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-[4px_4px_0px_#111827]"
          >
            <div className="flex items-center gap-2.5 text-xs font-extrabold text-red-900">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={refreshAllAdminData}
              className="min-h-[40px] px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white border-2 border-[#111827] rounded-xl text-xs font-black cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {isPanelist ? (
          <PanelistInterviewCockpit
            registrations={allRegistrations}
            panelistUsername={session.username}
            panelistDisplayName={session.displayName}
            onSaveEvaluation={handleSavePanelistEvaluation}
            savingStatus={savingPanelistStatus}
          />
        ) : (
          <>
            {activeTab === 'pendaftar' && (
              <AdminPendaftarTab
                rows={pagedRows}
                summary={summary}
                pagination={pagination}
                isLoading={isLoadingPaged}
                isBatchUpdating={isBatchUpdating}
                isRecoveringFiles={isRecoveringFiles}
                searchQuery={searchQuery}
                onSearchChange={(val) => {
                  setSearchQuery(val);
                  setCurrentPage(1);
                }}
                statusFilter={statusFilter}
                onStatusFilterChange={(val) => {
                  setStatusFilter(val);
                  setCurrentPage(1);
                }}
                adminRecFilter={adminRecFilter}
                onAdminRecFilterChange={(val) => {
                  setAdminRecFilter(val);
                  setCurrentPage(1);
                }}
                adminSortOrder={adminSortOrder}
                onAdminSortOrderChange={(val) => {
                  setAdminSortOrder(val);
                  setCurrentPage(1);
                }}
                yatimFilter={yatimFilter}
                onYatimFilterChange={(val) => {
                  setYatimFilter(val);
                  setCurrentPage(1);
                }}
                provinsiFilter={provinsiFilter}
                onProvinsiFilterChange={(val) => {
                  setProvinsiFilter(val);
                  setCurrentPage(1);
                }}
                selectedIds={selectedIds}
                onToggleSelectAll={(visibleRows) => {
                  const visibleIds = (visibleRows || []).map((r) => r.id);
                  const allVisibleSelected =
                    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
                  if (allVisibleSelected) {
                    setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
                  } else {
                    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                  }
                }}
                onToggleSelectRow={(id) => {
                  setSelectedIds((prev) =>
                    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                  );
                }}
                onPageChange={(page) => setCurrentPage(page)}
                onRefresh={refreshAllAdminData}
                onRecoverFiles={handleRecoverMissingFiles}
                onExportFilteredCSV={handleExportFilteredCSV}
                onExportAllCSV={handleExportAllCSV}
                onUpdateStatus={handleUpdateStatus}
                onBatchUpdateStatus={handleBatchUpdateStatus}
                onSelectCandidate={(cand) => setDetailCandidate(cand)}
                onRequestDelete={handleRequestDelete}
              />
            )}

            {activeTab === 'jadwal' && (
              <AdminInterviewScheduleTab
                registrations={allRegistrations}
                onOpenPanelistModal={() => setShowPanelistModal(true)}
                onViewCandidateDetail={(cand) => setDetailCandidate(cand)}
                onRefreshRegistrations={refreshAllAdminData}
              />
            )}

            {activeTab === 'ranking' && (
              <AdminRankingTab
                registrations={allRegistrations}
                recipientQuotaLimit={recipientQuotaLimit}
                onQuotaLimitChange={setRecipientQuotaLimit}
                isApplyingQuota={isApplyingQuota}
                isApplyingPantukhirPreset={isApplyingPantukhirPreset}
                pantukhirPresetCount={pantukhirPreset.length || 42}
                pantukhirPresetReport={pantukhirPresetReport}
                onApplyTopQuota={handleManualApplyTop32Quota}
                onApplyPantukhirPreset={handleApplyPantukhirPreset}
                onUpdateStatus={handleUpdateStatus}
                onSelectCandidate={(cand) => setDetailCandidate(cand)}
              />
            )}

            {activeTab === 'pengumuman' && (
              <AdminAnnouncementTab
                registrations={allRegistrations}
                timelineEvents={timelineEvents}
                setTimelineEvents={setTimelineEvents}
                registrationDeadline={registrationDeadline}
                setRegistrationDeadline={setRegistrationDeadline}
                showAnnouncementMenus={showAnnouncementMenus}
                setShowAnnouncementMenus={setShowAnnouncementMenus}
                announcementTime={announcementTime}
                setAnnouncementTime={setAnnouncementTime}
                file1={file1}
                setFile1={setFile1}
                file2={file2}
                setFile2={setFile2}
                file3={file3}
                setFile3={setFile3}
                waGroupAdminUrl={waGroupAdminUrl}
                setWaGroupAdminUrl={setWaGroupAdminUrl}
                pantukhirTime={pantukhirTime}
                setPantukhirTime={setPantukhirTime}
                pantukhirFile={pantukhirFile}
                setPantukhirFile={setPantukhirFile}
                waGroupPantukhirUrl={waGroupPantukhirUrl}
                setWaGroupPantukhirUrl={setWaGroupPantukhirUrl}
                pantukhirPreset={pantukhirPreset}
                pantukhirPresetReport={pantukhirPresetReport}
                isApplyingPantukhirPreset={isApplyingPantukhirPreset}
                resetNonListedPantukhir={resetNonListedPantukhir}
                setResetNonListedPantukhir={setResetNonListedPantukhir}
                onApplyPantukhirPreset={handleApplyPantukhirPreset}
              />
            )}
          </>
        )}
      </main>

      <CandidateDetailModal
        candidate={detailCandidate}
        onClose={() => setDetailCandidate(null)}
        onUpdateStatus={handleUpdateStatus}
        onRecoverFiles={handleRecoverMissingFiles}
        isRecoveringFiles={isRecoveringFiles}
        onAdminUploadDoc={handleAdminUploadCandidateDoc}
        uploadingAdminDocKey={uploadingAdminDocKey}
      />

      {isAdmin && (
        <PanelistManagerModal
          isOpen={showPanelistModal}
          onClose={() => setShowPanelistModal(false)}
          registrations={allRegistrations}
          onRefreshRegistrations={refreshAllAdminData}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        message={confirmDialog?.message}
        confirmText={confirmDialog?.confirmText}
        variant={confirmDialog?.variant}
        isLoading={isConfirmBusy}
        onCancel={() => {
          if (!isConfirmBusy) setConfirmDialog(null);
        }}
        onConfirm={() => confirmDialog?.onConfirm?.()}
      />
    </div>
  );
}
