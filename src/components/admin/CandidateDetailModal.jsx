import React, { useEffect, useId } from 'react';
import { RefreshCw, Upload, X } from 'lucide-react';
import {
  ADMIN_PASSING_SCORE,
  evaluateAdminScreening,
  sanitizeExternalUrl,
} from '../../utils/buktyConfig';
import { DOC_LABELS } from './docConstants';

export default function CandidateDetailModal({
  candidate,
  onClose,
  onUpdateStatus,
  onRecoverFiles,
  isRecoveringFiles,
  onAdminUploadDoc,
  uploadingAdminDocKey,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [candidate, onClose]);

  if (!candidate) return null;

  const detailScreening = evaluateAdminScreening(candidate, ADMIN_PASSING_SCORE);
  let parsedFiles = {};
  try {
    if (candidate.uploaded_files_json) {
      parsedFiles = JSON.parse(candidate.uploaded_files_json);
    }
  } catch {
    parsedFiles = {};
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white border-[3px] border-[#111827] w-full max-w-3xl rounded-3xl p-6 shadow-[8px_8px_0px_#111827] max-h-[90vh] flex flex-col my-auto text-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[#111827] pb-3">
          <div>
            <span className="text-[10px] font-black text-[#1D4ED8] uppercase">DETAIL PENDAFTAR BUKTY</span>
            <h3 id={titleId} className="text-lg font-black uppercase">
              {candidate.nama}
            </h3>
            <p className="text-xs font-mono-code font-bold text-gray-600">
              {candidate.reg_id} — {candidate.submitted_at}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail pendaftar"
            className="min-w-[44px] min-h-[44px] p-2 bg-[#EFF6FF] border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] cursor-pointer flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 py-4 text-xs">
          <div
            className={`p-4 rounded-2xl border-2 flex flex-wrap items-center justify-between gap-3 ${
              detailScreening.isRecommendedPass
                ? 'bg-[#DCFCE7] border-[#15803D] text-[#14532D]'
                : 'bg-red-50 border-red-600 text-red-900'
            }`}
          >
            <div>
              <div className="text-[10px] font-black uppercase tracking-wide">
                HASIL SKORING SELEKSI ADMINISTRASI (AMBANG BATAS ≥ {ADMIN_PASSING_SCORE})
              </div>
              <div className="font-black text-sm mt-0.5">
                Skor Pendaftaran: {detailScreening.scores.score_total} / 100 — {detailScreening.recommendationLabel}
              </div>
              <div className="text-[11px] font-bold mt-0.5 opacity-90">
                Rincian: Status Yatim ({detailScreening.scores.score_yatim} × 35%) • Rasio UKT (
                {detailScreening.scores.score_ratio} × 45%) • Tanggungan (
                {detailScreening.scores.score_tanggungan} × 20%)
              </div>
              {detailScreening.reasons.length > 0 && (
                <div className="text-[11px] font-extrabold mt-1">
                  Catatan Saran Gugur: {detailScreening.reasons.join(' • ')}
                </div>
              )}
            </div>
            <span
              className={`px-3 py-1.5 rounded-xl border-2 font-black text-xs shrink-0 ${
                detailScreening.isRecommendedPass
                  ? 'bg-white border-[#15803D] text-[#15803D]'
                  : 'bg-white border-red-600 text-red-700'
              }`}
            >
              Status: {candidate.status_seleksi || 'Pending'}
            </span>
          </div>

          <div className="bg-[#EFF6FF] p-4 rounded-2xl border border-[#111827] grid grid-cols-1 sm:grid-cols-2 gap-2 font-semibold">
            <h4 className="sm:col-span-2 font-black text-[#1D4ED8]">A. DATA PRIBADI</h4>
            <div><span className="text-gray-600">NIK:</span> {candidate.nik}</div>
            <div><span className="text-gray-600">TTL:</span> {candidate.ttl}</div>
            <div><span className="text-gray-600">Gender / Agama:</span> {candidate.gender} / {candidate.agama}</div>
            <div><span className="text-gray-600">Provinsi:</span> {candidate.provinsi}</div>
            <div><span className="text-gray-600">No. HP/WA:</span> {candidate.no_hp}</div>
            <div><span className="text-gray-600">Email:</span> {candidate.email}</div>
            <div className="sm:col-span-2"><span className="text-gray-600">Domisili:</span> {candidate.alamat_domisili}</div>
          </div>

          <div className="bg-[#FFFDF5] p-4 rounded-2xl border border-[#111827] grid grid-cols-1 sm:grid-cols-2 gap-2 font-semibold">
            <h4 className="sm:col-span-2 font-black text-[#1D4ED8]">B. DATA AKADEMIK &amp; UKT</h4>
            <div><span className="text-gray-600">Kampus:</span> {candidate.perguruan_tinggi} ({candidate.jenis_pt || 'PTN'})</div>
            <div><span className="text-gray-600">Prodi / Sem:</span> {candidate.fakultas_prodi} ({candidate.jenjang}-Sem {candidate.semester})</div>
            <div><span className="text-gray-600">IPK / Rapor:</span> <strong className="text-[#1D4ED8]">{candidate.ipk}</strong></div>
            <div><span className="text-gray-600">Nominal UKT:</span> <strong className="text-[#15803D]">Rp {candidate.nominal_ukt}</strong></div>
            <div><span className="text-gray-600">Beasiswa Lain:</span> {candidate.sedang_beasiswa_lain}</div>
            <div><span className="text-gray-600">Rekening:</span> {candidate.bank_rekening} {candidate.nomor_rekening}</div>
          </div>

          <div className="bg-[#FEF9C3]/60 p-4 rounded-2xl border border-[#111827] grid grid-cols-1 sm:grid-cols-2 gap-2 font-semibold">
            <h4 className="sm:col-span-2 font-black text-[#1D4ED8]">C &amp; D. KELUARGA, STATUS YATIM &amp; SOSIAL</h4>
            <div><span className="text-gray-600">Status Orang Tua:</span> <strong className="text-[#1D4ED8]">{candidate.status_yatim}</strong></div>
            <div><span className="text-gray-600">Nama Ortu:</span> {candidate.nama_ortu} ({candidate.pekerjaan_ortu})</div>
            <div><span className="text-gray-600">Penghasilan:</span> Rp {candidate.penghasilan_ortu}/bln</div>
            <div><span className="text-gray-600">Tanggungan / Rumah:</span> {candidate.jumlah_tanggungan} Jiwa / {candidate.status_rumah}</div>
            <div className="sm:col-span-2"><span className="text-gray-600">Pengalaman Sosial:</span> {candidate.pengalaman_sosial || '-'}</div>
            <div><span className="text-gray-600">Program Sosial DD:</span> {candidate.bersedia_program_sosial}</div>
            <div><span className="text-gray-600">Publikasi Medsos:</span> {candidate.bersedia_publikasi}</div>
          </div>

          <div className="bg-[#EFF6FF] p-4 rounded-2xl border border-[#111827] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-black text-[#1D4ED8]">E. BERKAS TERLAMPIR</h4>
              <button
                type="button"
                onClick={onRecoverFiles}
                disabled={isRecoveringFiles}
                className="px-2.5 py-1 bg-white hover:bg-[#FEF9C3] border border-[#111827] rounded-lg text-[10px] font-black cursor-pointer flex items-center gap-1"
                title="Pindai bucket R2 untuk memulihkan berkas yang belum tertaut"
              >
                <RefreshCw className={`w-3 h-3 ${isRecoveringFiles ? 'animate-spin' : ''}`} />
                <span>{isRecoveringFiles ? 'Memindai R2...' : 'Cek & Pulihkan dari R2'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.keys(parsedFiles).map((k) => {
                const f = parsedFiles[k];
                const rawUrl = f?.fileUrl || (f?.fileName ? `/api/files/${f.fileName}` : null);
                const safeUrl = sanitizeExternalUrl(rawUrl, { allowRelativeFiles: true });
                const hasUrl = Boolean(safeUrl);
                const isUploadingThis = uploadingAdminDocKey === `${candidate.id}_${k}`;
                return (
                  <div
                    key={k}
                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 border ${
                      hasUrl ? 'bg-white border-[#111827]' : 'bg-red-50 border-red-500'
                    }`}
                  >
                    <div className="truncate min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-[10px] text-[#1D4ED8] uppercase">
                          {DOC_LABELS[k] || k}
                        </span>
                        {!hasUrl && (
                          <span className="px-1.5 py-0.5 bg-red-100 text-red-700 border border-red-400 rounded text-[9px] font-black">
                            Gagal Unggah
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold truncate block" title={f?.name}>
                        {f?.name}
                      </span>
                    </div>
                    {hasUrl ? (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 bg-[#FFD60A] hover:bg-[#1D4ED8] hover:text-white border border-[#111827] rounded-lg text-[10px] font-black shrink-0 transition-colors"
                      >
                        Buka
                      </a>
                    ) : (
                      <label
                        className="px-2.5 py-1.5 bg-white hover:bg-[#FFD60A] text-[#111827] border border-[#111827] rounded-lg text-[10px] font-black shrink-0 cursor-pointer flex items-center gap-1 transition-colors"
                        title="Unggah berkas susulan untuk dokumen ini"
                      >
                        <Upload className="w-3 h-3" />
                        <span>{isUploadingThis ? 'Proses...' : 'Unggah'}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.heic"
                          disabled={Boolean(uploadingAdminDocKey)}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onAdminUploadDoc(candidate, k, file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t-2 border-[#111827] pt-3 flex flex-wrap gap-2 justify-end">
          {['Pending', 'Lolos Administrasi', 'Tidak Lolos', 'Cadangan', 'Diterima'].map((st) => {
            const isActive = (candidate.status_seleksi || 'Pending') === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => onUpdateStatus(candidate.id, st)}
                className={`px-3 py-1.5 rounded-xl border-2 border-[#111827] text-xs font-black cursor-pointer transition-colors ${
                  isActive ? 'bg-[#1D4ED8] text-white shadow-[2px_2px_0px_#111827]' : 'bg-white hover:bg-[#FFD60A]'
                }`}
              >
                Set {st}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
