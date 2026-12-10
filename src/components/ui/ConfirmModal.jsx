import React, { useEffect, useId } from 'react';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';

export default function ConfirmModal({
  isOpen,
  title = 'Konfirmasi Tindakan',
  message,
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  variant = 'primary', // 'primary' | 'danger' | 'success'
  isLoading = false,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isLoading, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';
  const isSuccess = variant === 'success';

  const confirmClass = isDanger
    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
    : isSuccess
    ? 'bg-[#15803D] hover:bg-[#14532D] text-white'
    : 'bg-[#1D4ED8] hover:bg-[#1E3A8A] text-white';

  const iconBgClass = isDanger
    ? 'bg-[#DC2626] text-white'
    : isSuccess
    ? 'bg-[#15803D] text-white'
    : 'bg-[#FFD60A] text-[#111827]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => {
        if (!isLoading) onCancel?.();
      }}
    >
      <div
        className="bg-white border-[3px] border-[#111827] w-full max-w-md rounded-3xl p-6 shadow-[8px_8px_0px_#111827] space-y-5 text-[#111827]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-2xl border-2 border-[#111827] flex items-center justify-center shrink-0 shadow-[2px_2px_0px_#111827] ${iconBgClass}`}
            >
              {isSuccess ? <CheckCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            </div>
            <h3 id={titleId} className="text-base sm:text-lg font-black font-heading">
              {title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Tutup dialog"
            className="min-w-[44px] min-h-[44px] bg-[#EFF6FF] border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm font-semibold text-gray-700 whitespace-pre-line leading-relaxed">
          {message}
        </p>

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="btn-secondary flex-1 min-h-[44px] py-2.5 text-xs disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 min-h-[44px] py-2.5 px-4 text-xs font-black border-2 border-[#111827] rounded-xl shadow-[3px_3px_0px_#111827] cursor-pointer disabled:opacity-60 transition-colors ${confirmClass}`}
          >
            {isLoading ? 'Memproses...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
