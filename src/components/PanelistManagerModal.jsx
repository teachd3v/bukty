import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import {
  DEFAULT_PANELISTS,
  DEFAULT_INTERVIEW_BLOCKS,
  INTERVIEW_SCHEDULE_PRESET,
} from '../utils/interviewSchedulePreset';
import { parseInterviewJson, calculateSingleEvaluation } from '../utils/buktyConfig';

export default function PanelistManagerModal({ isOpen, onClose, registrations, onRefreshRegistrations }) {
  const [innerTab, setInnerTab] = useState('accounts'); // 'accounts' | 'blocks'
  const [panelists, setPanelists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingUsername, setSavingUsername] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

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
  const [newPanelist, setNewPanelist] = useState({ username: '', display_name: '', password: '' });
  const [isCreatingPanelist, setIsCreatingPanelist] = useState(false);

  const openAddPanelistForm = () => {
    const nextNum = panelists.length + 1;
    setNewPanelist({
      username: `panelis${nextNum}`,
      display_name: `Panelis ${nextNum}`,
      password: `buktypanelis${nextNum}`,
    });
    setShowAddForm(true);
  };

  const handleCreatePanelist = async (e) => {
    e.preventDefault();
    if (!newPanelist.username.trim() || !newPanelist.display_name.trim() || !newPanelist.password.trim()) {
      alert('Username, Nama Tampilan, dan Kata Sandi wajib diisi.');
      return;
    }
    setIsCreatingPanelist(true);
    try {
      const res = await fetch('/api/admin/panelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_panelist',
          username: newPanelist.username.trim().toLowerCase(),
          display_name: newPanelist.display_name.trim(),
          password: newPanelist.password.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setShowAddForm(false);
        await fetchPanelists();
        if (onRefreshRegistrations) await onRefreshRegistrations();
      } else {
        alert(`Gagal menambah panelis: ${json.message || 'Error'}`);
      }
    } catch (err) {
      alert(`Error: ${err.message}`);
    } finally {
      setIsCreatingPanelist(false);
    }
  };

  const fetchPanelists = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/panelists', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data) && json.data.length > 0) {
        setPanelists(json.data);
      } else {
        setPanelists(
          DEFAULT_PANELISTS.map((p, idx) => ({
            id: idx + 1,
            username: p.username,
            display_name: p.display_name,
            password: p.default_password,
            is_active: 1,
          }))
        );
      }
    } catch (e) {
      setPanelists(
        DEFAULT_PANELISTS.map((p, idx) => ({
          id: idx + 1,
          username: p.username,
          display_name: p.display_name,
          password: p.default_password,
          is_active: 1,
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchPanelists();
      // Sync block assignments from existing DB if present (preserving intentionally cleared blocks)
      const detected = {};
      DEFAULT_INTERVIEW_BLOCKS.forEach((b) => {
        const sample = registrations.find((r) => r.interview_batch === b.batch);
        detected[b.batch] = {
          panelist_1: sample ? (sample.panelist_1 || '') : b.panelist_1,
          panelist_2: sample ? (sample.panelist_2 || '') : (b.panelist_2 || ''),
        };
      });
      setBlockPairs(detected);
    }
  }, [isOpen, registrations]);

  if (!isOpen) return null;

  const handleFieldChange = (username, field, value) => {
    setPanelists((prev) =>
      prev.map((p) => (p.username === username ? { ...p, [field]: value } : p))
    );
  };

  const handleSavePanelist = async (p) => {
    setSavingUsername(p.username);
    try {
      const res = await fetch('/api/admin/panelists', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: p.username,
          display_name: p.display_name,
          password: p.password,
          is_active: Boolean(Number(p.is_active)),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(`Gagal menyimpan: ${json.message || 'Error'}`);
      }
    } catch (e) {
      alert(`Gagal terhubung ke server: ${e.message}`);
    } finally {
      setSavingUsername(null);
    }
  };

  const handleCopyAllCredentials = async () => {
    const loginUrl = `${window.location.origin}/#admin`;
    const lines = [
      '*AKSES LOGIN PANELIS WAWANCARA BUKTY (30 Nov – 2 Des 2026)*',
      `Link Login: ${loginUrl}`,
      '',
      ...panelists.map(
        (p) =>
          `• *${p.display_name}* (Akun: \`${p.username}\`) — Sandi: \`${p.password}\``
      ),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch (e) {
      alert(lines.join('\n'));
    }
  };

  const handleApplyExcelPreset = async (useCleanDefault10PerPanelist = true) => {
    const ok = window.confirm(
      `Terapkan jadwal wawancara untuk 100 pendaftar (10 Blok × 10 Pendaftar • 30 Nov – 2 Des 2026)?\n\n` +
        `Setiap panelis (Panelis 1 – Panelis 10) akan mendapat tepat 10 pendaftar, dan Panelis 11 sebagai cadangan/standby.`
    );
    if (!ok) return;

    setIsApplyingPreset(true);
    setAssignReport(null);
    try {
      const entriesPayload = INTERVIEW_SCHEDULE_PRESET.map((entry) => {
        if (useCleanDefault10PerPanelist) {
          return { ...entry };
        }
        const pair = blockPairs[entry.interview_batch];
        return {
          ...entry,
          panelist_1: pair?.panelist_1 || entry.panelist_1,
          panelist_2: pair?.panelist_2 !== undefined ? pair.panelist_2 : entry.panelist_2,
        };
      });

      const res = await fetch('/api/admin/panelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'assign_schedule',
          entries: entriesPayload,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setAssignReport(json);
        if (onRefreshRegistrations) await onRefreshRegistrations();
      } else {
        alert(`Gagal menerapkan jadwal: ${json.message || 'Error'}`);
      }
    } catch (e) {
      alert(`Gagal terhubung ke server: ${e.message}`);
    } finally {
      setIsApplyingPreset(false);
    }
  };

  const handleSaveBlockPair = async (batch) => {
    const pair = blockPairs[batch] || { panelist_1: '', panelist_2: '' };
    if (pair.panelist_1 && pair.panelist_2 && pair.panelist_1 === pair.panelist_2) {
      alert('Panelis 1 dan Panelis 2 dalam satu blok tidak boleh akun yang sama.');
      return;
    }

    setSavingBlock(batch);
    try {
      const res = await fetch('/api/admin/panelists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_block_panelists',
          interview_batch: batch,
          panelist_1: pair.panelist_1 || '',
          panelist_2: pair.panelist_2 || '',
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (onRefreshRegistrations) await onRefreshRegistrations();
        alert(json.message);
      } else {
        alert(`Gagal menyimpan blok: ${json.message || 'Error'}`);
      }
    } catch (e) {
      alert(`Error: ${e.message}`);
    } finally {
      setSavingBlock(null);
    }
  };

  const getPanelistStats = (username) => {
    const assigned = registrations.filter(
      (r) => r.panelist_1 === username || r.panelist_2 === username
    );
    const assessed = assigned.filter((r) => {
      const parsed = parseInterviewJson(r.interview_json);
      const personal = parsed.panelistEvaluations?.[username];
      return personal ? calculateSingleEvaluation(personal).isAssessed : false;
    });
    return { assigned: assigned.length, assessed: assessed.length };
  };

  const totalScheduledInDb = registrations.filter((r) => r.panelist_1 || r.panelist_2).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border-[3px] border-[#111827] w-full max-w-5xl rounded-3xl shadow-[8px_8px_0px_#111827] max-h-[92vh] flex flex-col my-auto overflow-hidden">
        {/* Header */}
        <div className="bg-[#EFF6FF] px-5 py-4 border-b-2 border-[#111827] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[#FFD60A] border border-[#111827] rounded-md text-[9.5px] font-black uppercase">
              <Users className="w-3 h-3" />
              <span>MANAJEMEN {panelists.length} PANELIS &amp; JADWAL 10 BLOK</span>
            </span>
            <h3 className="text-base sm:text-lg font-black text-[#111827] mt-1">
              Kelola Akun Panelis &amp; Pembagian Jadwal Wawancara (30 Nov – 2 Des)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-white border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tab Switcher */}
        <div className="px-5 py-2.5 bg-[#FFFDF5] border-b-2 border-[#111827]/15 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setInnerTab('accounts')}
              className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1.5 ${
                innerTab === 'accounts'
                  ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                  : 'bg-white text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Akun Panelis ({panelists.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('blocks')}
              className={`px-3 py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer flex items-center gap-1.5 ${
                innerTab === 'blocks'
                  ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                  : 'bg-white text-[#111827] border-[#111827]/40 hover:bg-[#EFF6FF]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Jadwal 10 Blok ({totalScheduledInDb}/100 Terpetakan)</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {innerTab === 'accounts' && (
              <button
                type="button"
                onClick={openAddPanelistForm}
                className="px-3 py-1.5 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] text-xs font-black flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>+ Tambah Panelis</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopyAllCredentials}
              className="px-3 py-1.5 rounded-xl bg-[#FFD60A] hover:bg-[#1D4ED8] text-[#111827] hover:text-white border-2 border-[#111827] text-xs font-black flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCreds ? 'Kredensial Disalin!' : 'Salin Semua Login (WA)'}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {innerTab === 'accounts' && (
            <div className="space-y-3">
              {showAddForm && (
                <form
                  onSubmit={handleCreatePanelist}
                  className="bg-[#DCFCE7] border-2 border-[#15803D] p-3.5 rounded-2xl space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-xs text-[#14532D] uppercase">
                      Tambah Akun Panelis Baru (Otomatis Muncul di Halaman Login &amp; Jadwal)
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="text-xs font-black text-gray-600 hover:text-red-600 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Username (cth: panelis12)"
                      value={newPanelist.username}
                      onChange={(e) => setNewPanelist((prev) => ({ ...prev, username: e.target.value }))}
                      className="form-input py-1.5 px-2.5 text-xs font-mono-code font-bold bg-white"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Nama Tampilan (cth: Panelis 12)"
                      value={newPanelist.display_name}
                      onChange={(e) => setNewPanelist((prev) => ({ ...prev, display_name: e.target.value }))}
                      className="form-input py-1.5 px-2.5 text-xs font-bold bg-white"
                      required
                    />
                    <input
                      type="text"
                      placeholder="Kata Sandi Login"
                      value={newPanelist.password}
                      onChange={(e) => setNewPanelist((prev) => ({ ...prev, password: e.target.value }))}
                      className="form-input py-1.5 px-2.5 text-xs font-mono-code font-bold bg-white"
                      required
                    />
                    <button
                      type="submit"
                      disabled={isCreatingPanelist}
                      className="px-3 py-1.5 bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] rounded-xl text-xs font-black cursor-pointer disabled:opacity-60"
                    >
                      {isCreatingPanelist ? 'Menyimpan...' : 'Simpan Panelis Baru'}
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-[#EFF6FF] border-2 border-[#111827] p-3 rounded-2xl text-xs font-semibold text-[#1E3A8A]">
                Setiap panelis login lewat halaman <strong>/#admin</strong> dengan memilih akunnya. Mereka <strong>hanya melihat jadwal wawancara</strong> pendaftar yang ditugaskan kepadanya, tanpa bisa mengubah status final atau menghapus data.
              </div>

              {loading ? (
                <div className="py-10 text-center text-xs font-bold text-gray-500">Memuat daftar panelis...</div>
              ) : (
                <div className="overflow-x-auto border-2 border-[#111827] rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#EFF6FF] border-b-2 border-[#111827] font-black text-[10px] uppercase">
                      <tr>
                        <th className="p-2.5">Username</th>
                        <th className="p-2.5">Nama Tampilan / Pewawancara</th>
                        <th className="p-2.5">Kata Sandi Login</th>
                        <th className="p-2.5 text-center">Beban &amp; Progres</th>
                        <th className="p-2.5 text-center">Aktif</th>
                        <th className="p-2.5 text-center">Simpan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 font-semibold">
                      {panelists.map((p) => {
                        const st = getPanelistStats(p.username);
                        return (
                          <tr key={p.username} className="hover:bg-[#FFFDF5]">
                            <td className="p-2.5 font-mono-code font-black text-[#1D4ED8]">{p.username}</td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                value={p.display_name || ''}
                                onChange={(e) => handleFieldChange(p.username, 'display_name', e.target.value)}
                                className="form-input py-1 px-2 text-xs font-bold bg-white"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                value={p.password || ''}
                                onChange={(e) => handleFieldChange(p.username, 'password', e.target.value)}
                                className="form-input py-1 px-2 text-xs font-mono-code font-bold bg-white"
                              />
                            </td>
                            <td className="p-2.5 text-center">
                              <span className="inline-block px-2 py-0.5 rounded-lg bg-[#FEF9C3] border border-[#111827] font-mono-code font-black text-[10px]">
                                {st.assessed} / {st.assigned} Dinilai
                              </span>
                            </td>
                            <td className="p-2.5 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(Number(p.is_active))}
                                onChange={(e) => handleFieldChange(p.username, 'is_active', e.target.checked ? 1 : 0)}
                                className="accent-[#15803D] w-4 h-4 cursor-pointer"
                              />
                            </td>
                            <td className="p-2.5 text-center">
                              <button
                                type="button"
                                disabled={savingUsername === p.username}
                                onClick={() => handleSavePanelist(p)}
                                className="px-2.5 py-1 bg-[#15803D] hover:bg-[#14532D] text-white border border-[#111827] rounded-lg text-[10px] font-black inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                              >
                                <Save className="w-3 h-3" />
                                <span>{savingUsername === p.username ? '...' : 'Simpan'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {innerTab === 'blocks' && (
            <div className="space-y-4">
              {/* 1-Click Sync Card */}
              <div className="bg-[#DCFCE7] border-2 border-[#15803D] p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="font-black text-xs sm:text-sm text-[#14532D]">
                    Sinkronisasi Otomatis Jadwal 100 Pendaftar (Jadwal_Wawancara.xlsx)
                  </h4>
                  <p className="text-[11px] font-bold text-[#15803D]">
                    Memetakan 100 pendaftar ke 10 Blok (10 pendaftar/blok, 30 Nov – 2 Des 2026) sesuai pasangan 2 panelis di tabel bawah. Mencocokkan Nama + Perguruan Tinggi agar nama ganda tetap akurat.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isApplyingPreset}
                  onClick={() => handleApplyExcelPreset(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] shadow-[3px_3px_0px_#111827] text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isApplyingPreset ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Zap className="w-4 h-4 text-[#FFD60A]" />
                  )}
                  <span>{isApplyingPreset ? 'Memetakan...' : 'Terapkan Jadwal (10/Panelis)'}</span>
                </button>
              </div>

              {assignReport && (
                <div className="bg-[#FEF9C3] border-2 border-[#111827] p-3.5 rounded-2xl text-xs space-y-2">
                  <div className="font-black text-[#111827]">
                    Hasil Pemetaan: <span className="text-[#15803D]">{assignReport.matchedCount} Cocok</span> •{' '}
                    <span className="text-red-600">{assignReport.unmatchedCount} Belum Cocok</span>
                  </div>
                  {assignReport.unmatched && assignReport.unmatched.length > 0 && (
                    <div className="text-[11px] font-semibold text-red-800 space-y-1">
                      <div className="flex items-center gap-1 font-black">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Daftar nama belum cocok di DB (cek ejaan):</span>
                      </div>
                      <ul className="list-disc pl-5 max-h-28 overflow-y-auto">
                        {assignReport.unmatched.map((u) => (
                          <li key={u.no}>
                            #{u.no} ({u.batch}) — <strong>{u.nama}</strong> ({u.perguruan_tinggi})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* 10-Block Assignment Table */}
              <div className="overflow-x-auto border-2 border-[#111827] rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#EFF6FF] border-b-2 border-[#111827] font-black text-[10px] uppercase">
                    <tr>
                      <th className="p-2.5">Blok</th>
                      <th className="p-2.5">Hari &amp; Tanggal</th>
                      <th className="p-2.5 text-center">No. Urut</th>
                      <th className="p-2.5 text-center">Di DB</th>
                      <th className="p-2.5">Panelis Utama</th>
                      <th className="p-2.5">Co-Panelis (Opsional)</th>
                      <th className="p-2.5 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 font-semibold">
                    {DEFAULT_INTERVIEW_BLOCKS.map((b) => {
                      const pair = blockPairs[b.batch] || { panelist_1: b.panelist_1, panelist_2: b.panelist_2 || '' };
                      const dbCount = registrations.filter((r) => r.interview_batch === b.batch).length;
                      return (
                        <tr key={b.batch} className="hover:bg-[#FFFDF5]">
                          <td className="p-2.5 font-mono-code font-black text-[#1D4ED8]">{b.batch}</td>
                          <td className="p-2.5 font-bold">{b.date_label}</td>
                          <td className="p-2.5 text-center font-mono-code text-[11px]">{b.range_label}</td>
                          <td className="p-2.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded font-mono-code font-black text-[10px] border ${
                                dbCount >= b.count
                                  ? 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]'
                                  : 'bg-gray-100 text-gray-600 border-gray-300'
                              }`}
                            >
                              {dbCount}/{b.count}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <select
                              value={pair.panelist_1 || ''}
                              onChange={(e) =>
                                setBlockPairs((prev) => ({
                                  ...prev,
                                  [b.batch]: { ...pair, panelist_1: e.target.value },
                                }))
                              }
                              className="form-input py-1 px-2 text-xs font-bold bg-white"
                            >
                              <option value="">— Belum Diatur (Kosong) —</option>
                              {panelists.map((p) => (
                                <option key={p.username} value={p.username}>
                                  {p.display_name} ({p.username})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5">
                            <select
                              value={pair.panelist_2 || ''}
                              onChange={(e) =>
                                setBlockPairs((prev) => ({
                                  ...prev,
                                  [b.batch]: { ...pair, panelist_2: e.target.value },
                                }))
                              }
                              className="form-input py-1 px-2 text-xs font-bold bg-white"
                            >
                              <option value="">— Opsional (1 Panelis) —</option>
                              {panelists.map((p) => (
                                <option key={p.username} value={p.username}>
                                  {p.display_name} ({p.username})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              disabled={savingBlock === b.batch}
                              onClick={() => handleSaveBlockPair(b.batch)}
                              className="px-2.5 py-1 bg-[#FFD60A] hover:bg-[#1D4ED8] text-[#111827] hover:text-white border border-[#111827] rounded-lg text-[10px] font-black cursor-pointer disabled:opacity-60 transition-colors"
                            >
                              {savingBlock === b.batch ? '...' : 'Simpan'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
