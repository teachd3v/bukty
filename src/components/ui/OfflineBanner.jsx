import React, { useState, useEffect } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#DC2626] text-white border-b-[2.5px] border-[#111827] px-4 py-2 text-xs font-extrabold flex items-center justify-center gap-2 z-50"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        Koneksi internet terputus. Perubahan ke server tertunda sementara — pastikan koneksi kembali sebelum mengirim data.
      </span>
    </div>
  );
}
