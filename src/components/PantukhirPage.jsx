import React, { useState, useEffect, useCallback, useRef, useId } from 'react';
import {
  FileText,
  Download,
  Clock,
  ArrowLeft,
  Eye,
  Search,
  Users,
  X,
  ChevronDown,
  ExternalLink,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { buildSiteSchedule, sanitizeExternalUrl, toWibIso } from '../utils/buktyConfig';
import { announcementApi, pantukhirApi } from '../services/apiClient';
import { captureException } from '../services/monitoring';
import PaginationControls from './ui/PaginationControls';

const PAGE_SIZE = 10;

export default function PantukhirPage() {
  const modalTitleId = useId();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [config, setConfig] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [recipientsLoading, setRecipientsLoading] = useState(false);
  const [totalRecipients, setTotalRecipients] = useState(0);
  const [provinceFacets, setProvinceFacets] = useState([]);
  const [campusFacets, setCampusFacets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 0 });
  const [timeLeft, setTimeLeft] = useState(null);
  const [isReleased, setIsReleased] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('ALL');
  const [selectedCampus, setSelectedCampus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const listRef = useRef(null);

  const schedule = buildSiteSchedule(config);
  const isBypassMode = window.location.hash === '#bypasspantukhir';

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Pengumuman Pantukhir — BUKTY 2027';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  const calculateReleaseStatus = useCallback((publishTimeStr, serverConfig) => {
    const serverReleased = Boolean(serverConfig?.pantukhir_released);
    const serverPreview = Boolean(serverConfig?.is_admin_preview);
    if (serverReleased || (window.location.hash === '#bypasspantukhir' && serverPreview)) {
      setIsReleased(true);
      setTimeLeft(null);
      return;
    }
    if (!publishTimeStr) {
      setIsReleased(false);
      return;
    }
    const wibIso = toWibIso(publishTimeStr, '', '00');
    const target = new Date(wibIso).getTime();
    const diff = target - Date.now();

    if (diff <= 0) {
      setIsReleased(true);
      setTimeLeft(null);
    } else {
      setIsReleased(false);
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / 1000 / 60) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    }
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const configJson = await announcementApi.getPublic();
      if (configJson?.success && configJson.data) {
        setConfig(configJson.data);
        calculateReleaseStatus(configJson.data.pantukhir_publish_time, configJson.data);
      }
    } catch (err) {
      captureException(err, { page: 'PantukhirPage', step: 'config' });
      setLoadError(err?.message || 'Gagal memuat informasi pengumuman Pantukhir.');
    } finally {
      setLoading(false);
    }
  }, [calculateReleaseStatus]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (!config || !config.pantukhir_publish_time || isReleased) return;
    const interval = setInterval(() => {
      calculateReleaseStatus(config.pantukhir_publish_time, config);
    }, 1000);
    return () => clearInterval(interval);
  }, [config, isReleased, calculateReleaseStatus]);

  const loadRecipients = useCallback(async () => {
    if (!isReleased) return;
    setRecipientsLoading(true);
    try {
      const json = await pantukhirApi.list({
        page: currentPage,
        limit: PAGE_SIZE,
        all: showAll ? 1 : undefined,
        search: debouncedSearch,
        province: selectedProvince !== 'ALL' ? selectedProvince : undefined,
        campus: selectedCampus !== 'ALL' ? selectedCampus : undefined,
      });
      setRecipients(Array.isArray(json?.data) ? json.data : []);
      if (json?.pagination) setPagination(json.pagination);
      if (typeof json?.totalRecipients === 'number') setTotalRecipients(json.totalRecipients);
      if (json?.filters?.provinces) setProvinceFacets(json.filters.provinces);
      if (json?.filters?.campuses) setCampusFacets(json.filters.campuses);
    } catch (err) {
      captureException(err, { page: 'PantukhirPage', step: 'recipients' });
      setLoadError(err?.message || 'Gagal memuat daftar penerima Pantukhir.');
    } finally {
      setRecipientsLoading(false);
    }
  }, [isReleased, currentPage, showAll, debouncedSearch, selectedProvince, selectedCampus]);

  useEffect(() => {
    loadRecipients();
  }, [loadRecipients]);

  useEffect(() => {
    if (!previewFile) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewFile(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewFile]);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, selectedProvince, selectedCampus, showAll]);

  const provinceCounts = provinceFacets;
  const campusCounts = campusFacets;
  const filteredRecipients = recipients;
  const totalPages = Math.max(1, pagination.totalPages || 1);
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = recipients.length === 0 ? 0 : showAll ? 0 : (safePage - 1) * PAGE_SIZE;
  const visibleRecipients = recipients;

  const hasActiveFilter = Boolean(
    debouncedSearch || selectedProvince !== 'ALL' || selectedCampus !== 'ALL'
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedProvince('ALL');
    setSelectedCampus('ALL');
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    if (listRef.current && listRef.current.getBoundingClientRect().top < 0) {
      listRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FFFDF5] text-[#111827]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-[#111827] border-t-[#FFD60A] rounded-full animate-spin"></div>
          <span className="font-extrabold text-xs">Memuat pengumuman...</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FFFDF5] text-[#111827] px-4">
        <div className="max-w-md w-full bg-white border-[3px] border-[#111827] rounded-3xl p-6 shadow-[6px_6px_0px_#111827] text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 border-2 border-[#111827] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-base sm:text-lg font-black font-heading">Gagal Memuat Pantukhir</h2>
          <p className="text-xs font-bold text-gray-600">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              loadConfig();
              if (isReleased) loadRecipients();
            }}
            className="btn-primary w-full py-2.5 text-xs"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  const safeSkUrl = sanitizeExternalUrl(config?.pantukhir_file_url, { allowRelativeFiles: true });
  const safeWaUrl = sanitizeExternalUrl(config?.wa_group_pantukhir_url);
  const hasSkFile = Boolean(safeSkUrl);
  const hasWaUrl = Boolean(safeWaUrl);

  return (
    <div className="min-h-[75vh] bg-[#FFFDF5] py-6 sm:py-10 flex flex-col items-center text-[#111827] px-3 sm:px-4">
      <div className="max-w-4xl w-full space-y-4 sm:space-y-5">
        {/* Compact Top Row */}
        <div className="flex items-center justify-between gap-2">
          <a
            id="pantukhir-back-home"
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-white border-2 border-[#111827] rounded-xl hover:bg-[#EFF6FF] shadow-[2.5px_2.5px_0px_#111827] transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </a>

          {isBypassMode && config?.is_admin_preview && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FEF9C3] border-2 border-[#111827] text-[11px] font-black text-[#111827] shadow-[2px_2px_0px_#111827]">
              Preview Admin
            </span>
          )}
        </div>

        {isBypassMode && !config?.pantukhir_released && !config?.is_admin_preview && (
          <div className="bg-[#FEF9C3] border-2 border-[#111827] p-4 rounded-2xl text-center text-xs font-black text-[#111827] shadow-[3px_3px_0px_#111827] flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0" />
            <span>
              Untuk membuka pratinjau pengumuman Pantukhir sebelum rilis, silakan login sebagai Admin terlebih dahulu.
            </span>
            <a href="/#admin" className="btn-primary py-1.5 px-3 text-xs shrink-0">
              Login Admin
            </a>
          </div>
        )}

        {/* Unified Hero Header */}
        <header className="bg-white border-[2.5px] sm:border-[3px] border-[#111827] px-4 py-5 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0px_#111827] sm:shadow-[6px_6px_0px_#111827] text-center space-y-2">
          <p className="text-[11px] font-black uppercase tracking-widest text-gray-600">
            Pantukhir BUKTY 2027 • {schedule.pantukhirDate}
          </p>
          <h1 className="text-xl sm:text-3xl font-black font-heading tracking-wide leading-snug">
            Penerima Bantuan UKT Yatim <span className="text-[#1D4ED8]">(BUKTY)</span>
          </h1>
          {isReleased ? (
            <p className="text-xs sm:text-sm text-gray-600 font-bold leading-relaxed">
              Selamat kepada{' '}
              <strong className="text-[#15803D]">
                {totalRecipients || pagination.total || recipients.length} mahasiswa terpilih
              </strong>{' '}
              penerima bantuan UKT periode 2027.
            </p>
          ) : (
            <p className="text-xs sm:text-sm text-gray-600 font-bold leading-relaxed">
              Daftar resmi penerima bantuan UKT periode 2027.
            </p>
          )}
        </header>

        {!isReleased ? (
          /* Countdown Card */
          <section className="bg-[#EFF6FF] border-[2.5px] sm:border-[3px] border-[#111827] p-6 sm:p-8 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0px_#111827] sm:shadow-[6px_6px_0px_#111827] text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] text-[#FFD60A] border-2 border-[#111827] flex items-center justify-center mx-auto shadow-[3px_3px_0px_#111827]">
              <Clock className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-extrabold text-sm text-gray-700 uppercase tracking-wide">
                Pengumuman Dibuka Dalam
              </h2>
              {config && config.pantukhir_publish_time ? (
                <p className="text-xs text-[#1D4ED8] font-black font-mono-code">
                  {new Date(toWibIso(config.pantukhir_publish_time, '', '00')).toLocaleString('id-ID', {
                    dateStyle: 'long',
                    timeStyle: 'short',
                    timeZone: 'Asia/Jakarta',
                  })}{' '}
                  WIB
                </p>
              ) : (
                <p className="text-xs text-gray-600 font-bold">Jadwal rilis: {schedule.pantukhirDate}</p>
              )}
            </div>

            {timeLeft && (
              <div className="flex gap-2.5 justify-center">
                {[
                  { label: 'Hari', value: timeLeft.days },
                  { label: 'Jam', value: timeLeft.hours },
                  { label: 'Menit', value: timeLeft.minutes },
                  { label: 'Detik', value: timeLeft.seconds },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="bg-white border-[2.5px] border-[#111827] p-3 rounded-2xl text-center min-w-[64px] sm:min-w-[74px] shadow-[3px_3px_0px_#111827]"
                  >
                    <span className="block font-black text-xl sm:text-2xl text-[#111827] font-mono-code leading-none">
                      {String(unit.value).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] font-black text-gray-600 uppercase mt-1 block">{unit.label}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {/* Compact Action Strip (SK + WhatsApp) */}
            {(hasSkFile || hasWaUrl) && (
              <div className={`grid grid-cols-1 ${hasSkFile && hasWaUrl ? 'sm:grid-cols-2' : ''} gap-3`}>
                {hasSkFile && (
                  <div className="bg-white border-[2.5px] border-[#111827] p-3.5 sm:p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shadow-[2px_2px_0px_#111827] shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-black text-xs sm:text-sm text-[#111827] leading-snug">
                          SK Penetapan Penerima (PDF)
                        </h2>
                        <p className="text-[11px] text-gray-600 font-semibold">Dokumen resmi kelulusan BUKTY 2027</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        id="pantukhir-preview-sk"
                        type="button"
                        onClick={() =>
                          setPreviewFile({
                            title: 'SK Penetapan Penerima (PDF)',
                            url: safeSkUrl,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] text-[#111827] text-xs font-black shadow-[3px_3px_0px_#111827] transition-all cursor-pointer w-full"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratinjau</span>
                      </button>

                      <a
                        id="pantukhir-download-sk"
                        href={safeSkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border-2 border-[#111827] bg-[#FFD60A] hover:bg-[#EAB308] text-[#111827] text-xs font-black shadow-[3px_3px_0px_#111827] transition-all cursor-pointer w-full"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh SK</span>
                      </a>
                    </div>
                  </div>
                )}

                {hasWaUrl && (
                  <div className="bg-white border-[2.5px] border-[#111827] p-3.5 sm:p-4 rounded-2xl shadow-[4px_4px_0px_#15803D] flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shadow-[2px_2px_0px_#111827] shrink-0">
                        <Users className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-black text-xs sm:text-sm text-[#111827] leading-snug">
                          Grup WhatsApp Penerima
                        </h2>
                        <p className="text-[11px] text-gray-600 font-semibold leading-snug">
                          Kesepakatan {schedule.agreementDate} • Pencairan {schedule.paymentDate}
                        </p>
                      </div>
                    </div>

                    <a
                      id="pantukhir-join-wa"
                      href={safeWaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border-2 border-[#111827] bg-[#15803D] hover:bg-[#14532D] text-white text-xs font-black shadow-[3px_3px_0px_#111827] transition-all w-full"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Gabung Grup WA</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Recipient List Card */}
            <section
              ref={listRef}
              className="bg-white border-[2.5px] sm:border-[3px] border-[#111827] rounded-2xl sm:rounded-3xl shadow-[4px_4px_0px_#111827] sm:shadow-[6px_6px_0px_#111827] overflow-hidden scroll-mt-4"
            >
              {/* Search & Filter Bar */}
              <div className="bg-[#EFF6FF] p-3 sm:p-4 border-b-2 border-[#111827] space-y-2.5">
                {(() => {
                  const showCampusFilter = campusCounts.length > 1;
                  const showProvinceFilter = provinceCounts.length > 1;
                  const searchMdSpan =
                    showCampusFilter && showProvinceFilter
                      ? 'md:col-span-5'
                      : showCampusFilter
                      ? 'md:col-span-8'
                      : showProvinceFilter
                      ? 'md:col-span-9'
                      : 'md:col-span-12';

                  return (
                    <div className="grid grid-cols-2 md:grid-cols-12 gap-2">
                      <div className={`relative col-span-2 ${searchMdSpan}`}>
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none" />
                        <input
                          id="pantukhir-search"
                          type="search"
                          placeholder="Cari nama atau no. reg..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full h-10 pl-9 pr-8 rounded-xl border-2 border-[#111827] bg-white text-xs sm:text-[13px] font-bold text-[#111827] placeholder:text-gray-600 placeholder:font-semibold outline-none focus:border-[#1D4ED8] focus:bg-[#FEFCE8] focus:shadow-[3px_3px_0px_#1D4ED8] transition-all [&::-webkit-search-cancel-button]:hidden"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Hapus pencarian"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-600 hover:text-[#111827] rounded-md cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {showCampusFilter && (
                        <div
                          className={`relative min-w-0 ${
                            showProvinceFilter ? 'col-span-1' : 'col-span-2'
                          } md:col-span-4`}
                        >
                          <select
                            id="pantukhir-campus-filter"
                            aria-label="Filter berdasarkan kampus"
                            value={selectedCampus}
                            onChange={(e) => setSelectedCampus(e.target.value)}
                            className={`w-full h-10 pl-3 pr-8 rounded-xl border-2 text-xs font-bold outline-none focus:border-[#1D4ED8] focus:bg-[#FEFCE8] focus:shadow-[3px_3px_0px_#1D4ED8] transition-all appearance-none truncate cursor-pointer ${
                              selectedCampus !== 'ALL'
                                ? 'bg-[#FEFCE8] border-[#1D4ED8] text-[#1D4ED8]'
                                : 'bg-white border-[#111827] text-[#111827]'
                            }`}
                          >
                            <option value="ALL">Semua Kampus ({campusCounts.length})</option>
                            {campusCounts.map((c) => (
                              <option key={c.name} value={c.name}>
                                {c.name} ({c.count})
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none" />
                        </div>
                      )}

                      {showProvinceFilter && (
                        <div
                          className={`relative min-w-0 ${
                            showCampusFilter ? 'col-span-1' : 'col-span-2'
                          } md:col-span-3`}
                        >
                          <select
                            id="pantukhir-province-filter"
                            aria-label="Filter berdasarkan provinsi"
                            value={selectedProvince}
                            onChange={(e) => setSelectedProvince(e.target.value)}
                            className={`w-full h-10 pl-3 pr-8 rounded-xl border-2 text-xs font-bold outline-none focus:border-[#1D4ED8] focus:bg-[#FEFCE8] focus:shadow-[3px_3px_0px_#1D4ED8] transition-all appearance-none truncate cursor-pointer ${
                              selectedProvince !== 'ALL'
                                ? 'bg-[#FEFCE8] border-[#1D4ED8] text-[#1D4ED8]'
                                : 'bg-white border-[#111827] text-[#111827]'
                            }`}
                          >
                            <option value="ALL">Semua Provinsi ({provinceCounts.length})</option>
                            {provinceCounts.map((p) => (
                              <option key={p.name} value={p.name}>
                                {p.name} ({p.count})
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 pointer-events-none" />
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>
                      {(pagination.total ?? recipients.length) === 0
                        ? '0 penerima'
                        : `Menampilkan ${startIndex + 1}–${startIndex + visibleRecipients.length} dari ${pagination.total ?? recipients.length} penerima`}
                    </span>
                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="text-[#1D4ED8] hover:underline font-black cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {(pagination.total ?? recipients.length) > PAGE_SIZE && (
                    <button
                      id="pantukhir-toggle-all"
                      type="button"
                      onClick={() => setShowAll((prev) => !prev)}
                      className="text-[#1D4ED8] hover:underline font-black cursor-pointer"
                    >
                      {showAll ? `Per Halaman (${PAGE_SIZE})` : `Lihat Semua (${pagination.total ?? recipients.length})`}
                    </button>
                  )}
                </div>
              </div>

              {/* Loading / Empty State */}
              {recipientsLoading && visibleRecipients.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs sm:text-sm text-gray-600 font-bold">
                  Memuat daftar penerima Pantukhir...
                </div>
              ) : filteredRecipients.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm text-gray-600 font-bold">
                    Tidak ditemukan penerima untuk pencarian ini.
                  </p>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FFD60A] border-2 border-[#111827] text-xs font-black shadow-[2px_2px_0px_#111827] cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile Compact List (Zero Horizontal Scroll) */}
                  <ul className="md:hidden divide-y divide-[#111827]/15 bg-white">
                    {visibleRecipients.map((item, index) => (
                      <li key={item.reg_id} className="px-3.5 py-3 flex items-start gap-2.5">
                        <span className="w-6 pt-0.5 text-[11px] font-black font-mono-code text-gray-600 text-right shrink-0">
                          {String(startIndex + index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-black text-[13px] text-[#111827] leading-snug break-words uppercase">
                            {item.nama}
                          </p>
                          <p className="text-xs font-semibold text-gray-600 leading-snug mt-0.5 break-words">
                            {item.perguruan_tinggi}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px]">
                            <span className="font-mono-code font-bold text-[#1D4ED8]">{item.reg_id}</span>
                            {item.provinsi && (
                              <>
                                <span className="text-gray-300">•</span>
                                <span className="font-semibold text-gray-600">{item.provinsi}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Desktop Clean Table (5 Columns) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FFFDF5] border-b-2 border-[#111827] text-gray-600 font-black uppercase text-[10px]">
                          <th className="py-2.5 px-4 w-12 text-center border-r-2 border-[#111827]">No</th>
                          <th className="py-2.5 px-4 border-r-2 border-[#111827]">Nama Lengkap</th>
                          <th className="py-2.5 px-4 border-r-2 border-[#111827]">Perguruan Tinggi</th>
                          <th className="py-2.5 px-4 border-r-2 border-[#111827]">Provinsi</th>
                          <th className="py-2.5 px-4 w-44">No. Registrasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#111827]/15 bg-white">
                        {visibleRecipients.map((item, index) => (
                          <tr key={item.reg_id} className="hover:bg-[#EFF6FF]/60 font-semibold text-gray-700 transition-colors">
                            <td className="py-2.5 px-4 text-center border-r border-[#111827]/10 font-mono-code text-gray-600">
                              {startIndex + index + 1}
                            </td>
                            <td className="py-2.5 px-4 border-r border-[#111827]/10 text-[#111827] font-black uppercase">
                              {item.nama}
                            </td>
                            <td className="py-2.5 px-4 border-r border-[#111827]/10">{item.perguruan_tinggi}</td>
                            <td className="py-2.5 px-4 border-r border-[#111827]/10">{item.provinsi || '-'}</td>
                            <td className="py-2.5 px-4 font-mono-code text-[#1D4ED8] font-bold whitespace-nowrap">
                              {item.reg_id}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Pagination Controls */}
              {!showAll && (
                <PaginationControls
                  currentPage={safePage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                />
              )}
            </section>
          </div>
        )}
      </div>

      {/* Mobile-Friendly PDF Preview Modal */}
      {previewFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="bg-white border-[3px] border-[#111827] w-full max-w-5xl h-[88vh] rounded-2xl sm:rounded-3xl overflow-hidden shadow-[8px_8px_0px_#111827] flex flex-col text-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#EFF6FF] px-3 sm:px-4 py-3 border-b-2 border-[#111827] flex items-center justify-between gap-2 shrink-0">
              <h3 id={modalTitleId} className="font-extrabold text-xs sm:text-sm text-[#111827] truncate">
                {previewFile.title}
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={sanitizeExternalUrl(previewFile.url, { allowRelativeFiles: true }) || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 bg-[#FFD60A] border-2 border-[#111827] rounded-lg text-[11px] font-black shadow-[2px_2px_0px_#111827] hover:bg-[#EAB308] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  aria-label="Tutup pratinjau"
                  className="min-w-[44px] min-h-[44px] p-2 bg-white border-2 border-[#111827] rounded-xl hover:bg-[#FFD60A] transition-colors cursor-pointer flex items-center justify-center shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="flex-grow bg-gray-100 p-2 sm:p-4">
              <iframe
                src={sanitizeExternalUrl(previewFile.url, { allowRelativeFiles: true }) || 'about:blank'}
                className="w-full h-full border-none rounded-xl sm:rounded-2xl bg-white"
                title={previewFile.title}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
