import React from 'react';

export default function StepFinalStatement({ formData, onChange }) {
  return (
    <div className="space-y-6">
      <div className="border-b-2 border-[#111827] pb-2">
        <h4 className="font-black text-base text-[#111827]">F. Pernyataan Akhir</h4>
        <p className="text-xs font-semibold text-gray-600">
          Pastikan seluruh data sudah benar sebelum mengirimkan pendaftaran Program BUKTY.
        </p>
      </div>

      {/* Quick Summary Strip */}
      <div className="bg-[#EFF6FF] border-2 border-[#111827] p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold">
        <div>
          <span className="text-gray-600">Nama:</span> <strong className="uppercase">{formData.nama || '-'}</strong>
        </div>
        <div>
          <span className="text-gray-600">NIK:</span> <strong className="font-mono-code">{formData.nik || '-'}</strong>
        </div>
        <div>
          <span className="text-gray-600">Kampus:</span>{' '}
          <strong>
            {formData.perguruanTinggi || '-'} ({formData.jenisPt})
          </strong>
        </div>
        <div>
          <span className="text-gray-600">Provinsi:</span> <strong>{formData.provinsi || '-'}</strong>
        </div>
        <div>
          <span className="text-gray-600">Status Orang Tua:</span>{' '}
          <strong className="text-[#1D4ED8]">{formData.statusYatim || '-'}</strong>
        </div>
        <div>
          <span className="text-gray-600">Berkas Terunggah:</span>{' '}
          <strong>{Object.keys(formData.uploadedFiles || {}).length} File</strong>
        </div>
      </div>

      <div className="bg-white border-2 border-[#111827] p-5 rounded-2xl space-y-4 shadow-[4px_4px_0px_#111827]">
        <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            className="form-checkbox mt-1 shrink-0"
            checked={formData.pernyataan1}
            onChange={(e) => onChange('pernyataan1', e.target.checked)}
          />
          <span className="text-xs font-extrabold text-[#111827] leading-relaxed">
            Saya menyatakan seluruh data yang diisi pada formulir ini adalah benar dan dapat dipertanggungjawabkan.
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            className="form-checkbox mt-1 shrink-0"
            checked={formData.pernyataan2}
            onChange={(e) => onChange('pernyataan2', e.target.checked)}
          />
          <span className="text-xs font-extrabold text-[#111827] leading-relaxed">
            Saya bersedia mengikuti seluruh tahapan seleksi sesuai jadwal yang ditentukan oleh panitia.
          </span>
        </label>
      </div>
    </div>
  );
}
