import React, { useState, useEffect, useRef, useId } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  User,
  GraduationCap,
  HeartHandshake,
  FileText,
  ShieldCheck,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { formatRupiah } from '../utils/buktyConfig';
import { registrationsApi, uploadApi } from '../services/apiClient';
import { validateRegistrationStep } from './registration/validation';
import RegistrationReceipt from './registration/RegistrationReceipt';
import StepPersonalData from './registration/StepPersonalData';
import StepAcademicData from './registration/StepAcademicData';
import StepFamilyEconomy from './registration/StepFamilyEconomy';
import StepDocumentUpload from './registration/StepDocumentUpload';
import StepFinalStatement from './registration/StepFinalStatement';

const DRAFT_STORAGE_KEY = 'bukty_draft_v1';

export default function RegistrationFormModal({ isOpen, onClose }) {
  const titleId = useId();
  const [currentStep, setCurrentStep] = useState(1);
  const [submittedData, setSubmittedData] = useState(null);

  const [formData, setFormData] = useState({
    nama: '',
    nik: '',
    ttl: '',
    gender: '',
    agama: '',
    provinsi: '',
    alamatDomisili: '',
    alamatKtp: '',
    noHp: '',
    email: '',
    instagram: '',
    followSosmed: '',
    statusMahasiswa: 'Mahasiswa Aktif',
    jenisPt: 'PTN',
    perguruanTinggi: '',
    fakultasProdi: '',
    jenjang: '',
    semester: '',
    nim: '',
    ipk: '',
    tahunKelulusan: '',
    nominalUkt: '',
    statusUkt: '',
    kendalaUkt: '',
    upayaUkt: '',
    pernahBeasiswaUkt: '',
    detailBeasiswaUktLama: '',
    sedangBeasiswaLain: '',
    detailBeasiswaLain: '',
    prestasiText: '',
    nomorRekening: '',
    bankRekening: '',
    atasNamaRekening: '',
    statusYatim: '',
    namaOrtu: '',
    pekerjaanOrtu: '',
    penghasilanOrtu: '',
    jumlahTanggungan: '',
    kondisiPekerjaan: '',
    statusRumah: '',
    kondisiKhusus: '',
    pengalamanSosial: '',
    bersediaProgramSosial: '',
    bersediaPublikasi: '',
    uploadedFiles: {},
    pernyataan1: false,
    pernyataan2: false,
  });

  const [validationErrors, setValidationErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const modalBodyRef = useRef(null);
  const blobUrlsRef = useRef({});

  useEffect(() => {
    const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (savedDraft) {
      try {
        const parsed = JSON.parse(savedDraft);
        const rawFiles = parsed.uploadedFiles || {};
        const validFiles = {};
        Object.keys(rawFiles).forEach((k) => {
          const f = rawFiles[k];
          if (f && f.fileUrl && f.fileUrl !== '#') {
            validFiles[k] = { ...f, isUploading: false, uploadError: null };
          }
        });
        setFormData((prev) => ({ ...prev, ...parsed, uploadedFiles: validFiles, jenisPt: 'PTN' }));
      } catch {
        // Ignore malformed localStorage draft
      }
    }

    return () => {
      Object.values(blobUrlsRef.current).forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore revoke error
        }
      });
      blobUrlsRef.current = {};
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const saveDraftToLocalStorage = (data) => {
    try {
      const cleanUploadedFiles = {};
      Object.keys(data.uploadedFiles || {}).forEach((k) => {
        const fileObj = data.uploadedFiles[k];
        if (fileObj && fileObj.fileUrl && fileObj.fileUrl !== '#' && !fileObj.isUploading && !fileObj.uploadError) {
          const rest = { ...fileObj };
          delete rest.previewUrl;
          delete rest.isUploading;
          delete rest.uploadError;
          cleanUploadedFiles[k] = rest;
        }
      });
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ ...data, uploadedFiles: cleanUploadedFiles }));
    } catch {
      // Ignore storage quota error
    }
  };

  const handleChange = (field, value) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      saveDraftToLocalStorage(updated);
      return updated;
    });
  };

  const handleCurrencyChange = (field, rawValue) => {
    handleChange(field, formatRupiah(rawValue));
  };

  const handleFileUpload = async (docKey, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setValidationErrors(['Ukuran berkas maksimal 5 MB per file. Silakan kompres berkas terlebih dahulu.']);
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Revoke previous object URL for this slot to prevent memory leaks
    if (blobUrlsRef.current[docKey]) {
      try {
        URL.revokeObjectURL(blobUrlsRef.current[docKey]);
      } catch {
        // Ignore revoke error
      }
      delete blobUrlsRef.current[docKey];
    }

    const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|heic)$/i.test(file.name);
    const localPreviewUrl = isImage ? URL.createObjectURL(file) : null;
    if (localPreviewUrl) {
      blobUrlsRef.current[docKey] = localPreviewUrl;
    }

    const sizeText = (file.size / 1024 / 1024).toFixed(2) + ' MB';

    const tempInfo = {
      name: file.name,
      size: sizeText,
      previewUrl: localPreviewUrl,
      isUploading: true,
      uploadError: null,
    };

    setFormData((prev) => ({
      ...prev,
      uploadedFiles: { ...prev.uploadedFiles, [docKey]: tempInfo },
    }));

    let jsonResult = null;
    let lastError = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const json = await uploadApi.uploadFile(file, 'applicant');
        if (!json.fileUrl || json.fileUrl === '#') {
          throw new Error(json.message || 'Gagal mengunggah berkas ke penyimpanan server');
        }
        jsonResult = json;
        break;
      } catch (err) {
        lastError = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }

    if (jsonResult) {
      const finalInfo = {
        name: file.name,
        size: sizeText,
        fileName: jsonResult.fileName || file.name,
        fileUrl: jsonResult.fileUrl || `/api/files/${jsonResult.fileName}`,
        previewUrl: localPreviewUrl,
        isUploading: false,
        uploadError: null,
      };

      setFormData((prev) => {
        const updated = {
          ...prev,
          uploadedFiles: { ...prev.uploadedFiles, [docKey]: finalInfo },
        };
        saveDraftToLocalStorage(updated);
        return updated;
      });
    } else {
      const failedInfo = {
        name: file.name,
        size: sizeText,
        previewUrl: localPreviewUrl,
        isUploading: false,
        uploadError: lastError?.message || 'Gagal mengunggah ke server. Silakan pilih ulang berkas ini.',
      };
      setFormData((prev) => {
        const updated = {
          ...prev,
          uploadedFiles: { ...prev.uploadedFiles, [docKey]: failedInfo },
        };
        saveDraftToLocalStorage(updated);
        return updated;
      });
    }
  };

  const totalSteps = 5;

  const handleNextStep = () => {
    const errors = validateRegistrationStep(currentStep, formData);
    if (errors.length > 0) {
      setValidationErrors(errors);
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setValidationErrors([]);
    setCurrentStep((prev) => {
      const next = Math.min(totalSteps, prev + 1);
      setTimeout(() => modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 50);
      return next;
    });
  };

  const handlePrevStep = () => {
    setValidationErrors([]);
    setCurrentStep((prev) => {
      const next = Math.max(1, prev - 1);
      setTimeout(() => modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 50);
      return next;
    });
  };

  const handleJumpStep = (targetStep) => {
    setValidationErrors([]);
    setCurrentStep(targetStep);
    setTimeout(() => modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }), 50);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const allErrors = [
      ...validateRegistrationStep(1, formData),
      ...validateRegistrationStep(2, formData),
      ...validateRegistrationStep(3, formData),
      ...validateRegistrationStep(4, formData),
    ];
    if (!formData.pernyataan1 || !formData.pernyataan2) {
      allErrors.push('Mohon centang seluruh kotak pernyataan persetujuan akhir.');
    }

    if (allErrors.length > 0) {
      setValidationErrors(allErrors);
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setValidationErrors([]);
    setIsSubmitting(true);

    const cleanUploadedFiles = {};
    Object.keys(formData.uploadedFiles || {}).forEach((k) => {
      const f = formData.uploadedFiles[k];
      if (f && f.fileUrl && f.fileUrl !== '#') {
        const metadata = { ...f };
        delete metadata.previewUrl;
        delete metadata.isUploading;
        delete metadata.uploadError;
        cleanUploadedFiles[k] = metadata;
      }
    });

    const submissionPayload = {
      ...formData,
      uploadedFiles: cleanUploadedFiles,
    };

    try {
      const json = await registrationsApi.submit(submissionPayload);
      const formattedTime = json.submittedAt
        ? new Date(json.submittedAt).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })
        : new Date().toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' });

      setSubmittedData({
        ...submissionPayload,
        regId: json.regId,
        submittedAt: formattedTime,
      });
      setIsSubmitting(false);
      localStorage.removeItem(DRAFT_STORAGE_KEY);

      try {
        const { default: confetti } = await import('canvas-confetti');
        confetti({
          particleCount: 120,
          spread: 75,
          origin: { y: 0.6 },
          colors: ['#1D4ED8', '#FFD60A', '#3B82F6', '#FACC15'],
        });
      } catch {
        // Ignore confetti failure
      }
    } catch (err) {
      setIsSubmitting(false);
      const errs =
        Array.isArray(err?.data?.errors) && err.data.errors.length > 0
          ? err.data.errors
          : [err?.message || 'Gagal menyimpan pendaftaran ke server database BUKTY.'];
      setValidationErrors(errs);
      modalBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-[#FFFDF5] sm:bg-black/65 sm:backdrop-blur-sm overflow-y-auto id-printable-backdrop"
    >
      <div className="bg-[#FFFDF5] border-0 sm:border-[3px] border-[#111827] w-full max-w-4xl rounded-none sm:rounded-3xl shadow-none sm:shadow-[8px_8px_0px_#111827] h-full sm:max-h-[94vh] flex flex-col overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="bg-[#1D4ED8] text-white border-b-[2.5px] border-[#111827] p-4 sm:p-5 flex items-center justify-between no-print shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#FFD60A] text-[#111827] border-2 border-[#111827] rounded-xl flex items-center justify-center font-black shadow-[2px_2px_0px_#111827]">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h3 id={titleId} className="font-black text-sm sm:text-base md:text-lg !text-white">
                Formulir Pendaftaran BUKTY — Dompet Dhuafa
              </h3>
              <p className="text-[11px] font-bold text-blue-100 hidden sm:block">
                Bantuan UKT Yatim Periode 2027 — Langkah {currentStep} dari {totalSteps}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] p-2 bg-white text-[#111827] border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] transition-colors cursor-pointer flex items-center justify-center"
            aria-label="Tutup Formulir"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedData ? (
          <RegistrationReceipt
            submittedData={submittedData}
            modalBodyRef={modalBodyRef}
            onDone={() => {
              setSubmittedData(null);
              onClose();
            }}
          />
        ) : (
          <div ref={modalBodyRef} className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
            {/* Step Wizard Progress Bar */}
            <div className="flex items-center justify-between max-w-2xl mx-auto">
              {[
                { step: 1, label: 'Data Pribadi', icon: User },
                { step: 2, label: 'Akademik & UKT', icon: GraduationCap },
                { step: 3, label: 'Keluarga & Sosial', icon: HeartHandshake },
                { step: 4, label: 'Unggah 13 Berkas', icon: FileText },
                { step: 5, label: 'Pernyataan', icon: ShieldCheck },
              ].map((item) => {
                const IconComp = item.icon;
                const isActive = currentStep === item.step;
                const isDone = currentStep > item.step;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => handleJumpStep(item.step)}
                    className="flex flex-col items-center gap-1.5 flex-1 group cursor-pointer border-0 bg-transparent rounded-xl py-1 focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
                    title={`Pindah ke ${item.label}`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl border-2 border-[#111827] flex items-center justify-center font-black text-xs transition-all group-hover:scale-105 ${
                        isActive
                          ? 'bg-[#FFD60A] text-[#111827] shadow-[3px_3px_0px_#111827] scale-105'
                          : isDone
                          ? 'bg-[#1D4ED8] text-white shadow-[2px_2px_0px_#111827]'
                          : 'bg-white text-gray-600 hover:bg-[#EFF6FF]'
                      }`}
                    >
                      <IconComp className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold hidden sm:block transition-colors ${
                        isActive ? 'text-[#1D4ED8]' : 'text-gray-600'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Validation Errors Alert */}
            {validationErrors.length > 0 && (
              <div className="bg-red-50 border-2 border-red-600 p-4 rounded-2xl space-y-2 shadow-[3px_3px_0px_#DC2626]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-black text-red-700 text-xs uppercase tracking-wider">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Mohon Lengkapi Kolom Berikut ({validationErrors.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setValidationErrors([])}
                    aria-label="Tutup daftar error"
                    className="text-gray-600 hover:text-black font-extrabold text-xs cursor-pointer min-w-[32px] min-h-[32px]"
                  >
                    ✕
                  </button>
                </div>
                <ul className="list-disc list-inside text-xs font-bold text-red-700 space-y-1 pt-1">
                  {validationErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {currentStep === 1 && <StepPersonalData formData={formData} onChange={handleChange} />}
            {currentStep === 2 && (
              <StepAcademicData
                formData={formData}
                onChange={handleChange}
                onCurrencyChange={handleCurrencyChange}
              />
            )}
            {currentStep === 3 && (
              <StepFamilyEconomy
                formData={formData}
                onChange={handleChange}
                onCurrencyChange={handleCurrencyChange}
              />
            )}
            {currentStep === 4 && <StepDocumentUpload formData={formData} onFileUpload={handleFileUpload} />}
            {currentStep === 5 && <StepFinalStatement formData={formData} onChange={handleChange} />}
          </div>
        )}

        {/* Modal Footer Navigation */}
        {!submittedData && (
          <div className="bg-[#EFF6FF] border-t-2 border-[#111827] p-4 sm:p-5 flex items-center justify-between no-print shrink-0">
            <button
              type="button"
              onClick={handlePrevStep}
              disabled={currentStep === 1}
              className={`btn-secondary text-xs min-h-[44px] py-2.5 w-[110px] sm:w-[130px] ${
                currentStep === 1 ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Kembali</span>
            </button>

            <span className="text-xs font-black text-gray-600 font-mono-code">
              {currentStep} / {totalSteps}
            </span>

            {currentStep < totalSteps ? (
              <button type="button" onClick={handleNextStep} className="btn-primary text-xs min-h-[44px] py-2.5 w-[110px] sm:w-[130px]">
                <span>Lanjut</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="btn-yellow text-xs min-h-[44px] py-2.5 w-[125px] sm:w-[150px] disabled:opacity-75"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Kirim Data</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
