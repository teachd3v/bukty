import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import {
  X,
  Users,
  Calendar,
  Save,
  Copy,
  Check,
  Zap,
  RefreshCw,
  AlertTriangle,
  KeyRound,
  Plus,
} from 'lucide-react';
import { DEFAULT_INTERVIEW_BLOCKS } from '../utils/interviewSchedulePreset';
import { parseInterviewJson, calculateSingleEvaluation } from '../utils/buktyConfig';
import { panelistsApi, presetsApi } from '../services/apiClient';
import { useToast } from './ui/ToastProvider';
import ConfirmModal from './ui/ConfirmModal';

export default function PanelistManagerModal({
  isOpen,
  onClose,
  registrations = [],
  onRefreshRegistrations,
}) {
  const toast = useToast();
  const titleId = useId();

  const [innerTab, setInnerTab] = useState('accounts'); // 'accounts' | 'blocks'
  const [panelists, setPanelists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingUsername, setSavingUsername] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // One-time password reveal banner when server generates a new random password
  const [oneTimeSecret, setOneTimeSecret] = useState(null); // { username, displayName, password }
  const [copiedOneTime, setCopiedOneTime] = useState(false);

  const [presetScheduleCount, setPresetScheduleCount] = useState(100);
  const [blocksMeta, setBlocksMeta] = useState(() => DEFAULT_INTERVIEW_BLOCKS);
  const [blockPairs, setBlockPairs] = useState(() => {
    const map = {};
    DEFAULT_INTERVIEW_BLOCKS.forEach((b) => {
      map[b.batch] = { panelist_1: b.panelist_1, panelist_2: b.panelist_2 };
    });
    return map;
  });

  const [savingBlock, setSavingBlock] = useState(null);
  const [isApplyingPreset, setIsApplyingPreset] = useState(false);
  const [assignReport, setAssignReport] = useState(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPanelist, setNewPanelist] = useState({
    username: '',
    display_name: '',
    password: '',
  });
  const [isCreatingPanelist, setIsCreatingPanelist] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const fetchModalData = useCallback(async () => {
    setLoading(true);
    try {
      const [panRes, presetRes] = await Promise.all([
        panelistsApi.list(),
        presetsApi.getAll().catch(() => null),
      ]);

      const rows = Array.isArray(panRes?.data) ? panRes.data : [];
      setPanelists(
        rows.map((p) => ({
          ...p,
          is_active: Number(p.is_active ?? 1) === 1,
          new_password: '',
        }))
      );

      if (Array.isArray(presetRes?.data?.schedule)) {
        setPresetScheduleCount(presetRes.data.schedule.length);
      }
      if (Array.isArray(presetRes?.data?.blocks) && presetRes.data.blocks.length > 0) {
        setBlocksMeta(presetRes.data.blocks);
      }
    } catch (err) {
      toast.error(err?.message || 'Gagal memuat daftar panelis dari server.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!isOpen) return;
    fetchModalData();
    setAssignReport(null);
  }, [isOpen, fetchModalData]);

  // Sync block pairs from live registration assignments when registrations load
  useEffect(() => {
    const map = {};
    blocksMeta.forEach((b) => {
      const firstMatch = registrations.find(
        (r) => (r.interview_batch || '').toLowerCase() === b.batch.toLowerCase()
      );
      map[b.batch] = firstMatch
        ? {
            panelist_1: firstMatch.panelist_1 || b.panelist_1 || '',
            panelist_2: firstMatch.panelist_2 || b.panelist_2 || '',
          }
        : {
            panelist_1: b.panelist_1 || '',
            panelist_2: b.panelist_2 || '',
          };
    });
    setBlockPairs(map);
  }, [registrations, blocksMeta]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !confirmState && !isApplyingPreset) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmState, isApplyingPreset, onClose]);

  const panelistStats = useMemo(() => {
    const stats = {};
    panelists.forEach((p) => {
      const uname = (p.username || '').toLowerCase();
      const assigned = registrations.filter(
        (r) =>
          (r.panelist_1 || '').toLowerCase() === uname ||
          (r.panelist_2 || '').toLowerCase() === uname
      );
      const assessed = assigned.filter((r) => {
        const parsed = parseInterviewJson(r.interview_json);
        const ev = parsed.panelistEvaluations?.[uname];
        return ev ? calculateSingleEvaluation(ev).isAssessed : false;
      }).length;
      stats[uname] = { assigned: assigned.length, assessed };
    });
    return stats;
  }, [panelists, registrations]);

  if (!isOpen) return null;

  const openAddPanelistForm = () => {
    const nextNum = panelists.length + 1;
    setNewPanelist({
      username: `panelis${nextNum}`,
      display_name: `Panelis ${nextNum}`,
      password: '',
    });
    setShowAddForm(true);
  };

  const handleCreatePanelist = async (e) => {
    e.preventDefault();
    const uname = newPanelist.username.trim().toLowerCase();
    const dname = newPanelist.display_name.trim();
    const pwd = newPanelist.password.trim();

    if (!uname || !dname) {
      toast.error('Username dan Nama Tampilan panelis wajib diisi.');
      return;
    }
    if (pwd && pwd.length < 8) {
      toast.error('Kata sandi manual minimal 8 karakter (atau kosongkan agar dibuat otomatis oleh server).');
      return;
    }

    setIsCreatingPanelist(true);
    try {
      const json = await panelistsApi.create({
        username: uname,
        display_name: dname,
        ...(pwd ? { password: pwd } : {}),
      });
      if (json?.generatedPassword) {
        setOneTimeSecret({
          username: uname,
          displayName: dname,
          password: json.generatedPassword,
        });
        setCopiedOneTime(false);
      }
      toast.success(json?.message || `Akun panelis ${dname} berhasil ditambahkan.`);
      setShowAddForm(false);
      setNewPanelist({ username: '', display_name: '', password: '' });
      await fetchModalData();
    } catch (err) {
      toast.error(err?.message || 'Gagal menambahkan panelis baru.');
    } finally {
      setIsCreatingPanelist(false);
    }
  };

  const handleFieldChange = (username, field, value) => {
    setPanelists((prev) =>
      prev.map((p) => (p.username === username ? { ...p, [field]: value } : p))
    );
  };

  const handleSavePanelistRow = async (p) => {
    const pwd = (p.new_password || '').trim();
    if (pwd && pwd.length < 8) {
      toast.error(`Kata sandi baru untuk ${p.username} minimal 8 karakter.`);
      return;
    }

    setSavingUsername(p.username);
    try {
      const res = await panelistsApi.update({
        username: p.username,
        display_name: p.display_name.trim(),
        is_active: p.is_active,
        ...(pwd ? { password: pwd } : {}),
      });
      toast.success(res?.message || `Akun ${p.display_name} berhasil diperbarui.`);
      await fetchModalData();
    } catch (err) {
      toast.error(err?.message || 'Gagal memperbarui akun panelis.');
    } finally {
      setSavingUsername(null);
    }
  };

  const handleResetRandomPassword = (p) => {
    setConfirmState({
      title: `Reset Kata Sandi "${p.display_name}"`,
      message: `Buat kata sandi acak baru (12 karakter) untuk akun "${p.username}"?\nKata sandi lama tidak akan berlaku lagi dan sandi baru hanya ditampilkan sekali.`,
      confirmText: 'Reset Sandi Acak',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmState(null);
        setSavingUsername(p.username);
        try {
          const res = await panelistsApi.update({
            username: p.username,
            display_name: p.display_name.trim(),
            is_active: p.is_active,
            reset_password: true,
          });
          if (res?.generatedPassword) {
            setOneTimeSecret({
              username: p.username,
              displayName: p.display_name,
              password: res.generatedPassword,
            });
            setCopiedOneTime(false);
          }
          toast.success(res?.message || `Kata sandi ${p.display_name} berhasil direset.`);
          await fetchModalData();
        } catch (err) {
          toast.error(err?.message || 'Gagal mereset kata sandi panelis.');
        } finally {
          setSavingUsername(null);
        }
      },
    });
  };

  const handleSaveBlockPair = async (batchName) => {
    const pair = blockPairs[batchName] || { panelist_1: '', panelist_2: '' };
    if (pair.panelist_1 && pair.panelist_2 && pair.panelist_1 === pair.panelist_2) {
      toast.warning('Panelis 1 dan Panelis 2 tidak boleh sama.');
      return;
    }
    setSavingBlock(batchName);
    try {
      const res = await panelistsApi.updateBlock({
        interview_batch: batchName,
        panelist_1: pair.panelist_1,
        panelist_2: pair.panelist_2,
      });
      toast.success(res?.message || `Penugasan ${batchName} diperbarui.`);
      await onRefreshRegistrations?.();
    } catch (err) {
      toast.error(err?.message || `Gagal menyimpan panelis untuk ${batchName}.`);
    } finally {
      setSavingBlock(null);
    }
  };

  const handleApplySchedulePreset = () => {
    setConfirmState({
      title: `Terapkan Jadwal Preset (${presetScheduleCount} Kandidat)`,
      message: `Sistem akan mencocokkan ${presetScheduleCount} kandidat jadwal wawancara BUKTY pada database, menetapkan tanggal & blok (Blok 01–10), serta mempromosikan kandidat "Pending" menjadi "Lolos Administrasi". Lanjutkan?`,
      confirmText: 'Terapkan Jadwal',
      variant: 'success',
      onConfirm: async () => {
        setConfirmState(null);
        setIsApplyingPreset(true);
        try {
          const res = await panelistsApi.assignSchedule();
          setAssignReport(res);
          toast.success(res?.message || 'Jadwal wawancara preset berhasil diterapkan.');
          await onRefreshRegistrations?.();
        } catch (err) {
          toast.error(err?.message || 'Gagal menerapkan jadwal wawancara preset.');
        } finally {
          setIsApplyingPreset(false);
        }
      },
    });
  };

  const handleCopySafeRoster = async () => {
    const loginUrl = `${window.location.origin}/#admin`;
    const lines = [
      'Akses Portal Panelis Wawancara BUKTY 2026',
      `Tautan Login: ${loginUrl}`,
      '',
      ...panelists
        .filter((p) => p.is_active)
        .map((p, idx) => `${idx + 1}. ${p.display_name} — Username: ${p.username}`),
      '',
      '(Gunakan kata sandi masing-masing atau minta Admin melakukan Reset Sandi Acak bila lupa.)',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedCreds(true);
      toast.success('Daftar tautan & username panelis disalin (tanpa kata sandi).');
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      toast.error('Gagal menyalin ke clipboard.');
    }
  };

  const handleCopyOneTimePassword = async () => {
    if (!oneTimeSecret) return;
    const text = `Portal Wawancara BUKTY: ${window.location.origin}/#admin\nAkun: ${oneTimeSecret.displayName} (${oneTimeSecret.username})\nKata Sandi Sementara: ${oneTimeSecret.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedOneTime(true);
      toast.success('Kredensial sementara berhasil disalin.');
    } catch {
      toast.error('Gagal menyalin kredensial.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={() => {
        if (!confirmState && !isApplyingPreset) onClose();
      }}
    >
      <div
        className="bg-white border-[3px] border-[#111827] w-full max-w-5xl rounded-3xl shadow-[8px_8px_0px_#111827] max-h-[92vh] flex flex-col my-auto text-[#111827] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#EFF6FF] border-b-[3px] border-[#111827] px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[#FFD60A] border-2 border-[#111827] px-2.5 py-0.5 rounded-full text-[10px] font-black mb-1">
              <KeyRound className="w-3 h-3" />
              <span>MANAJEMEN PANELIS &amp; BLOK WAWANCARA</span>
            </div>
            <h2 id={titleId} className="text-base sm:text-lg font-black font-heading">
              Kelola Akun Panelis (PBKDF2) &amp; Penugasan Blok 01–10
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal manajemen panelis"
            className="min-w-[44px] min-h-[44px] bg-white hover:bg-[#FFD60A] border-2 border-[#111827] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="bg-[#FFFDF5] border-b-2 border-[#111827]/20 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setInnerTab('accounts')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                innerTab === 'accounts'
                  ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                  : 'bg-white text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Akun Panelis ({panelists.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setInnerTab('blocks')}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border-2 text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                innerTab === 'blocks'
                  ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                  : 'bg-white text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Penugasan Blok (Blok 01–10)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleApplySchedulePreset}
            disabled={isApplyingPreset}
            className="min-h-[40px] px-3.5 py-1.5 bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer disabled:opacity-60"
          >
            <Zap className="w-3.5 h-3.5 text-[#FFD60A]" />
            <span>
              {isApplyingPreset
                ? 'Menerapkan Jadwal...'
                : `Terapkan Jadwal Preset (${presetScheduleCount})`}
            </span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {oneTimeSecret && (
            <div
              role="status"
              className="bg-[#FEF9C3] border-[2.5px] border-[#111827] rounded-2xl p-4 shadow-[4px_4px_0px_#111827] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 text-xs">
                <div className="font-black text-[#111827] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700" />
                  <span>
                    Kata Sandi Sementara untuk {oneTimeSecret.displayName} ({oneTimeSecret.username})
                  </span>
                </div>
                <p className="font-bold text-gray-700">
                  Catat atau salin sekarang — server menyimpan hash PBKDF2-SHA256 sehingga sandi ini{' '}
                  <strong>tidak akan ditampilkan lagi</strong>.
                </p>
                <div className="inline-block bg-white border-2 border-[#111827] rounded-lg px-3 py-1 font-mono-code font-black text-sm text-[#1D4ED8] select-all">
                  {oneTimeSecret.password}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyOneTimePassword}
                  className="btn-primary min-h-[40px] py-1.5 px-3 text-xs"
                >
                  {copiedOneTime ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedOneTime ? 'Tersalin' : 'Salin Kredensial'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOneTimeSecret(null)}
                  className="btn-secondary min-h-[40px] py-1.5 px-3 text-xs"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}

          {assignReport && (
            <div className="bg-[#DCFCE7] border-2 border-[#15803D] rounded-2xl p-3.5 text-xs space-y-1">
              <div className="font-black text-[#14532D]">{assignReport.message}</div>
              <div className="text-[11px] font-bold text-[#14532D]">
                Cocok: {assignReport.matchedCount || 0} • Belum cocok di DB:{' '}
                {assignReport.unmatchedCount || 0}
              </div>
            </div>
          )}

          {innerTab === 'accounts' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-gray-600">
                  Semua kata sandi panelis di-hash dengan PBKDF2-SHA256 dan tidak pernah ditampilkan ulang.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySafeRoster}
                    className="btn-secondary min-h-[40px] py-1.5 px-3 text-xs"
                  >
                    {copiedCreds ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCreds ? 'Daftar Disalin' : 'Salin Link & Username'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAddPanelistForm}
                    className="btn-yellow min-h-[40px] py-1.5 px-3 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Panelis</span>
                  </button>
                </div>
              </div>

              {showAddForm && (
                <form
                  onSubmit={handleCreatePanelist}
                  className="bg-[#EFF6FF] border-2 border-[#111827] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label htmlFor="new-pan-uname" className="form-label text-[11px]">
                      Username (huruf kecil/angka)
                    </label>
                    <input
                      id="new-pan-uname"
                      type="text"
                      value={newPanelist.username}
                      onChange={(e) =>
                        setNewPanelist((prev) => ({ ...prev, username: e.target.value }))
                      }
                      className="form-input text-xs font-mono-code font-bold bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="new-pan-dname" className="form-label text-[11px]">
                      Nama Tampilan
                    </label>
                    <input
                      id="new-pan-dname"
                      type="text"
                      value={newPanelist.display_name}
                      onChange={(e) =>
                        setNewPanelist((prev) => ({ ...prev, display_name: e.target.value }))
                      }
                      className="form-input text-xs font-bold bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="new-pan-pwd" className="form-label text-[11px]">
                      Sandi Opsional (kosong = acak 12 karakter)
                    </label>
                    <input
                      id="new-pan-pwd"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Kosongkan untuk acak otomatis"
                      value={newPanelist.password}
                      onChange={(e) =>
                        setNewPanelist((prev) => ({ ...prev, password: e.target.value }))
                      }
                      className="form-input text-xs font-bold bg-white"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={isCreatingPanelist}
                      className="btn-primary min-h-[40px] py-2 px-3 text-xs flex-1"
                    >
                      {isCreatingPanelist ? 'Membuat...' : 'Buat Akun'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="btn-secondary min-h-[40px] py-2 px-3 text-xs"
                    >
                      Batal
                    </button>
                  </div>
                </form>
              )}

              <div className="border-2 border-[#111827] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#EFF6FF] border-b-2 border-[#111827] text-[10px] font-black uppercase">
                      <tr>
                        <th className="p-3">Username</th>
                        <th className="p-3">Nama Tampilan</th>
                        <th className="p-3">Progres Nilai</th>
                        <th className="p-3">Status Akun</th>
                        <th className="p-3">Set Sandi Baru (Opsional)</th>
                        <th className="p-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 font-semibold">
                      {loading && panelists.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-gray-600 font-bold">
                            Memuat daftar panelis...
                          </td>
                        </tr>
                      ) : panelists.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-6 text-center text-gray-600 font-bold">
                            Belum ada akun panelis.
                          </td>
                        </tr>
                      ) : (
                        panelists.map((p) => {
                          const stat = panelistStats[p.username.toLowerCase()] || {
                            assigned: 0,
                            assessed: 0,
                          };
                          const isSavingThis = savingUsername === p.username;
                          return (
                            <tr key={p.username} className="hover:bg-[#FFFDF5]">
                              <td className="p-3 font-mono-code font-black text-[#1D4ED8]">
                                {p.username}
                              </td>
                              <td className="p-3">
                                <input
                                  type="text"
                                  aria-label={`Nama tampilan ${p.username}`}
                                  value={p.display_name}
                                  onChange={(e) =>
                                    handleFieldChange(p.username, 'display_name', e.target.value)
                                  }
                                  className="form-input py-1.5 px-2.5 text-xs font-bold"
                                />
                              </td>
                              <td className="p-3">
                                <span className="font-mono-code font-black text-[#111827]">
                                  {stat.assessed} / {stat.assigned}
                                </span>{' '}
                                <span className="text-[11px] text-gray-600">kandidat</span>
                              </td>
                              <td className="p-3">
                                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(p.is_active)}
                                    onChange={(e) =>
                                      handleFieldChange(p.username, 'is_active', e.target.checked)
                                    }
                                    className="form-checkbox cursor-pointer"
                                  />
                                  <span
                                    className={`text-[11px] font-black ${
                                      p.is_active ? 'text-[#15803D]' : 'text-red-700'
                                    }`}
                                  >
                                    {p.is_active ? 'Aktif' : 'Nonaktif'}
                                  </span>
                                </label>
                              </td>
                              <td className="p-3">
                                <input
                                  type="password"
                                  autoComplete="new-password"
                                  aria-label={`Sandi baru ${p.username}`}
                                  placeholder="Set Sandi Baru (min. 8)"
                                  value={p.new_password || ''}
                                  onChange={(e) =>
                                    handleFieldChange(p.username, 'new_password', e.target.value)
                                  }
                                  className="form-input py-1.5 px-2.5 text-xs font-bold"
                                />
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleSavePanelistRow(p)}
                                    disabled={isSavingThis}
                                    className="min-h-[36px] px-2.5 py-1.5 bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white border-2 border-[#111827] rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                  >
                                    <Save className="w-3 h-3" />
                                    <span>Simpan</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResetRandomPassword(p)}
                                    disabled={isSavingThis}
                                    className="min-h-[36px] px-2.5 py-1.5 bg-[#FFD60A] hover:bg-[#F59E0B] text-[#111827] border-2 border-[#111827] rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer disabled:opacity-60"
                                    title="Buat kata sandi acak baru di server"
                                  >
                                    <RefreshCw className={`w-3 h-3 ${isSavingThis ? 'animate-spin' : ''}`} />
                                    <span>Reset Sandi Acak</span>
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
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {blocksMeta.map((b) => {
                const pair = blockPairs[b.batch] || { panelist_1: '', panelist_2: '' };
                const blockRegs = registrations.filter(
                  (r) => (r.interview_batch || '').toLowerCase() === b.batch.toLowerCase()
                );
                const isSavingThis = savingBlock === b.batch;

                return (
                  <div
                    key={b.batch}
                    className="bg-[#FFFDF5] border-2 border-[#111827] rounded-2xl p-4 shadow-[3px_3px_0px_#111827] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded bg-[#FFD60A] border border-[#111827] text-[10px] font-black">
                          {b.batch} • {b.range_label}
                        </span>
                        <div className="text-xs font-black mt-1 text-[#111827]">{b.date_label}</div>
                      </div>
                      <span className="text-[11px] font-mono-code font-black text-[#1D4ED8] bg-white px-2 py-0.5 rounded-lg border border-[#111827]">
                        {blockRegs.length} kandidat
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-black text-gray-600 uppercase block mb-1">
                          Panelis 1
                        </label>
                        <select
                          aria-label={`Panelis 1 ${b.batch}`}
                          value={pair.panelist_1}
                          onChange={(e) =>
                            setBlockPairs((prev) => ({
                              ...prev,
                              [b.batch]: { ...pair, panelist_1: e.target.value },
                            }))
                          }
                          className="form-input py-1.5 text-xs font-bold bg-white cursor-pointer"
                        >
                          <option value="">— Kosong —</option>
                          {panelists.map((p) => (
                            <option key={p.username} value={p.username}>
                              {p.display_name} ({p.username})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-black text-gray-600 uppercase block mb-1">
                          Panelis 2
                        </label>
                        <select
                          aria-label={`Panelis 2 ${b.batch}`}
                          value={pair.panelist_2}
                          onChange={(e) =>
                            setBlockPairs((prev) => ({
                              ...prev,
                              [b.batch]: { ...pair, panelist_2: e.target.value },
                            }))
                          }
                          className="form-input py-1.5 text-xs font-bold bg-white cursor-pointer"
                        >
                          <option value="">— Kosong —</option>
                          {panelists.map((p) => (
                            <option key={p.username} value={p.username}>
                              {p.display_name} ({p.username})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveBlockPair(b.batch)}
                      disabled={isSavingThis}
                      className="btn-primary w-full min-h-[40px] py-1.5 text-xs disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingThis ? 'Menyimpan...' : `Simpan Penugasan ${b.batch}`}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        variant={confirmState?.variant}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm?.()}
      />
    </div>
  );
}
