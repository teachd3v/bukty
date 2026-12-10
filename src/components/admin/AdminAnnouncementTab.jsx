import React, { useState, useMemo } from 'react';
import {
  Calendar,
  CheckCircle,
  ExternalLink,
  Eye,
  FileText,
  RotateCcw,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {
  SCHEDULE_EVENTS,
  formatShortDateRangeId,
  matchCandidateByNameAndCampus,
  normalizeTimelineEvents,
  sanitizeExternalUrl,
  toWibIso,
} from '../../utils/buktyConfig';
import { announcementApi, uploadApi } from '../../services/apiClient';
import { useToast } from '../ui/ToastProvider';
import ConfirmModal from '../ui/ConfirmModal';

export default function AdminAnnouncementTab({
  registrations,
  timelineEvents,
  setTimelineEvents,
  registrationDeadline,
  setRegistrationDeadline,
  showAnnouncementMenus,
  setShowAnnouncementMenus,
  announcementTime,
  setAnnouncementTime,
  file1,
  setFile1,
  file2,
  setFile2,
  file3,
  setFile3,
  waGroupAdminUrl,
  setWaGroupAdminUrl,
  pantukhirTime,
  setPantukhirTime,
  pantukhirFile,
  setPantukhirFile,
  waGroupPantukhirUrl,
  setWaGroupPantukhirUrl,
  pantukhirPreset,
  pantukhirPresetReport,
  isApplyingPantukhirPreset,
  resetNonListedPantukhir,
  setResetNonListedPantukhir,
  onApplyPantukhirPreset,
}) {
  const toast = useToast();
  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState({ file1: false, file2: false, file3: false });
  const [isUploadingPantukhirFile, setIsUploadingPantukhirFile] = useState(false);
  const [showPantukhirPresetList, setShowPantukhirPresetList] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  const handleTimelineFieldChange = (index, field, value) => {
    setTimelineEvents((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const next = { ...item, [field]: value };
        if (field === 'startDate' || field === 'endDate') {
          const startDate = next.startDate || item.startDate;
          let endDate = next.endDate || startDate;
          if (endDate < startDate) {
            endDate = startDate;
          }
          next.startDate = startDate;
          next.endDate = endDate;
          next.startIso = `${startDate}T00:00:00+07:00`;
          next.endIso = `${endDate}T23:59:59+07:00`;
          next.date = formatShortDateRangeId(startDate, endDate) || item.date;

          if (index === 0 && (field === 'endDate' || (field === 'startDate' && endDate === startDate))) {
            const currentTimePart = (registrationDeadline || '2026-11-25T23:59').split('T')[1] || '23:59';
            setRegistrationDeadline(`${endDate}T${currentTimePart}`);
          }
        }
        return next;
      })
    );
  };

  const handleSaveAnnouncementConfig = async () => {
    if (waGroupAdminUrl && !sanitizeExternalUrl(waGroupAdminUrl)) {
      toast.error('Link Grup WA Konfirmasi harus berupa URL https:// yang valid.');
      return;
    }
    if (waGroupPantukhirUrl && !sanitizeExternalUrl(waGroupPantukhirUrl)) {
      toast.error('Link Grup WA Penerima harus berupa URL https:// yang valid.');
      return;
    }

    setIsSavingAnnouncement(true);
    try {
      const normalizedTimeline = normalizeTimelineEvents(timelineEvents);
      await announcementApi.save({
        publish_time: announcementTime ? toWibIso(announcementTime, '', '00') : '',
        file1_name: file1.name,
        file1_url: file1.url,
        file2_name: file2.name,
        file2_url: file2.url,
        file3_name: file3.name,
        file3_url: file3.url,
        wa_group_admin_url: waGroupAdminUrl,
        pantukhir_publish_time: pantukhirTime ? toWibIso(pantukhirTime, '', '00') : '',
        pantukhir_file_name: pantukhirFile.name,
        pantukhir_file_url: pantukhirFile.url,
        wa_group_pantukhir_url: waGroupPantukhirUrl,
        timeline_json: JSON.stringify(normalizedTimeline),
        registration_deadline: toWibIso(registrationDeadline),
        show_announcement_menus: showAnnouncementMenus ? 1 : 0,
      });
      setTimelineEvents(normalizedTimeline);
      toast.success('Pengaturan jadwal timeline & pengumuman BUKTY berhasil disimpan!');
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan pengaturan pengumuman.');
    } finally {
      setIsSavingAnnouncement(false);
    }
  };

  const handleAnnouncementFileUpload = async (fileKey, file) => {
    if (fileKey === 'pantukhir') setIsUploadingPantukhirFile(true);
    else setIsUploadingFile((prev) => ({ ...prev, [fileKey]: true }));

    try {
      const json = await uploadApi.uploadFile(file, 'announcement');
      const fileData = { name: file.name, url: json.fileUrl };
      if (fileKey === 'file1') setFile1(fileData);
      if (fileKey === 'file2') setFile2(fileData);
      if (fileKey === 'file3') setFile3(fileData);
      if (fileKey === 'pantukhir') setPantukhirFile(fileData);
      toast.success('Berkas PDF berhasil diunggah. Klik "Simpan Pengaturan Pengumuman" untuk menyimpan.');
    } catch (err) {
      toast.error(err?.message || 'Gagal mengunggah berkas.');
    } finally {
      if (fileKey === 'pantukhir') setIsUploadingPantukhirFile(false);
      else setIsUploadingFile((prev) => ({ ...prev, [fileKey]: false }));
    }
  };

  const executeDeleteAnnouncementFile = async (fileKey) => {
    if (fileKey === 'pantukhir') setIsUploadingPantukhirFile(true);
    else setIsUploadingFile((prev) => ({ ...prev, [fileKey]: true }));

    try {
      await announcementApi.deleteFile(fileKey);
      if (fileKey === 'file1') setFile1({ name: '', url: '' });
      if (fileKey === 'file2') setFile2({ name: '', url: '' });
      if (fileKey === 'file3') setFile3({ name: '', url: '' });
      if (fileKey === 'pantukhir') setPantukhirFile({ name: '', url: '' });

      const inputEl = document.getElementById(`upload-ann-${fileKey}`);
      if (inputEl) inputEl.value = '';
      toast.success('Dokumen pengumuman berhasil dihapus.');
    } catch (err) {
      toast.error(err?.message || 'Gagal menghapus dokumen.');
    } finally {
      if (fileKey === 'pantukhir') setIsUploadingPantukhirFile(false);
      else setIsUploadingFile((prev) => ({ ...prev, [fileKey]: false }));
    }
  };

  const previewRows = useMemo(() => {
    if (!showPantukhirPresetList || !Array.isArray(pantukhirPreset)) return [];
    const usedIds = new Set();
    return pantukhirPreset.map((entry) => {
      const matchedReg = matchCandidateByNameAndCampus(entry, registrations, usedIds);
      if (matchedReg) usedIds.add(matchedReg.id);
      return { ...entry, matchedReg };
    });
  }, [showPantukhirPresetList, pantukhirPreset, registrations]);

  const diterimaCountNow = registrations.filter((r) => r.status_seleksi === 'Diterima').length;
  const isExactPresetCount = pantukhirPreset.length > 0 && diterimaCountNow === pantukhirPreset.length;

  return (
    <div className="space-y-6">
      {/* CARD A: FLEXIBLE TIMELINE */}
      <div className="bg-white border-[3px] border-[#111827] p-6 sm:p-8 rounded-3xl shadow-[6px_6px_0px_#111827] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111827] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[#FFD60A] border-2 border-[#111827] px-2.5 py-0.5 rounded-full text-[10px] font-black mb-1.5">
              <Calendar className="w-3 h-3" />
              <span>DINAMIS KE LANDING PAGE &amp; SERVER</span>
            </div>
            <h3 className="font-black text-lg">Pengaturan Timeline Seleksi &amp; Batas Pendaftaran</h3>
            <p className="text-xs font-semibold text-gray-600">
              Setiap perubahan tanggal di sini otomatis memperbarui Hero, Marquee, Timeline, FAQ, CTA, dan kunci batas pendaftaran di server.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setConfirmState({
                  title: 'Reset Jadwal Default',
                  message: 'Kembalikan seluruh 7 tahapan timeline & batas pendaftaran ke jadwal default?',
                  confirmText: 'Ya, Reset',
                  variant: 'danger',
                  onConfirm: () => {
                    setTimelineEvents(SCHEDULE_EVENTS.map((item) => ({ ...item })));
                    setRegistrationDeadline('2026-11-25T23:59');
                    setConfirmState(null);
                    toast.info('Timeline dikembalikan ke jadwal default.');
                  },
                })
              }
              className="btn-secondary py-2 px-3 text-[11px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAnnouncementConfig}
              disabled={isSavingAnnouncement}
              className="btn-primary py-2 px-4 text-[11px] disabled:opacity-60"
            >
              <CheckCircle className="w-3.5 h-3.5 text-[#FFD60A]" />
              <span>{isSavingAnnouncement ? 'Menyimpan...' : 'Simpan Semua'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#EFF6FF] border-2 border-[#111827] p-4 rounded-2xl space-y-2">
            <label htmlFor="ann-deadline" className="form-label text-xs mb-0">
              Batas Akhir Pendaftaran (Countdown &amp; Tutup Otomatis — WIB)
            </label>
            <input
              id="ann-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              className="form-input text-xs font-bold font-mono-code bg-white"
            />
            <p className="text-[11px] font-semibold text-gray-600">
              Otomatis ikut berubah saat Tanggal Selesai Tahap 01 (Pendaftaran) diedit, dan jam tutupnya tetap bisa diatur bebas di sini.
            </p>
          </div>

          <div className="bg-[#FEF9C3]/70 border-2 border-[#111827] p-4 rounded-2xl flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-xs text-[#111827]">
                  Tampilkan Menu Pengumuman &amp; Penerima di Landing Page
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded-full border border-[#111827] ${
                    showAnnouncementMenus ? 'bg-[#15803D] text-white' : 'bg-white text-gray-700'
                  }`}
                >
                  {showAnnouncementMenus ? 'AKTIF' : 'DISEMBUNYIKAN'}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-gray-600 mt-1">
                Nyalakan saat masa pengumuman tiba agar tombol <strong>Pengumuman</strong> &amp;{' '}
                <strong>Penerima Akhir</strong> tampil di Navbar, Hero, dan Footer.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[36px]">
              <input
                type="checkbox"
                checked={showAnnouncementMenus}
                onChange={(e) => setShowAnnouncementMenus(e.target.checked)}
                className="w-4 h-4 accent-[#1D4ED8] cursor-pointer"
              />
              <span className="text-xs font-black text-[#111827]">
                {showAnnouncementMenus
                  ? 'Menu Pengumuman & Penerima Akhir sedang ditampilkan ke publik'
                  : 'Sembunyikan dulu selama masa pendaftaran'}
              </span>
            </label>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="font-black text-xs text-[#1D4ED8] uppercase tracking-wider">
              Daftar 7 Tahapan Timeline Seleksi BUKTY
            </h4>
            <span className="text-[11px] font-bold text-gray-600">
              Label tanggal otomatis diformat ke Bahasa Indonesia
            </span>
          </div>

          <div className="space-y-3">
            {timelineEvents.map((ev, idx) => (
              <div
                key={idx}
                className="bg-[#FFFDF5] border-2 border-[#111827] rounded-2xl p-3.5 sm:p-4 shadow-[3px_3px_0px_#111827] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white border-2 border-[#111827] flex items-center justify-center font-mono-code font-black text-xs">
                      0{idx + 1}
                    </span>
                    <span className="font-black text-xs text-[#111827]">{ev.title}</span>
                  </div>
                  <span className="inline-block bg-[#DBEAFE] border border-[#111827] text-[11px] font-black px-2.5 py-0.5 rounded-lg text-[#1E3A8A]">
                    Tampil: {ev.date}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-extrabold text-gray-600 uppercase mb-1">
                      Tanggal Mulai
                    </label>
                    <input
                      type="date"
                      value={ev.startDate || ''}
                      onChange={(e) => handleTimelineFieldChange(idx, 'startDate', e.target.value)}
                      className="form-input text-xs font-bold font-mono-code py-1.5 bg-white"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-extrabold text-gray-600 uppercase mb-1">
                      Tanggal Selesai
                    </label>
                    <input
                      type="date"
                      value={ev.endDate || ''}
                      min={ev.startDate || undefined}
                      onChange={(e) => handleTimelineFieldChange(idx, 'endDate', e.target.value)}
                      className="form-input text-xs font-bold font-mono-code py-1.5 bg-white"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="block text-[10px] font-extrabold text-gray-600 uppercase mb-1">
                      Nama Tahap
                    </label>
                    <input
                      type="text"
                      value={ev.title || ''}
                      onChange={(e) => handleTimelineFieldChange(idx, 'title', e.target.value)}
                      className="form-input text-xs font-bold py-1.5 bg-white"
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <label className="block text-[10px] font-extrabold text-gray-600 uppercase mb-1">
                      Deskripsi Singkat
                    </label>
                    <input
                      type="text"
                      value={ev.desc || ''}
                      onChange={(e) => handleTimelineFieldChange(idx, 'desc', e.target.value)}
                      className="form-input text-xs font-semibold py-1.5 bg-white"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CARD B: ANNOUNCEMENT & PANTUKHIR RELEASE */}
      <div className="bg-white border-[3px] border-[#111827] p-6 sm:p-8 rounded-3xl shadow-[6px_6px_0px_#111827] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#111827] pb-4">
          <div>
            <h3 className="font-black text-lg">Pengaturan Rilis Pengumuman &amp; Pantukhir BUKTY</h3>
            <p className="text-xs font-semibold text-gray-600">
              Atur waktu hitung mundur rilis halaman pengumuman, unggah berkas SK PDF, dan pasang tautan Grup WhatsApp resmi.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/#bypasspengumuman" target="_blank" rel="noreferrer" className="btn-secondary py-2 px-3 text-[11px]">
              Preview Pengumuman (Sesi Admin)
            </a>
            <a href="/#bypasspantukhir" target="_blank" rel="noreferrer" className="btn-secondary py-2 px-3 text-[11px]">
              Preview Pantukhir (Sesi Admin)
            </a>
          </div>
        </div>

        {/* Stage 1 */}
        <div className="space-y-4">
          <h4 className="font-black text-sm text-[#1D4ED8] uppercase tracking-wider">
            1. Pengumuman Lolos Administrasi (Jadwal: {timelineEvents[2]?.date || '27 Nov 2026'})
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ann-publish-time" className="form-label text-xs">
                Tanggal &amp; Waktu Rilis (WIB)
              </label>
              <input
                id="ann-publish-time"
                type="datetime-local"
                value={announcementTime}
                onChange={(e) => setAnnouncementTime(e.target.value)}
                className="form-input text-xs font-bold font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="ann-wa-admin" className="form-label text-xs">
                Link Grup WhatsApp Tahap Konfirmasi (Opsional)
              </label>
              <input
                id="ann-wa-admin"
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={waGroupAdminUrl}
                onChange={(e) => setWaGroupAdminUrl(e.target.value)}
                className="form-input text-xs font-bold"
              />
            </div>
          </div>

          <div className="space-y-3">
            {[
              { key: 'file1', label: 'Dokumen 01 — SK Hasil Tahap Administrasi BUKTY', fileObj: file1 },
              { key: 'file2', label: 'Dokumen 02 — Panduan Tahap Konfirmasi Peserta', fileObj: file2 },
              {
                key: 'file3',
                label: `Dokumen 03 — Jadwal Konfirmasi (${timelineEvents[3]?.date || '28 – 29 Nov 2026'})`,
                fileObj: file3,
              },
            ].map((item) => {
              const safeDocUrl = sanitizeExternalUrl(item.fileObj.url, { allowRelativeFiles: true });
              return (
                <div
                  key={item.key}
                  className="bg-[#EFF6FF] border-2 border-[#111827] p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div>
                    <h5 className="font-black text-xs">{item.label}</h5>
                    {item.fileObj.name && safeDocUrl ? (
                      <a
                        href={safeDocUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-mono-code font-bold text-[#15803D] underline"
                      >
                        Terunggah: {item.fileObj.name}
                      </a>
                    ) : (
                      <p className="text-[11px] text-red-700 font-bold italic">Belum ada file PDF diunggah.</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="file"
                      id={`upload-ann-${item.key}`}
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAnnouncementFileUpload(item.key, f);
                        e.target.value = '';
                      }}
                    />
                    <label htmlFor={`upload-ann-${item.key}`} className="btn-yellow py-2 px-4 text-xs cursor-pointer">
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {isUploadingFile[item.key] ? 'Memproses...' : item.fileObj.name ? 'Ganti PDF' : 'Unggah PDF'}
                      </span>
                    </label>
                    {item.fileObj.name && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Hapus Dokumen',
                            message: `Hapus "${item.fileObj.name}" dari ${item.label}?`,
                            confirmText: 'Ya, Hapus',
                            variant: 'danger',
                            onConfirm: () => {
                              setConfirmState(null);
                              executeDeleteAnnouncementFile(item.key);
                            },
                          })
                        }
                        disabled={isUploadingFile[item.key]}
                        className="inline-flex items-center gap-1.5 py-2 px-3 text-xs font-black bg-red-600 text-white border-2 border-[#111827] rounded-xl shadow-[2.5px_2.5px_0px_#111827] hover:bg-red-700 disabled:opacity-60 cursor-pointer transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t-2 border-dashed border-[#111827]/20" />

        {/* Stage 2: Pantukhir */}
        <div className="space-y-4">
          <h4 className="font-black text-sm text-[#1D4ED8] uppercase tracking-wider">
            2. Pengumuman Penerima BUKTY / Pantukhir (Jadwal: {timelineEvents[4]?.date || '30 Nov 2026'})
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ann-pantukhir-time" className="form-label text-xs">
                Tanggal &amp; Waktu Rilis Pantukhir (WIB)
              </label>
              <input
                id="ann-pantukhir-time"
                type="datetime-local"
                value={pantukhirTime}
                onChange={(e) => setPantukhirTime(e.target.value)}
                className="form-input text-xs font-bold font-mono-code"
              />
            </div>
            <div>
              <label htmlFor="ann-wa-pantukhir" className="form-label text-xs">
                Link Grup WhatsApp Penerima BUKTY (Opsional)
              </label>
              <input
                id="ann-wa-pantukhir"
                type="url"
                placeholder="https://chat.whatsapp.com/..."
                value={waGroupPantukhirUrl}
                onChange={(e) => setWaGroupPantukhirUrl(e.target.value)}
                className="form-input text-xs font-bold"
              />
            </div>
          </div>

          <div className="bg-[#FEF9C3]/70 border-2 border-[#111827] p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h5 className="font-black text-xs">SK Penetapan Penerima Program BUKTY 2027 (PDF)</h5>
              {pantukhirFile.name && sanitizeExternalUrl(pantukhirFile.url, { allowRelativeFiles: true }) ? (
                <a
                  href={sanitizeExternalUrl(pantukhirFile.url, { allowRelativeFiles: true })}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono-code font-bold text-[#15803D] underline"
                >
                  Terunggah: {pantukhirFile.name}
                </a>
              ) : (
                <p className="text-[11px] text-red-700 font-bold italic">Belum ada file SK diunggah.</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="file"
                id="upload-ann-pantukhir"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAnnouncementFileUpload('pantukhir', f);
                  e.target.value = '';
                }}
              />
              <label htmlFor="upload-ann-pantukhir" className="btn-yellow py-2 px-4 text-xs cursor-pointer">
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {isUploadingPantukhirFile ? 'Memproses...' : pantukhirFile.name ? 'Ganti SK PDF' : 'Unggah SK PDF'}
                </span>
              </label>
              {pantukhirFile.name && (
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      title: 'Hapus Dokumen SK',
                      message: `Hapus "${pantukhirFile.name}" dari SK Penetapan Penerima?`,
                      confirmText: 'Ya, Hapus',
                      variant: 'danger',
                      onConfirm: () => {
                        setConfirmState(null);
                        executeDeleteAnnouncementFile('pantukhir');
                      },
                    })
                  }
                  disabled={isUploadingPantukhirFile}
                  className="inline-flex items-center gap-1.5 py-2 px-3 text-xs font-black bg-red-600 text-white border-2 border-[#111827] rounded-xl shadow-[2.5px_2.5px_0px_#111827] hover:bg-red-700 disabled:opacity-60 cursor-pointer transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
          </div>

          {/* Mass Apply 42 Official SK Pantukhir Recipients Card */}
          <div className="bg-[#EFF6FF] border-[2.5px] border-[#111827] p-4 sm:p-5 rounded-2xl shadow-[4px_4px_0px_#111827] space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h5 className="font-black text-xs sm:text-sm text-[#111827] flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Penetapan Massal {pantukhirPreset.length || 42} Penerima Pantukhir (Sesuai SK Resmi)</span>
                </h5>
                <p className="text-[11px] font-semibold text-gray-700 leading-relaxed">
                  Otomatis mencocokkan daftar penerima resmi dari server berdasarkan{' '}
                  <strong>Nama + Perguruan Tinggi</strong> dan mengubah statusnya menjadi <strong>Diterima</strong> agar tampil di halaman{' '}
                  <code>#pantukhir</code>.
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border-2 text-[11px] font-black shrink-0 ${
                  isExactPresetCount
                    ? 'bg-[#DCFCE7] border-[#15803D] text-[#15803D]'
                    : 'bg-[#FEF9C3] border-[#111827] text-[#111827]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Status Diterima Saat Ini (#pantukhir): {diterimaCountNow} Mahasiswa</span>
              </span>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#111827] bg-white/90 border border-[#111827]/40 px-3 py-2 rounded-xl cursor-pointer select-none">
              <input
                type="checkbox"
                checked={resetNonListedPantukhir}
                onChange={(e) => setResetNonListedPantukhir(e.target.checked)}
                className="accent-[#1D4ED8] w-4 h-4 cursor-pointer"
              />
              <span>
                Reset pendaftar berstatus &quot;Diterima&quot; di luar {pantukhirPreset.length || 42} daftar SK menjadi &quot;Cadangan&quot;
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onApplyPantukhirPreset}
                disabled={isApplyingPantukhirPreset || registrations.length === 0}
                className="px-4 py-2.5 rounded-xl bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] shadow-[3px_3px_0px_#111827] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all"
              >
                <CheckCircle className="w-4 h-4 text-[#FFD60A]" />
                <span>
                  {isApplyingPantukhirPreset
                    ? 'Memproses Penerima SK...'
                    : `Terapkan ${pantukhirPreset.length || 42} Penerima SK → Status Diterima`}
                </span>
              </button>

              {pantukhirPreset.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPantukhirPresetList((v) => !v)}
                  className="btn-secondary py-2 px-3.5 text-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    {showPantukhirPresetList
                      ? `Tutup Daftar ${pantukhirPreset.length} Nama SK`
                      : `Lihat Daftar ${pantukhirPreset.length} Nama SK`}
                  </span>
                </button>
              )}

              <a href="/#bypasspantukhir" target="_blank" rel="noreferrer" className="btn-yellow py-2 px-3.5 text-xs">
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Preview #bypasspantukhir</span>
              </a>
            </div>

            {pantukhirPresetReport}

            {showPantukhirPresetList && (
              <div className="bg-white border-2 border-[#111827] rounded-2xl overflow-hidden">
                <div className="bg-[#FFFDF5] px-3.5 py-2 border-b-2 border-[#111827] flex items-center justify-between text-[11px] font-black">
                  <span>Daftar {pantukhirPreset.length} Penerima SK Pantukhir &amp; Status Kecocokan Database</span>
                  <span className="font-mono-code text-[#1D4ED8]">
                    Cocok: {previewRows.filter((x) => x.matchedReg).length} / {previewRows.length}
                  </span>
                </div>
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="sticky top-0 bg-[#EFF6FF] border-b-2 border-[#111827] font-black uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-3 w-10 text-center border-r border-[#111827]/20">No</th>
                        <th className="py-2 px-3 border-r border-[#111827]/20">Nama Lengkap (SK)</th>
                        <th className="py-2 px-3 border-r border-[#111827]/20">Perguruan Tinggi (SK)</th>
                        <th className="py-2 px-3 border-r border-[#111827]/20">No. Reg DB</th>
                        <th className="py-2 px-3 text-center">Status DB Saat Ini</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111827]/10">
                      {previewRows.map((row) => {
                        const st = row.matchedReg?.status_seleksi || '';
                        return (
                          <tr key={row.no} className="hover:bg-[#FFFDF5] font-semibold">
                            <td className="py-1.5 px-3 text-center font-mono-code text-gray-600 border-r border-[#111827]/10">
                              {row.no}
                            </td>
                            <td className="py-1.5 px-3 font-black text-[#111827] border-r border-[#111827]/10">
                              {row.nama}
                            </td>
                            <td className="py-1.5 px-3 text-gray-700 border-r border-[#111827]/10">
                              {row.perguruan_tinggi}
                            </td>
                            <td className="py-1.5 px-3 font-mono-code text-[#1D4ED8] border-r border-[#111827]/10">
                              {row.matchedReg ? row.matchedReg.reg_id : '-'}
                            </td>
                            <td className="py-1.5 px-3 text-center">
                              {!row.matchedReg ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700 border border-red-400">
                                  Belum Ditemukan
                                </span>
                              ) : st === 'Diterima' ? (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-[#DCFCE7] text-[#15803D] border border-[#15803D]">
                                  Diterima
                                </span>
                              ) : (
                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-[#FEF9C3] text-amber-900 border border-amber-500">
                                  {st || 'Pending'}
                                </span>
                              )}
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

        <div className="pt-4 border-t-2 border-[#111827]/15 flex justify-end">
          <button
            type="button"
            onClick={handleSaveAnnouncementConfig}
            disabled={isSavingAnnouncement}
            className="btn-primary py-3 px-6 text-xs disabled:opacity-60"
          >
            <CheckCircle className="w-4 h-4 text-[#FFD60A]" />
            <span>{isSavingAnnouncement ? 'Menyimpan...' : 'Simpan Pengaturan Jadwal & Pengumuman'}</span>
          </button>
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
