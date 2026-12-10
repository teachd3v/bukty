import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages = new Set([1, 2, current - 1, current, current + 1, total - 1, total]);
  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  const result = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push('ellipsis-' + sorted[i]);
    }
    result.push(sorted[i]);
  }
  return result;
}

export default function PaginationControls({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  className = '',
}) {
  if (!totalPages || totalPages <= 1) return null;

  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const pages = buildPageList(safePage, totalPages);

  return (
    <nav
      aria-label="Navigasi halaman"
      className={`bg-[#FFFDF5] px-3 sm:px-4 py-2.5 border-t-2 border-[#111827] flex items-center justify-between gap-2 flex-wrap ${className}`}
    >
      <button
        type="button"
        onClick={() => onPageChange(safePage - 1)}
        disabled={safePage <= 1}
        aria-label="Halaman sebelumnya"
        className="inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black cursor-pointer transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <span className="hidden sm:inline">Sebelumnya</span>
      </button>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        {pages.map((item) => {
          if (typeof item === 'string') {
            return (
              <span
                key={item}
                aria-hidden="true"
                className="px-1.5 text-xs font-black text-gray-600"
              >
                …
              </span>
            );
          }
          const isActive = item === safePage;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-w-[44px] min-h-[44px] px-2.5 rounded-xl border-2 font-black text-xs cursor-pointer transition-all ${
                isActive
                  ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                  : 'bg-white text-[#111827] border-[#111827]/40 hover:border-[#111827] hover:bg-[#EFF6FF]'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(safePage + 1)}
        disabled={safePage >= totalPages}
        aria-label="Halaman berikutnya"
        className="inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] px-3 py-1.5 rounded-xl border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black cursor-pointer transition-colors"
      >
        <span className="hidden sm:inline">Berikutnya</span>
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
