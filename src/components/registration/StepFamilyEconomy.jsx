import React from 'react';
import { STATUS_YATIM_LIST } from '../../utils/buktyConfig';

export default function StepFamilyEconomy({ formData, onChange, onCurrencyChange }) {
  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#111827] pb-2">
        <h4 className="font-black text-base text-[#111827]">
          C &amp; D. Data Ekonomi Keluarga, Status Yatim &amp; Komitmen Sosial
        </h4>
      </div>

      {/* Highlight Status Orang Tua (Prioritas Yatim) */}
      <div className="bg-[#FEF9C3] border-2 border-[#111827] p-4 rounded-2xl space-y-2 shadow-[3px_3px_0px_#111827]">
        <label className="form-label text-[#111827]">Status Orang Tua (Prioritas Utama BUKTY) *</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {STATUS_YATIM_LIST.map((opt) => (
            <label
              key={opt}
              className={`flex items-center gap-2 cursor-pointer font-extrabold text-xs p-2.5 rounded-xl border-2 transition-colors min-h-[44px] ${
                formData.statusYatim === opt
                  ? 'bg-[#1D4ED8] text-white border-[#111827]'
                  : 'bg-white text-[#111827] border-[#111827] hover:bg-[#EFF6FF]'
              }`}
            >
              <input
                type="radio"
                name="statusYatim"
                value={opt}
                checked={formData.statusYatim === opt}
                onChange={(e) => onChange('statusYatim', e.target.value)}
                className="accent-[#FFD60A]"
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="form-label">Nama Orang Tua / Wali *</label>
          <input
            type="text"
            className="form-input"
            placeholder="Nama Orang Tua / Wali"
            value={formData.namaOrtu}
            onChange={(e) => onChange('namaOrtu', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Pekerjaan Orang Tua / Wali *</label>
          <input
            type="text"
            className="form-input"
            placeholder="Pekerjaan saat ini"
            value={formData.pekerjaanOrtu}
            onChange={(e) => onChange('pekerjaanOrtu', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Penghasilan Orang Tua / Bulan *</label>
          <div className="flex border-2 border-[#111827] rounded-xl overflow-hidden bg-white">
            <span className="bg-[#FEF9C3] border-r-2 border-[#111827] px-3.5 py-2.5 text-xs font-black flex items-center shrink-0">
              Rp
            </span>
            <input
              type="text"
              className="w-full px-3 py-2.5 outline-none font-bold text-xs sm:text-sm bg-transparent"
              placeholder="1.500.000"
              value={formData.penghasilanOrtu}
              onChange={(e) => onCurrencyChange('penghasilanOrtu', e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="form-label">Jumlah Tanggungan Keluarga *</label>
          <input
            type="number"
            min={1}
            className="form-input font-bold"
            placeholder="Jumlah anggota keluarga ditanggung"
            value={formData.jumlahTanggungan}
            onChange={(e) => onChange('jumlahTanggungan', e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Kondisi pekerjaan orang tua/wali saat ini *</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {['Stabil', 'Tidak Tetap', 'Mengalami penurunan pendapatan', 'Tidak Bekerja'].map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-2 cursor-pointer font-bold text-xs bg-[#EFF6FF] border border-[#111827] p-2.5 rounded-xl min-h-[44px]"
              >
                <input
                  type="radio"
                  name="kondisiPekerjaan"
                  value={opt}
                  checked={formData.kondisiPekerjaan === opt}
                  onChange={(e) => onChange('kondisiPekerjaan', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Status Rumah Tinggal *</label>
          <div className="flex flex-wrap gap-5 pt-1">
            {['Milik Sendiri', 'Sewa', 'Menumpang'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="statusRumah"
                  value={opt}
                  checked={formData.statusRumah === opt}
                  onChange={(e) => onChange('statusRumah', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">
            Apakah terdapat kondisi khusus yang berdampak terhadap kemampuan keluarga membayar UKT? *
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            {[
              'Orang tua/wali kehilangan pekerjaan',
              'Orang tua/wali meninggal',
              'Bencana/musibah',
              'Memiliki banyak tanggungan pendidikan',
              'Kondisi lainnya',
              'Tidak ada',
            ].map((opt) => (
              <label
                key={opt}
                className="flex items-center gap-2 cursor-pointer font-bold text-xs bg-[#EFF6FF] border border-[#111827] p-2.5 rounded-xl min-h-[44px]"
              >
                <input
                  type="radio"
                  name="kondisiKhusus"
                  value={opt}
                  checked={formData.kondisiKhusus === opt}
                  onChange={(e) => onChange('kondisiKhusus', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Section D: Aktivitas Sosial & Komitmen */}
        <div className="sm:col-span-2 pt-3 border-t-2 border-[#111827]/20 space-y-4">
          <div>
            <label className="form-label">
              Pengalaman Aktivitas Sosial yang Memberikan Dampak Kebermanfaatan bagi Masyarakat *
            </label>
            <textarea
              rows={3}
              className="form-textarea"
              placeholder="Ceritakan pengalaman kegiatan kerelawanan, sosial, pemberdayaan masyarakat, atau organisasi sosial yang pernah Anda jalankan..."
              value={formData.pengalamanSosial}
              onChange={(e) => onChange('pengalamanSosial', e.target.value)}
            />
          </div>

          <div>
            <label className="form-label">
              Bersedia dilibatkan sewaktu-waktu dalam program sosial dan pemberdayaan masyarakat Dompet Dhuafa? *
            </label>
            <div className="flex gap-6 pt-1">
              {['Ya', 'Tidak'].map((opt) => (
                <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                  <input
                    type="radio"
                    name="bersediaProgramSosial"
                    value={opt}
                    checked={formData.bersediaProgramSosial === opt}
                    onChange={(e) => onChange('bersediaProgramSosial', e.target.value)}
                    className="accent-[#1D4ED8]"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label">
              Bersedia dipublikasikan di media sosial Dompet Dhuafa dan jejaringnya sebagai penerima Bantuan UKT Yatim? *
            </label>
            <div className="flex gap-6 pt-1">
              {['Ya', 'Tidak'].map((opt) => (
                <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                  <input
                    type="radio"
                    name="bersediaPublikasi"
                    value={opt}
                    checked={formData.bersediaPublikasi === opt}
                    onChange={(e) => onChange('bersediaPublikasi', e.target.value)}
                    className="accent-[#1D4ED8]"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
