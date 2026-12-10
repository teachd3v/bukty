import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (type, message, durationMs = 4500) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev.slice(-4), { id, type, message: String(message || '') }]);
      if (durationMs > 0) {
        setTimeout(() => removeToast(id), durationMs);
      }
      return id;
    },
    [removeToast]
  );

  const toast = useMemo(
    () => ({
      success: (msg, duration) => addToast('success', msg, duration),
      error: (msg, duration) => addToast('error', msg, duration ?? 6000),
      warning: (msg, duration) => addToast('warning', msg, duration ?? 5500),
      info: (msg, duration) => addToast('info', msg, duration),
    }),
    [addToast]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-[100] flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((t) => {
          let styleCls = 'bg-white text-[#111827] border-[#111827]';
          let IconComp = Info;
          if (t.type === 'success') {
            styleCls = 'bg-[#DCFCE7] text-[#14532D] border-[#15803D]';
            IconComp = CheckCircle2;
          } else if (t.type === 'error') {
            styleCls = 'bg-[#FEE2E2] text-[#991B1B] border-[#DC2626]';
            IconComp = XCircle;
          } else if (t.type === 'warning') {
            styleCls = 'bg-[#FEF9C3] text-[#111827] border-[#111827]';
            IconComp = AlertTriangle;
          } else if (t.type === 'info') {
            styleCls = 'bg-[#EFF6FF] text-[#1E3A8A] border-[#1D4ED8]';
            IconComp = Info;
          }

          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto border-2 rounded-2xl p-3.5 shadow-[4px_4px_0px_#111827] flex items-start gap-2.5 text-xs font-extrabold ${styleCls}`}
            >
              <IconComp className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 whitespace-pre-line leading-snug">{t.message}</div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Tutup notifikasi"
                className="min-w-[32px] min-h-[32px] -my-1 -mr-1 rounded-lg hover:bg-black/10 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => {},
      error: () => {},
      warning: () => {},
      info: () => {},
    };
  }
  return ctx;
}
