import React, { useState, useEffect, useRef } from 'react';
import { Building2, Loader2, Search } from 'lucide-react';
import { BANK_LIST } from '../../utils/buktyConfig';
import { kampusApi } from '../../services/apiClient';

export default function StepAcademicData({ formData, onChange, onCurrencyChange }) {
  const isMaba = formData.statusMahasiswa === 'Mahasiswa Baru';

  const [campusResults, setCampusResults] = useState([]);
  const [isSearchingCampus, setIsSearchingCampus] = useState(false);
  const [showCampusDropdown, setShowCampusDropdown] = useState(false);
  const [campusSource, setCampusSource] = useState('');
  const campusBoxRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (campusBoxRef.current && !campusBoxRef.current.contains(e.target)) {
        setShowCampusDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (!showCampusDropdown) return;
    const query = (formData.perguruanTinggi || '').trim();
    const timer = setTimeout(
      async () => {
        setIsSearchingCampus(true);
        try {
          const json = await kampusApi.search(query, formData.provinsi);
          setCampusResults(Array.isArray(json.data) ? json.data : []);
          setCampusSource(json.source || '');
        } catch {
          setCampusResults([]);
        } finally {
          setIsSearchingCampus(false);
        }
      },
      query ? 350 : 0
    );

    return () => clearTimeout(timer);
  }, [formData.perguruanTinggi, formData.provinsi, showCampusDropdown]);

  return (
    <div className="space-y-4">
      <div className="border-b-2 border-[#111827] pb-2">
        <h4 className="font-black text-base text-[#111827]">B. Data Akademik &amp; UKT</h4>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#EFF6FF] border-2 border-[#111827] p-4 rounded-2xl">
        <div>
          <label className="form-label mb-2 block">Status Mahasiswa *</label>
          <div className="flex gap-4">
            {['Mahasiswa Aktif', 'Mahasiswa Baru'].map((status) => (
              <label key={status} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="statusMahasiswa"
                  value={status}
                  checked={formData.statusMahasiswa === status}
                  onChange={(e) => onChange('statusMahasiswa', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{status}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="form-label mb-1.5 block">Jenis Perguruan Tinggi</label>
          <div className="inline-flex items-center gap-2 bg-[#FFD60A] text-[#111827] border-2 border-[#111827] px-3 py-1.5 rounded-xl text-xs font-black shadow-[2px_2px_0px_#111827]">
            <Building2 className="w-3.5 h-3.5" />
            <span>Khusus PTN (Perguruan Tinggi Negeri)</span>
          </div>
        </div>

        {isMaba && (
          <p className="sm:col-span-2 text-[11px] font-bold text-[#1D4ED8]">
            Info Mahasiswa Baru: NIM bersifat opsional, IPK diganti Rata-rata Nilai Rapor, dan KHS/KTM dapat menggunakan Rapor/Kartu Pelajar.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div ref={campusBoxRef} className="relative">
          <label className="form-label">Nama Perguruan Tinggi Negeri (PTN) *</label>
          <div className="relative">
            <input
              type="text"
              className="form-input pr-9"
              placeholder="Ketik nama / singkatan PTN (mis: UGM, UI, ITB, UNAIR)..."
              value={formData.perguruanTinggi}
              onFocus={() => setShowCampusDropdown(true)}
              onChange={(e) => {
                onChange('perguruanTinggi', e.target.value);
                setShowCampusDropdown(true);
              }}
              autoComplete="off"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none">
              {isSearchingCampus ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" />
              ) : (
                <Search className="w-4 h-4" />
              )}
            </div>
          </div>

          {showCampusDropdown && (
            <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white border-2 border-[#111827] rounded-2xl shadow-[4px_4px_0px_#111827] overflow-hidden">
              <div className="bg-[#EFF6FF] border-b-2 border-[#111827] px-3 py-1.5 flex items-center justify-between text-[10px] font-black text-[#1E3A8A]">
                <span>Pilih PTN (atau ketik manual jika tidak muncul)</span>
                {campusSource === 'apiindonesia' && (
                  <span className="bg-[#FFD60A] text-[#111827] border border-[#111827] px-1.5 py-0.5 rounded text-[9px]">
                    PDDikti Live
                  </span>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
                {isSearchingCampus ? (
                  <div className="p-3 text-center text-xs font-bold text-gray-600 flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
                    <span>Mencari data PTN...</span>
                  </div>
                ) : campusResults.length > 0 ? (
                  campusResults.map((campus) => (
                    <button
                      key={campus.id}
                      type="button"
                      onClick={() => {
                        onChange('perguruanTinggi', campus.name);
                        setShowCampusDropdown(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-[#FEF9C3] transition-colors flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-[#111827] leading-snug">{campus.name}</div>
                        {(campus.regency_name || campus.province_name) && (
                          <div className="text-[10px] font-semibold text-gray-600 truncate">
                            {[campus.regency_name, campus.province_name].filter(Boolean).join(' • ')}
                          </div>
                        )}
                      </div>
                      {campus.short_name && (
                        <span className="shrink-0 bg-[#DBEAFE] text-[#1E3A8A] border border-[#111827] px-1.5 py-0.5 rounded-md text-[9px] font-black font-mono-code">
                          {campus.short_name}
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  <div className="p-3 text-[11px] font-bold text-gray-600 text-center">
                    Tidak ditemukan di daftar cepat. Anda tetap bisa mengetik nama PTN secara manual.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div>
          <label className="form-label">Fakultas / Program Studi *</label>
          <input
            type="text"
            className="form-input"
            placeholder="Contoh: Fakultas Teknik / Teknik Informatika"
            value={formData.fakultasProdi}
            onChange={(e) => onChange('fakultasProdi', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Jenjang Pendidikan *</label>
          <div className="flex gap-6 pt-2">
            {['S1', 'D4'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="jenjang"
                  value={opt}
                  checked={formData.jenjang === opt}
                  onChange={(e) => onChange('jenjang', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div>
          <label className="form-label">Semester Saat Ini *</label>
          <input
            type="number"
            min={1}
            max={14}
            className="form-input font-bold"
            placeholder="Contoh: 3"
            value={formData.semester}
            onChange={(e) => onChange('semester', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Nomor Induk Mahasiswa (NIM){isMaba ? ' (Opsional)' : ' *'}</label>
          <input
            type="text"
            className="form-input font-mono-code"
            placeholder={isMaba ? 'NIM (jika sudah terbit)' : 'NIM Mahasiswa'}
            value={formData.nim}
            onChange={(e) => onChange('nim', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">{isMaba ? 'Rata-rata Nilai Rapor *' : 'IPK Terakhir (Min. 3.00) *'}</label>
          <input
            type="number"
            step="0.01"
            min={0}
            max={isMaba ? 100 : 4.0}
            className="form-input font-bold"
            placeholder={isMaba ? 'Contoh: 89.5' : 'Contoh: 3.65'}
            value={formData.ipk}
            onChange={(e) => onChange('ipk', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Perkiraan Tahun Kelulusan *</label>
          <input
            type="number"
            placeholder="Contoh: 2028"
            className="form-input font-bold"
            value={formData.tahunKelulusan}
            onChange={(e) => onChange('tahunKelulusan', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Nominal UKT per Semester *</label>
          <div className="flex border-2 border-[#111827] rounded-xl overflow-hidden bg-white">
            <span className="bg-[#FEF9C3] border-r-2 border-[#111827] px-3.5 py-2.5 text-xs font-black flex items-center shrink-0">
              Rp
            </span>
            <input
              type="text"
              className="w-full px-3 py-2.5 outline-none font-bold text-xs sm:text-sm bg-transparent"
              placeholder="3.000.000"
              value={formData.nominalUkt}
              onChange={(e) => onCurrencyChange('nominalUkt', e.target.value)}
            />
          </div>
          <span className="text-[11px] font-bold text-[#1D4ED8] mt-1 block">
            Plafon bantuan BUKTY maks. Rp3.000.000/semester (2 semester 2027).
          </span>
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Status Pembayaran UKT Semester Ini *</label>
          <div className="flex flex-wrap gap-5 pt-1">
            {['Sudah Dibayarkan', 'Belum Dibayarkan'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="statusUkt"
                  value={opt}
                  checked={formData.statusUkt === opt}
                  onChange={(e) => onChange('statusUkt', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        {formData.statusUkt === 'Belum Dibayarkan' && (
          <div className="sm:col-span-2 bg-[#FEF9C3]/60 border-2 border-[#111827] p-4 rounded-2xl space-y-3">
            <div>
              <label className="form-label">Jika belum, apa kendala pembayaran UKT? *</label>
              <textarea
                rows={2}
                className="form-textarea"
                placeholder="Jelaskan kendala pembayaran UKT yang dihadapi..."
                value={formData.kendalaUkt}
                onChange={(e) => onChange('kendalaUkt', e.target.value)}
              />
            </div>
            <div>
              <label className="form-label">Apa upaya yang telah Anda lakukan untuk mengatasi kendala tersebut? *</label>
              <textarea
                rows={2}
                className="form-textarea"
                placeholder="Jelaskan upaya kerja paruh waktu / pengajuan keringanan / dll..."
                value={formData.upayaUkt}
                onChange={(e) => onChange('upayaUkt', e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="form-label">Apakah pernah mendapatkan keringanan/beasiswa/bantuan UKT sebelumnya? *</label>
          <div className="flex gap-6 pt-1">
            {['Pernah', 'Tidak Pernah'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="pernahBeasiswaUkt"
                  value={opt}
                  checked={formData.pernahBeasiswaUkt === opt}
                  onChange={(e) => onChange('pernahBeasiswaUkt', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        {formData.pernahBeasiswaUkt === 'Pernah' && (
          <div className="sm:col-span-2 bg-[#EFF6FF] border border-[#111827] p-3 rounded-xl">
            <label className="form-label">Sebutkan nama bantuan dan tahun penerimaannya:</label>
            <input
              type="text"
              className="form-input"
              placeholder="Contoh: Bantuan UKT Kampus 2024"
              value={formData.detailBeasiswaUktLama}
              onChange={(e) => onChange('detailBeasiswaUktLama', e.target.value)}
            />
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="form-label">Apakah saat ini sedang menerima beasiswa/bantuan pendidikan lain atau ikatan dinas? *</label>
          <div className="flex gap-6 pt-1">
            {['Ya', 'Tidak'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 cursor-pointer font-bold text-xs min-h-[36px]">
                <input
                  type="radio"
                  name="sedangBeasiswaLain"
                  value={opt}
                  checked={formData.sedangBeasiswaLain === opt}
                  onChange={(e) => onChange('sedangBeasiswaLain', e.target.value)}
                  className="accent-[#1D4ED8]"
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        {formData.sedangBeasiswaLain === 'Ya' && (
          <div className="sm:col-span-2 bg-[#EFF6FF] border border-[#111827] p-3 rounded-xl">
            <label className="form-label">Jika ya, sebutkan nama dan nominal bantuannya:</label>
            <input
              type="text"
              className="form-input"
              placeholder="Contoh: Beasiswa Pemda Rp2.000.000"
              value={formData.detailBeasiswaLain}
              onChange={(e) => onChange('detailBeasiswaLain', e.target.value)}
            />
          </div>
        )}

        <div className="sm:col-span-2">
          <label className="form-label">Prestasi akademik/nonakademik yang pernah diraih</label>
          <textarea
            rows={2}
            className="form-textarea"
            placeholder="Sebutkan prestasi / penghargaan (opsional)..."
            value={formData.prestasiText}
            onChange={(e) => onChange('prestasiText', e.target.value)}
          />
        </div>

        <div>
          <label className="form-label">Informasi Rekening — Nama Bank</label>
          <select
            className="form-select font-bold"
            value={formData.bankRekening}
            onChange={(e) => onChange('bankRekening', e.target.value)}
          >
            <option value="">-- Pilih Bank --</option>
            {BANK_LIST.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="form-label">Nomor Rekening</label>
          <input
            type="text"
            className="form-input font-mono-code"
            placeholder="Contoh: 1234567890"
            value={formData.nomorRekening}
            onChange={(e) => onChange('nomorRekening', e.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="form-label">Atas Nama Rekening</label>
          <input
            type="text"
            className="form-input"
            placeholder="Nama pemilik rekening sesuai buku tabungan"
            value={formData.atasNamaRekening}
            onChange={(e) => onChange('atasNamaRekening', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
