import React from 'react';
import { Link as LinkIcon } from 'lucide-react';
import { AGAMA_LIST, PROVINSI_LIST, isTargetProvince } from '../../utils/buktyConfig';

export default function StepPersonalData({ formData, onChange }) {
  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#111827] pb-2 flex items-center justify-between">
        <h4 className="font-black text-base text-[#111827]">A. Data Pribadi</h4>
        <span className="text-[10px] font-black bg-[#FEF9C3] border border-[#111827] px-2.5 py-0.5 rounded-full">
          Isi sesuai KTP
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Nama Lengkap *</label>
          <input
            type="text"
            className="form-input uppercase"
            placeholder="Nama Lengkap Sesuai KTP"
            value={formData.nama}
            onChange={(e) => onChange('nama', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">NIK (No. KTP — 16 Digit) *</label>
          <input
            type="text"
            maxLength={16}
            className="form-input font-mono-code"
            placeholder="3271000000000000"
            value={formData.nik}
            onChange={(e) => onChange('nik', e.target.value.replace(/\D/g, ''))}
          />
        </div>

        <div>
          <label className="form-label">Tempat, Tanggal Lahir *</label>
          <input
            type="text"
            className="form-input"
            placeholder="Bandung, 17 Agustus 2005"
            value={formData.ttl}
            onChange={(e) => onChange('ttl', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Jenis Kelamin *</label>
          <div className="flex gap-5 pt-2">
            {['Laki-laki', 'Perempuan'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="gender"
                  value={opt}
                  checked={formData.gender === opt}
                  onChange={(e) => onChange('gender', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="form-label">Agama *</label>
          <select
            className="form-select font-bold"
            value={formData.agama}
            onChange={(e) => onChange('agama', e.target.value)}
          >
            <option value="">-- Pilih Agama --</option>
            {AGAMA_LIST.map((ag) => (
              <option key={ag} value={ag}>
                {ag}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Provinsi *</label>
          <select
            className="form-select font-bold"
            value={formData.provinsi}
            onChange={(e) => onChange('provinsi', e.target.value)}
          >
            <option value="">-- Pilih Provinsi --</option>
            {PROVINSI_LIST.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
          {formData.provinsi && !isTargetProvince(formData.provinsi) && (
            <span className="text-[11px] font-bold text-amber-800 mt-1 block">
              Catatan: Program BUKTY diprioritaskan bagi 13 provinsi wilayah program.
            </span>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Alamat Domisili Lengkap *</label>
          <textarea
            rows={2}
            className="form-textarea"
            placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten..."
            value={formData.alamatDomisili}
            onChange={(e) => onChange('alamatDomisili', e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Alamat KTP (jika berbeda)</label>
          <textarea
            rows={2}
            className="form-textarea"
            placeholder="Kosongkan jika sama dengan alamat domisili"
            value={formData.alamatKtp}
            onChange={(e) => onChange('alamatKtp', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">No. HP / WhatsApp Aktif *</label>
          <input
            type="tel"
            className="form-input font-mono-code"
            placeholder="081234567890"
            value={formData.noHp}
            onChange={(e) => onChange('noHp', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Alamat Email Aktif *</label>
          <input
            type="email"
            className="form-input"
            placeholder="nama@mahasiswa.ac.id"
            value={formData.email}
            onChange={(e) => onChange('email', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Akun Instagram (Wajib Link URL) *</label>
          <div className="flex border-2 border-[#111827] rounded-xl overflow-hidden bg-white">
            <span className="bg-[#EFF6FF] border-r-2 border-[#111827] px-3 py-2.5 flex items-center shrink-0">
              <LinkIcon className="w-4 h-4 text-[#1D4ED8]" />
            </span>
            <input
              type="url"
              className="w-full px-3 py-2.5 outline-none font-medium text-xs sm:text-sm bg-transparent"
              placeholder="https://www.instagram.com/username"
              value={formData.instagram}
              onChange={(e) => onChange('instagram', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="form-label">Follow @dompetdhuafa & @greatedunesia? *</label>
          <div className="flex gap-6 pt-2">
            {['Ya', 'Tidak'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="followSosmed"
                  value={opt}
                  checked={formData.followSosmed === opt}
                  onChange={(e) => onChange('followSosmed', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
