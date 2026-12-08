import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Download,
  Clock,
  ArrowLeft,
  Eye,
  Search,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { buildSiteSchedule, toWibIso } from '../utils/buktyConfig';

const PAGE_SIZE = 10;

export default function PantukhirPage() {
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [recipients, setRecipients] = useState([]);
  const [timeLeft, setTimeLeft] = useState(null);
  const [isReleased, setIsReleased] = useState(() => window.location.hash === '#bypasspantukhir');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('ALL');
  const [selectedCampus, setSelectedCampus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAll, setShowAll] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const listRef = useRef(null);

  const schedule = buildSiteSchedule(config);
  const isBypassMode = window.location.hash === '#bypasspantukhir';

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Pengumuman Pantukhir — BUKTY 2027';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    const loadData = async () => {
      try {
        const configRes = await fetch('/api/announcement', { cache: 'no-store' });
        const configJson = await configRes.json();
        if (configJson.success && configJson.data) {
          setConfig(configJson.data);
          calculateReleaseStatus(configJson.data.pantukhir_publish_time);
        }

        const recRes = await fetch('/api/pantukhir', { cache: 'no-store' });
        const recJson = await recRes.json();
        if (recJson.success && Array.isArray(recJson.data)) {
          setRecipients(recJson.data);
        }
      } catch (err) {
        console.error('Failed to load Pantukhir data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const calculateReleaseStatus = (publishTimeStr) => {
    if (window.location.hash === '#bypasspantukhir') {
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
    const now = new Date().getTime();
    const diff = target - now;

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
  };

  useEffect(() => {
    if (!config || !config.pantukhir_publish_time) return;
    const interval = setInterval(() => {
      calculateReleaseStatus(config.pantukhir_publish_time);
    }, 1000);
    return () => clearInterval(interval);
  }, [config]);

  useEffect(() => {
    if (!previewFile) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewFile(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewFile]);

  const provinceCounts = useMemo(() => {
    const counts = new Map();
    for (const r of recipients) {
      const prov = (r.provinsi || '').trim();
      if (!prov) continue;
      counts.set(prov, (counts.get(prov) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'id'))
      .map(([name, count]) => ({ name, count }));
  }, [recipients]);

  const campusCounts = useMemo(() => {
    const counts = new Map();
    for (const r of recipients) {
      const campus = (r.perguruan_tinggi || '').trim();
      if (!campus) continue;
      counts.set(campus, (counts.get(campus) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => a[0].localeCompare(b[0], 'id'))
      .map(([name, count]) => ({ name, count }));
  }, [recipients]);

  const filteredRecipients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return recipients.filter((r) => {
      if (selectedProvince !== 'ALL' && (r.provinsi || '').trim() !== selectedProvince) {
        return false;
      }
      if (selectedCampus !== 'ALL' && (r.perguruan_tinggi || '').trim() !== selectedCampus) {
        return false;
      }
      if (!query) return true;
      return (
        (r.nama || '').toLowerCase().includes(query) ||
        (r.perguruan_tinggi || '').toLowerCase().includes(query) ||
        (r.provinsi || '').toLowerCase().includes(query) ||
        (r.reg_id || '').toLowerCase().includes(query)
      );
    });
  }, [recipients, searchQuery, selectedProvince, selectedCampus]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedProvince, selectedCampus]);

  const totalPages = Math.max(1, Math.ceil(filteredRecipients.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = filteredRecipients.length === 0 ? 0 : showAll ? 0 : (safePage - 1) * PAGE_SIZE;
  const visibleRecipients = showAll
    ? filteredRecipients
    : filteredRecipients.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const hasActiveFilter = Boolean(
    searchQuery.trim() || selectedProvince !== 'ALL' || selectedCampus !== 'ALL'
  );

  const handleResetFilters = () => {
    setSearchQuery('');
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

  const hasSkFile = Boolean(config && config.pantukhir_file_url && config.pantukhir_file_url !== '#');
  const hasWaUrl = Boolean(config?.wa_group_pantukhir_url);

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

          {isBypassMode && (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FEF9C3] border-2 border-[#111827] text-[11px] font-black text-[#111827] shadow-[2px_2px_0px_#111827]">
              Preview Admin
            </span>
          )}
        </div>

        {/* Unified Hero Header */}
        <header className="bg-white border-[2.5px] sm:border-[3px] border-[#111827] px-4 py-5 sm:p-6 rounded-2xl sm:rounded-3xl shadow-[4px_4px_0px_#111827] sm:shadow-[6px_6px_0px_#111827] text-center space-y-2">
          <p className="text-[11px] font-black uppercase tracking-widest text-gray-500">
            Pantukhir BUKTY 2027 • {schedule.pantukhirDate}
          </p>
          <h1 className="text-xl sm:text-3xl font-black font-heading tracking-wide leading-snug">
            Penerima Bantuan UKT Yatim <span className="text-[#1D4ED8]">(BUKTY)</span>
          </h1>
          {isReleased ? (
            <p className="text-xs sm:text-sm text-gray-600 font-bold leading-relaxed">
              Selamat kepada <strong className="text-[#15803D]">{recipients.length} mahasiswa terpilih</strong> penerima bantuan UKT periode 2027.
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
                <p className="text-xs text-gray-500 font-bold">Jadwal rilis: {schedule.pantukhirDate}</p>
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
                    <span className="text-[9px] font-black text-gray-500 uppercase mt-1 block">{unit.label}</span>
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
                        <p className="text-[11px] text-gray-500 font-semibold">Dokumen resmi kelulusan BUKTY 2027</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        id="pantukhir-preview-sk"
                        type="button"
                        onClick={() =>
                          setPreviewFile({
                            title: 'SK Penetapan Penerima (PDF)',
                            url: config.pantukhir_file_url,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] text-[#111827] text-xs font-black shadow-[3px_3px_0px_#111827] transition-all cursor-pointer w-full"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratinjau</span>
                      </button>

                      <a
                        id="pantukhir-download-sk"
                        href={config.pantukhir_file_url}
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
                      href={config.wa_group_pantukhir_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border-2 border-[#111827] bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-black shadow-[3px_3px_0px_#111827] transition-all w-full"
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
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        <input
                          id="pantukhir-search"
                          type="search"
                          placeholder="Cari nama atau no. reg..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full h-10 pl-9 pr-8 rounded-xl border-2 border-[#111827] bg-white text-xs sm:text-[13px] font-bold text-[#111827] placeholder:text-gray-400 placeholder:font-semibold outline-none focus:border-[#1D4ED8] focus:bg-[#FEFCE8] focus:shadow-[3px_3px_0px_#1D4ED8] transition-all [&::-webkit-search-cancel-button]:hidden"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Hapus pencarian"
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-[#111827] rounded-md cursor-pointer"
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
                          <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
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
                          <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-gray-600">
                  <div className="flex items-center gap-2">
                    <span>
                      {filteredRecipients.length === 0
                        ? '0 penerima'
                        : `Menampilkan ${startIndex + 1}–${startIndex + visibleRecipients.length} dari ${filteredRecipients.length} penerima`}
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

                  {filteredRecipients.length > PAGE_SIZE && (
                    <button
                      id="pantukhir-toggle-all"
                      type="button"
                      onClick={() => setShowAll((prev) => !prev)}
                      className="text-[#1D4ED8] hover:underline font-black cursor-pointer"
                    >
                      {showAll ? `Per Halaman (${PAGE_SIZE})` : `Lihat Semua (${filteredRecipients.length})`}
                    </button>
                  )}
                </div>
              </div>

              {/* Empty State */}
              {filteredRecipients.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm text-gray-500 font-bold">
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
                        <span className="w-6 pt-0.5 text-[11px] font-black font-mono-code text-gray-400 text-right shrink-0">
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
                                <span className="font-semibold text-gray-500">{item.provinsi}</span>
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
                            <td className="py-2.5 px-4 text-center border-r border-[#111827]/10 font-mono-code text-gray-400">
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
              {!showAll && totalPages > 1 && (
                <div className="bg-[#FFFDF5] px-3 sm:px-4 py-2.5 border-t-2 border-[#111827] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(safePage - 1)}
                    disabled={safePage <= 1}
                    aria-label="Halaman sebelumnya"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Sebelumnya</span>
                  </button>

                  <div className="flex items-center gap-1 flex-wrap justify-center">
                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => {
                      const isActive = pageNum === safePage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => handlePageChange(pageNum)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`min-w-[34px] h-[34px] px-2 rounded-lg border-2 font-black text-xs cursor-pointer transition-all ${
                            isActive
                              ? 'bg-[#1D4ED8] text-white border-[#111827] shadow-[2px_2px_0px_#111827]'
                              : 'bg-white text-[#111827] border-[#111827]/30 hover:border-[#111827] hover:bg-[#EFF6FF]'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => handlePageChange(safePage + 1)}
                    disabled={safePage >= totalPages}
                    aria-label="Halaman berikutnya"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border-2 border-[#111827] bg-white hover:bg-[#EFF6FF] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-black cursor-pointer transition-colors"
                  >
                    <span className="hidden sm:inline">Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Mobile-Friendly PDF Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="bg-white border-[3px] border-[#111827] w-full max-w-5xl h-[88vh] rounded-2xl sm:rounded-3xl overflow-hidden shadow-[8px_8px_0px_#111827] flex flex-col text-[#111827]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#EFF6FF] px-3 sm:px-4 py-3 border-b-2 border-[#111827] flex items-center justify-between gap-2 shrink-0">
              <h3 className="font-extrabold text-xs sm:text-sm text-[#111827] truncate">{previewFile.title}</h3>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FFD60A] border-2 border-[#111827] rounded-lg text-[11px] font-black shadow-[2px_2px_0px_#111827] hover:bg-[#EAB308] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  aria-label="Tutup pratinjau"
                  className="p-1.5 bg-white border-2 border-[#111827] rounded-lg hover:bg-[#FFD60A] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-grow bg-gray-100 p-2 sm:p-4">
              <iframe
                src={previewFile.url}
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
