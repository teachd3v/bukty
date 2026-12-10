import React from 'react';
import { FileText, Loader2, Upload } from 'lucide-react';
import { getDocSlots } from './validation';

export default function StepDocumentUpload({ formData, onFileUpload }) {
  const isMaba = formData.statusMahasiswa === 'Mahasiswa Baru';
  const docSlots = getDocSlots(isMaba);

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#111827] pb-2">
        <h4 className="font-black text-base text-[#111827]">E. Unggah Dokumen Persyaratan (13 Berkas)</h4>
        <p className="text-xs font-semibold text-gray-600">
          Unggah seluruh dokumen bertanda * (Format PDF / JPG / PNG / DOCX, maksimal 5 MB per file).
        </p>
      </div>

      <div className="space-y-3">
        {docSlots.map((doc) => {
          const uploaded = formData.uploadedFiles[doc.key];
          const hasError =
            uploaded && !uploaded.isUploading && (uploaded.uploadError || !uploaded.fileUrl || uploaded.fileUrl === '#');
          const isReady = uploaded && !uploaded.isUploading && !hasError;

          return (
            <div
              key={doc.key}
              className={`border-2 border-[#111827] p-3 rounded-2xl flex items-center justify-between gap-3 ${
                hasError
                  ? 'bg-red-50 border-red-600'
                  : isReady
                  ? 'bg-[#DCFCE7] border-[#15803D]'
                  : uploaded?.isUploading
                  ? 'bg-[#FEF9C3] border-amber-500'
                  : 'bg-white'
              }`}
            >
              <div className="min-w-0 flex-1 flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-[#FFD60A] border-2 border-[#111827] flex items-center justify-center font-mono-code font-black text-[11px] shrink-0">
                  {doc.no}
                </span>

                {uploaded && uploaded.previewUrl ? (
                  <img
                    src={uploaded.previewUrl}
                    alt={uploaded.name}
                    width="40"
                    height="40"
                    loading="lazy"
                    className="w-10 h-10 object-cover rounded-xl border-2 border-[#111827] shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#111827] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-[#1D4ED8]" />
                  </div>
                )}

                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#111827] leading-snug">{doc.name}</p>
                  {uploaded ? (
                    uploaded.isUploading ? (
                      <p className="text-[11px] font-bold text-amber-800 truncate flex items-center gap-1">
                        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                        <span>Mengunggah ke server... ({uploaded.name})</span>
                      </p>
                    ) : hasError ? (
                      <p className="text-[11px] font-bold text-red-700 truncate">
                        Gagal terunggah ({uploaded.name}) — Silakan pilih ulang file!
                      </p>
                    ) : (
                      <p className="text-[11px] font-bold text-[#15803D] truncate">
                        Terlampir — {uploaded.name} ({uploaded.size})
                      </p>
                    )
                  ) : (
                    <p className="text-[11px] text-gray-600 font-semibold">
                      {doc.isRequired ? 'Wajib diunggah' : 'Opsional'}
                    </p>
                  )}
                </div>
              </div>

              <label
                className={`min-h-[44px] py-2 px-3.5 rounded-xl text-xs font-black shrink-0 cursor-pointer border-2 border-[#111827] flex items-center gap-1.5 transition-colors ${
                  hasError
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : uploaded
                    ? 'bg-[#FFD60A] text-[#111827] shadow-[2px_2px_0px_#111827] hover:bg-[#1D4ED8] hover:text-white'
                    : 'bg-white text-[#111827] hover:bg-[#EFF6FF]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{hasError ? 'Unggah Ulang' : uploaded ? 'Ganti' : 'Pilih File'}</span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.heic"
                  onChange={(e) => onFileUpload(doc.key, e)}
                />
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
}
