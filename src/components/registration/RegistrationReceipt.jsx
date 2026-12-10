import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Download, Loader2 } from 'lucide-react';
import { captureException } from '../../services/monitoring';
import { getDocSlots } from './validation';

export default function RegistrationReceipt({ submittedData, modalBodyRef, onDone }) {
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState(null);

  const isMaba = submittedData.statusMahasiswa === 'Mahasiswa Baru';
  const docSlots = getDocSlots(isMaba);

  const handleDownloadPDF = async () => {
    const element = document.getElementById('pdf-download-content');
    if (!element) return;

    setIsGeneratingPdf(true);
    setPdfError(null);

    try {
      const { default: html2pdf } = await import('html2pdf.js');
      const opt = {
        margin: [8, 8, 8, 8],
        filename: `Bukti_Pendaftaran_BUKTY_${submittedData.regId}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, logging: false },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      };

      await html2pdf().set(opt).from(element).save();
      setIsGeneratingPdf(false);
    } catch (err) {
      captureException(err, { action: 'generate_registration_pdf', regId: submittedData?.regId });
      setIsGeneratingPdf(false);
      setPdfError(err?.message || 'Gagal memproses dokumen PDF. Silakan coba kembali.');
    }
  };

  return (
    <div ref={modalBodyRef} className="p-6 sm:p-8 space-y-6 overflow-y-auto text-[#111827]">
      <div className="no-print bg-[#DCFCE7] border-2 border-[#15803D] p-6 rounded-2xl text-center space-y-3">
        <div className="w-14 h-14 bg-[#15803D] text-white rounded-full mx-auto flex items-center justify-center border-2 border-[#111827] shadow-[2px_2px_0px_#111827]">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black font-heading text-[#15803D]">PENDAFTARAN BUKTY BERHASIL DIKIRIM!</h3>
        <p className="text-xs font-bold text-gray-700">
          Seluruh data dan berkas Anda telah resmi tersimpan dalam sistem seleksi BUKTY. Simpan nomor registrasi dan unduh Bukti Pendaftaran PDF di bawah ini.
        </p>

        {pdfError && (
          <div className="bg-red-50 border-2 border-red-600 p-3 rounded-xl flex items-center justify-between text-left gap-3 text-xs">
            <div className="flex items-center gap-2 text-red-700 font-bold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{pdfError}</span>
            </div>
            <button
              type="button"
              onClick={() => setPdfError(null)}
              aria-label="Tutup pesan error PDF"
              className="text-gray-600 hover:text-black font-extrabold min-w-[32px] min-h-[32px] cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2 max-w-md mx-auto">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isGeneratingPdf}
            className="btn-yellow flex-1 py-3 text-xs disabled:opacity-75 disabled:cursor-not-allowed"
          >
            {isGeneratingPdf ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memproses PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Unduh Bukti PDF</span>
              </>
            )}
          </button>
          <button type="button" onClick={onDone} className="btn-primary flex-1 py-3 text-xs">
            Selesai
          </button>
        </div>
      </div>

      {/* Pure Inline Hex Receipt Document for html2pdf */}
      <div
        id="pdf-download-content"
        style={{
          backgroundColor: '#ffffff',
          color: '#111827',
          border: '2px solid #111827',
          borderRadius: '16px',
          padding: '24px',
          fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}
      >
        <div
          style={{
            borderBottom: '3px solid #1d4ed8',
            paddingBottom: '16px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <picture>
                <source srcSet="/logo-ge.webp" type="image/webp" />
                <img
                  src="/logo-ge.png"
                  alt="GREAT Edunesia"
                  width="168"
                  height="60"
                  style={{ height: '24px', width: 'auto', objectFit: 'contain' }}
                />
              </picture>
              <picture>
                <source srcSet="/logo-dd.webp" type="image/webp" />
                <img
                  src="/logo-dd.png"
                  alt="Dompet Dhuafa"
                  width="150"
                  height="60"
                  style={{ height: '24px', width: 'auto', objectFit: 'contain' }}
                />
              </picture>
            </div>
            <h2 style={{ fontSize: '19px', fontWeight: '900', color: '#111827', margin: 0 }}>
              BUKTI PENDAFTARAN <span style={{ color: '#1d4ed8' }}>BUKTY 2026</span>
            </h2>
            <p style={{ fontSize: '10px', fontWeight: '700', color: '#4b5563', margin: '2px 0 0 0' }}>
              Program Bantuan UKT Yatim — Dompet Dhuafa × GREAT Edunesia (Periode 2027)
            </p>
          </div>
          <div
            style={{
              textAlign: 'right',
              backgroundColor: '#fef9c3',
              border: '2px solid #111827',
              padding: '10px',
              borderRadius: '12px',
              minWidth: '150px',
            }}
          >
            <div style={{ fontSize: '9px', fontWeight: '800', color: '#4b5563', textTransform: 'uppercase' }}>
              NO. REGISTRASI
            </div>
            <div style={{ fontSize: '14px', fontWeight: '900', color: '#1d4ed8', fontFamily: 'monospace' }}>
              {submittedData.regId}
            </div>
            <div style={{ fontSize: '9px', fontWeight: '700', color: '#4b5563', marginTop: '2px' }}>
              {submittedData.submittedAt}
            </div>
          </div>
        </div>

        {/* Section A */}
        <div style={{ marginBottom: '14px' }}>
          <div
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '800',
            }}
          >
            A. DATA PRIBADI
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px 14px',
              fontSize: '10.5px',
              padding: '10px 12px',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              marginTop: '6px',
            }}
          >
            <div><span style={{ color: '#475569' }}>Nama Lengkap:</span> <strong style={{ textTransform: 'uppercase' }}>{submittedData.nama}</strong></div>
            <div><span style={{ color: '#475569' }}>NIK:</span> <strong>{submittedData.nik}</strong></div>
            <div><span style={{ color: '#475569' }}>TTL:</span> <strong>{submittedData.ttl}</strong></div>
            <div><span style={{ color: '#475569' }}>Jenis Kelamin / Agama:</span> <strong>{submittedData.gender} / {submittedData.agama}</strong></div>
            <div><span style={{ color: '#475569' }}>Provinsi:</span> <strong>{submittedData.provinsi}</strong></div>
            <div><span style={{ color: '#475569' }}>No. WA / HP:</span> <strong>{submittedData.noHp}</strong></div>
            <div><span style={{ color: '#475569' }}>Email:</span> <strong>{submittedData.email}</strong></div>
            <div><span style={{ color: '#475569' }}>Instagram:</span> <strong style={{ color: '#1d4ed8' }}>{submittedData.instagram}</strong></div>
            <div style={{ gridColumn: 'span 2' }}><span style={{ color: '#475569' }}>Alamat Domisili:</span> <strong>{submittedData.alamatDomisili}</strong></div>
            {submittedData.alamatKtp && <div style={{ gridColumn: 'span 2' }}><span style={{ color: '#475569' }}>Alamat KTP:</span> <strong>{submittedData.alamatKtp}</strong></div>}
            <div><span style={{ color: '#475569' }}>Follow Sosmed:</span> <strong style={{ color: '#15803d' }}>{submittedData.followSosmed}</strong></div>
          </div>
        </div>

        {/* Section B */}
        <div style={{ marginBottom: '14px' }}>
          <div
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '800',
            }}
          >
            B. DATA AKADEMIK & UKT
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px 14px',
              fontSize: '10.5px',
              padding: '10px 12px',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              marginTop: '6px',
            }}
          >
            <div><span style={{ color: '#475569' }}>Perguruan Tinggi:</span> <strong>{submittedData.perguruanTinggi} ({submittedData.jenisPt})</strong></div>
            <div><span style={{ color: '#475569' }}>Fakultas / Prodi:</span> <strong>{submittedData.fakultasProdi}</strong></div>
            <div><span style={{ color: '#475569' }}>Jenjang / Semester:</span> <strong>{submittedData.jenjang} / Sem {submittedData.semester} ({submittedData.statusMahasiswa})</strong></div>
            <div><span style={{ color: '#475569' }}>NIM:</span> <strong>{submittedData.nim || '-'}</strong></div>
            <div><span style={{ color: '#475569' }}>{isMaba ? 'Nilai Rapor:' : 'IPK Terakhir:'}</span> <strong style={{ color: '#1d4ed8' }}>{submittedData.ipk}</strong></div>
            <div><span style={{ color: '#475569' }}>Perkiraan Lulus:</span> <strong>{submittedData.tahunKelulusan}</strong></div>
            <div><span style={{ color: '#475569' }}>Nominal UKT / Smt:</span> <strong style={{ color: '#15803d' }}>Rp {submittedData.nominalUkt}</strong></div>
            <div><span style={{ color: '#475569' }}>Status Pembayaran:</span> <strong>{submittedData.statusUkt}</strong></div>
            <div><span style={{ color: '#475569' }}>Riwayat Bantuan UKT:</span> <strong>{submittedData.pernahBeasiswaUkt}</strong></div>
            <div><span style={{ color: '#475569' }}>Beasiswa Aktif Lain:</span> <strong>{submittedData.sedangBeasiswaLain}</strong></div>
            <div style={{ gridColumn: 'span 2' }}><span style={{ color: '#475569' }}>Informasi Rekening:</span> <strong>{submittedData.bankRekening || '-'} {submittedData.nomorRekening || ''} {submittedData.atasNamaRekening ? `(a.n ${submittedData.atasNamaRekening})` : ''}</strong></div>
          </div>
        </div>

        {/* Section C & D */}
        <div style={{ marginBottom: '14px' }}>
          <div
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '800',
            }}
          >
            C & D. EKONOMI KELUARGA, STATUS YATIM & KOMITMEN SOSIAL
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px 14px',
              fontSize: '10.5px',
              padding: '10px 12px',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              marginTop: '6px',
            }}
          >
            <div><span style={{ color: '#475569' }}>Status Orang Tua:</span> <strong style={{ color: '#1d4ed8' }}>{submittedData.statusYatim}</strong></div>
            <div><span style={{ color: '#475569' }}>Nama Ortu / Wali:</span> <strong>{submittedData.namaOrtu}</strong></div>
            <div><span style={{ color: '#475569' }}>Pekerjaan Ortu:</span> <strong>{submittedData.pekerjaanOrtu} ({submittedData.kondisiPekerjaan})</strong></div>
            <div><span style={{ color: '#475569' }}>Penghasilan / Bln:</span> <strong style={{ color: '#15803d' }}>Rp {submittedData.penghasilanOrtu}</strong></div>
            <div><span style={{ color: '#475569' }}>Tanggungan / Rumah:</span> <strong>{submittedData.jumlahTanggungan} Orang / {submittedData.statusRumah}</strong></div>
            <div><span style={{ color: '#475569' }}>Kondisi Khusus:</span> <strong>{submittedData.kondisiKhusus}</strong></div>
            <div><span style={{ color: '#475569' }}>Bersedia Program Sosial DD:</span> <strong style={{ color: '#15803d' }}>{submittedData.bersediaProgramSosial}</strong></div>
            <div><span style={{ color: '#475569' }}>Bersedia Publikasi Medsos:</span> <strong style={{ color: '#15803d' }}>{submittedData.bersediaPublikasi}</strong></div>
          </div>
        </div>

        {/* Section E */}
        <div style={{ marginBottom: '14px' }}>
          <div
            style={{
              backgroundColor: '#1d4ed8',
              color: '#ffffff',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '11px',
              fontWeight: '800',
            }}
          >
            E. KELENGKAPAN DOKUMEN TERLAMPIR
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px 14px',
              fontSize: '9.5px',
              padding: '10px 12px',
              backgroundColor: '#f8fafc',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              marginTop: '6px',
            }}
          >
            {docSlots.map((doc) => {
              const uploaded = submittedData.uploadedFiles[doc.key];
              return (
                <div
                  key={doc.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid #e2e8f0',
                    padding: '2px 0',
                  }}
                >
                  <span style={{ color: '#475569', fontWeight: '600' }}>{doc.no}. {doc.name.replace(' *', '')}</span>
                  <span style={{ color: uploaded ? '#15803d' : '#475569', fontWeight: uploaded ? '800' : '500' }}>
                    {uploaded ? 'Terlampir' : '-'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid #cbd5e1',
            paddingTop: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '9.5px',
            color: '#475569',
            fontWeight: '700',
          }}
        >
          <p style={{ margin: 0 }}>Dokumen ini diterbitkan otomatis oleh Sistem Seleksi BUKTY — Dompet Dhuafa.</p>
          <div style={{ color: '#111827', fontWeight: '900' }}>Panitia Seleksi BUKTY 2026</div>
        </div>
      </div>
    </div>
  );
}
