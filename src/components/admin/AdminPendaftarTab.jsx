import React, { useMemo } from 'react';
import {
  Award,
  CheckCircle,
  Clock,
  DollarSign,
  Download,
  Eye,
  Filter,
  RefreshCw,
  Search,
  Trash2,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ADMIN_PASSING_SCORE,
  STATUS_YATIM_LIST,
  TARGET_PROVINCES,
  evaluateAdminScreening,
} from '../../utils/buktyConfig';
import PaginationControls from '../ui/PaginationControls';

export default function AdminPendaftarTab({
  rows,
  summary,
  pagination,
  isLoading,
  isBatchUpdating,
  isRecoveringFiles,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  adminRecFilter,
  onAdminRecFilterChange,
  adminSortOrder,
  onAdminSortOrderChange,
  yatimFilter,
  onYatimFilterChange,
  provinsiFilter,
  onProvinsiFilterChange,
  selectedIds,
  onToggleSelectAll,
  onToggleSelectRow,
  onPageChange,
  onRefresh,
  onRecoverFiles,
  onExportFilteredCSV,
  onExportAllCSV,
  onUpdateStatus,
  onBatchUpdateStatus,
  onSelectCandidate,
  onRequestDelete,
}) {
  const screenedRows = useMemo(
    () =>
      (rows || []).map((r) => ({
        ...r,
        adminScreening: evaluateAdminScreening(r, ADMIN_PASSING_SCORE),
      })),
    [rows]
  );

  const totalPendaftar = summary?.total || 0;
  const uniqueKampusCount = summary?.uniqueCampuses || 0;
  const saranLolosCount = summary?.saranLolos || 0;
  const saranGugurCount = summary?.saranGugur || 0;
  const interviewPipelineCount = summary?.pipeline || 0;
  const pendingCount = summary?.pending || 0;
  const totalNominal = summary?.totalNominal || 0;
  const pendingSaranGugurIds = summary?.pendingSaranGugurIds || [];

  const isFilterActive =
    statusFilter !== 'Semua' ||
    yatimFilter !== 'Semua' ||
    provinsiFilter !== 'Semua' ||
    adminRecFilter !== 'Semua' ||
    searchQuery.trim() !== '';

  return (
    <>
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Total Pendaftar</p>
            <h3 className="text-2xl font-black text-[#111827] font-heading mt-0.5">{totalPendaftar}</h3>
            <p className="text-[11px] font-bold text-[#1D4ED8] mt-0.5">{uniqueKampusCount} Kampus PTN</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Saran Lolos Admin</p>
            <h3 className="text-2xl font-black text-[#15803D] font-heading mt-0.5">{saranLolosCount}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">MS &amp; Skor ≥ {ADMIN_PASSING_SCORE}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Saran Gugur Admin</p>
            <h3 className="text-2xl font-black text-red-600 font-heading mt-0.5">{saranGugurCount}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Skor &lt; {ADMIN_PASSING_SCORE} / TMS</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Siap Wawancara</p>
            <h3 className="text-2xl font-black text-[#1D4ED8] font-heading mt-0.5">{interviewPipelineCount}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Masuk Tab Wawancara</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Pending Review</p>
            <h3 className="text-2xl font-black text-amber-700 font-heading mt-0.5">{pendingCount}</h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Belum diputuskan</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FEF9C3] text-amber-800 border-2 border-[#111827] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-extrabold text-gray-600 uppercase">Total UKT / Smt</p>
            <h3 className="text-lg font-black text-[#15803D] font-heading mt-0.5">
              Rp {(totalNominal / 1000000).toFixed(1)} Jt
            </h3>
            <p className="text-[11px] font-bold text-gray-600 mt-0.5">Seluruh pendaftar</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#DCFCE7] text-[#15803D] border-2 border-[#111827] flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Action & Filter Bar */}
      <div className="bg-white border-2 border-[#111827] p-4 rounded-2xl shadow-[4px_4px_0px_#111827] space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-center justify-between">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-600" />
            <input
              type="text"
              aria-label="Cari pendaftar"
              placeholder="Cari Nama / NIM / PTN / Provinsi..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="form-input pl-9 pr-3 py-2 text-xs font-bold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
            <div className="flex items-center gap-1.5 bg-[#EFF6FF] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold">
              <Filter className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <select
                aria-label="Filter status seleksi"
                value={statusFilter}
                onChange={(e) => onStatusFilterChange(e.target.value)}
                className="bg-transparent font-bold outline-none cursor-pointer"
              >
                <option value="Semua">Semua Status</option>
                <option value="Pending">Pending</option>
                <option value="Lolos Administrasi">Lolos Administrasi</option>
                <option value="Diterima">Diterima (Final)</option>
                <option value="Cadangan">Cadangan</option>
                <option value="Tidak Lolos">Tidak Lolos</option>
              </select>
            </div>

            <select
              aria-label="Filter saran admin"
              value={adminRecFilter}
              onChange={(e) => onAdminRecFilterChange(e.target.value)}
              className="bg-[#DCFCE7] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
            >
              <option value="Semua">Semua Saran Admin</option>
              <option value="SARAN_LOLOS">Saran Lolos (MS &amp; ≥ {ADMIN_PASSING_SCORE})</option>
              <option value="SARAN_GUGUR">Saran Gugur (&lt; {ADMIN_PASSING_SCORE} / TMS)</option>
            </select>

            <select
              aria-label="Urutkan pendaftar"
              value={adminSortOrder}
              onChange={(e) => onAdminSortOrderChange(e.target.value)}
              className="bg-white border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
            >
              <option value="score_desc">Urut: Skor Tertinggi</option>
              <option value="score_asc">Urut: Skor Terendah</option>
              <option value="newest">Urut: Terbaru</option>
            </select>

            <select
              aria-label="Filter status orang tua"
              value={yatimFilter}
              onChange={(e) => onYatimFilterChange(e.target.value)}
              className="bg-[#FEF9C3] border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
            >
              <option value="Semua">Semua Status Ortu</option>
              {STATUS_YATIM_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter provinsi"
              value={provinsiFilter}
              onChange={(e) => onProvinsiFilterChange(e.target.value)}
              className="bg-white border-2 border-[#111827] px-2.5 py-1.5 rounded-xl text-xs font-bold outline-none cursor-pointer"
            >
              <option value="Semua">Semua Provinsi</option>
              {TARGET_PROVINCES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bottom Row: Batch Screening Controls & Export */}
        <div className="pt-2.5 border-t-2 border-dashed border-[#111827]/15 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {pendingSaranGugurIds.length > 0 && (
              <button
                type="button"
                disabled={isBatchUpdating}
                onClick={() =>
                  onBatchUpdateStatus(
                    pendingSaranGugurIds,
                    'Tidak Lolos',
                    `Gugurkan otomatis ${pendingSaranGugurIds.length} pendaftar berstatus Pending yang memiliki Skor < ${ADMIN_PASSING_SCORE} atau TMS?\n\nStatus mereka akan diubah menjadi "Tidak Lolos" dan tidak masuk ke Tab Wawancara.`
                  )
                }
                className="px-3 py-2 min-h-[40px] bg-red-600 hover:bg-red-700 text-white border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer disabled:opacity-60"
                title={`Gugurkan seluruh pendaftar Pending dengan skor < ${ADMIN_PASSING_SCORE} atau TMS`}
              >
                <Zap className="w-3.5 h-3.5 text-[#FFD60A]" />
                <span>
                  {isBatchUpdating
                    ? 'Memproses...'
                    : `Gugurkan Saran Gugur (${pendingSaranGugurIds.length})`}
                </span>
              </button>
            )}

            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  disabled={isBatchUpdating}
                  onClick={() =>
                    onBatchUpdateStatus(
                      selectedIds,
                      'Lolos Administrasi',
                      `Loloskan ${selectedIds.length} pendaftar terpilih ke tahap Wawancara (status: Lolos Administrasi)?`
                    )
                  }
                  className="bg-[#15803D] hover:bg-[#14532D] text-white border-2 border-[#111827] px-3 py-2 min-h-[40px] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Loloskan Admin ({selectedIds.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isBatchUpdating}
                  onClick={() =>
                    onBatchUpdateStatus(
                      selectedIds,
                      'Tidak Lolos',
                      `Ubah status ${selectedIds.length} pendaftar terpilih menjadi "Tidak Lolos"?`
                    )
                  }
                  className="bg-amber-700 hover:bg-amber-800 text-white border-2 border-[#111827] px-3 py-2 min-h-[40px] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer disabled:opacity-60"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Gugurkan ({selectedIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRequestDelete(selectedIds)}
                  className="bg-red-600 text-white border-2 border-[#111827] px-3 py-2 min-h-[40px] rounded-xl text-xs font-black flex items-center gap-1.5 shadow-[2px_2px_0px_#111827] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus ({selectedIds.length})</span>
                </button>
              </>
            )}

            {selectedIds.length === 0 && pendingSaranGugurIds.length === 0 && (
              <span className="text-[11px] font-bold text-gray-600">
                Tip: Centang pendaftar yang memenuhi syarat lalu klik <strong>Loloskan Admin</strong> agar otomatis masuk ke{' '}
                <strong>Tab 2. Jadwal Wawancara</strong>.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="min-w-[40px] min-h-[40px] p-2 bg-white border-2 border-[#111827] rounded-xl hover:bg-[#EFF6FF] cursor-pointer flex items-center justify-center"
              title="Refresh Data"
              aria-label="Refresh Data Pendaftar"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onRecoverFiles}
              disabled={isRecoveringFiles}
              className="px-3 py-2 min-h-[40px] bg-white hover:bg-[#EFF6FF] border-2 border-[#111827] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              title="Pindai bucket R2 untuk menautkan kembali berkas pendaftar yang kehilangan URL"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#1D4ED8] ${isRecoveringFiles ? 'animate-spin' : ''}`} />
              <span>{isRecoveringFiles ? 'Memindai R2...' : 'Pulihkan R2'}</span>
            </button>

            {isFilterActive && pagination.total < totalPendaftar && (
              <button
                type="button"
                onClick={onExportFilteredCSV}
                className="btn-secondary py-2 px-3.5 text-xs"
                title="Ekspor hanya data yang sesuai filter saat ini"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Filter ({pagination.total})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onExportAllCSV}
              className="btn-yellow py-2 px-4 text-xs"
              title="Ekspor seluruh data pendaftar ke CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV ({totalPendaftar})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table with Server-Side Pagination */}
      <div className="bg-white border-[3px] border-[#111827] rounded-2xl overflow-hidden shadow-[6px_6px_0px_#111827]">
        <div className="bg-[#FFFDF5] px-4 py-2 border-b-2 border-[#111827]/15 text-[11px] font-bold text-gray-600 flex items-center justify-between flex-wrap gap-2">
          <span>
            Menampilkan {screenedRows.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0}–
            {(pagination.page - 1) * pagination.limit + screenedRows.length} dari {pagination.total} hasil
            {isFilterActive ? ` (Total seluruh pendaftar: ${totalPendaftar})` : ''}
          </span>
          <span>Halaman {pagination.page} / {Math.max(1, pagination.totalPages)}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EFF6FF] text-[#111827] font-black uppercase border-b-2 border-[#111827] text-[10px]">
              <tr>
                <th className="p-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua baris di halaman ini"
                    checked={screenedRows.length > 0 && screenedRows.every((r) => selectedIds.includes(r.id))}
                    onChange={() => onToggleSelectAll(screenedRows)}
                    className="form-checkbox cursor-pointer"
                  />
                </th>
                <th className="p-3.5">No. Reg / Syarat</th>
                <th className="p-3.5">Mahasiswa &amp; Status Ortu</th>
                <th className="p-3.5">Kampus &amp; Wilayah</th>
                <th className="p-3.5">IPK / UKT</th>
                <th className="p-3.5">Skor &amp; Saran Admin</th>
                <th className="p-3.5">Status Seleksi</th>
                <th className="p-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 font-semibold text-[#111827]">
              {isLoading && screenedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-600 font-bold">
                    Memuat data pendaftar BUKTY...
                  </td>
                </tr>
              ) : screenedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-gray-600 font-bold">
                    Belum ada data pendaftar yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                screenedRows.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const screening = item.adminScreening;
                  const elig = screening.eligibility;
                  const scores = screening.scores;
                  return (
                    <tr key={item.id} className={`transition-colors ${isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#FFFDF5]'}`}>
                      <td className="p-3.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.nama}`}
                          checked={isSelected}
                          onChange={() => onToggleSelectRow(item.id)}
                          className="form-checkbox cursor-pointer"
                        />
                      </td>
                      <td className="p-3.5">
                        <div className="font-mono-code font-black text-[#1D4ED8] text-xs">{item.reg_id}</div>
                        <div className="mt-1">
                          {elig.isQualified ? (
                            <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#15803D] text-[10px] font-black">
                              MS BUKTY
                            </span>
                          ) : (
                            <span
                              title={elig.flags.join(', ')}
                              className="px-2 py-0.5 rounded bg-red-100 text-red-700 border border-red-400 text-[10px] font-black cursor-help"
                            >
                              TMS ({elig.flags.length})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-black uppercase">{item.nama}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="px-1.5 py-0.5 rounded bg-[#FEF9C3] border border-[#111827] text-[10px] font-black">
                            {item.status_yatim || '-'}
                          </span>
                          <span className="text-[11px] text-gray-600 font-mono-code">{item.nik}</span>
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold">
                          {item.perguruan_tinggi}{' '}
                          <span className="text-[10px] text-[#1D4ED8] font-black">({item.jenis_pt || 'PTN'})</span>
                        </div>
                        <div className="text-[11px] text-gray-600">
                          {item.provinsi || '-'} • {item.jenjang}-Sem {item.semester}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-[#1D4ED8] bg-[#DBEAFE] px-1.5 py-0.5 rounded border border-[#1D4ED8] text-[10px]">
                            IPK {item.ipk}
                          </span>
                        </div>
                        <div className="font-black text-[#15803D] mt-1">Rp {item.nominal_ukt}</div>
                        <div className="text-[11px] text-gray-600">Ortu: Rp {item.penghasilan_ortu}/bln</div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`font-mono-code font-black text-sm ${
                              scores.score_total >= ADMIN_PASSING_SCORE ? 'text-[#15803D]' : 'text-red-600'
                            }`}
                          >
                            {scores.score_total}
                          </span>
                          <span className="text-[10px] font-bold text-gray-600">/ 100</span>
                        </div>
                        <div className="text-[10px] text-gray-600 font-mono-code">
                          Y:{scores.score_yatim} • U:{scores.score_ratio} • T:{scores.score_tanggungan}
                        </div>
                        <div className="mt-1">
                          {screening.isRecommendedPass ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#15803D] text-[10px] font-black">
                              Saran Lolos (≥ {ADMIN_PASSING_SCORE})
                            </span>
                          ) : (
                            <span
                              title={screening.reasons.join(' • ')}
                              className="inline-block px-2 py-0.5 rounded bg-red-100 text-red-700 border border-red-500 text-[10px] font-black cursor-help"
                            >
                              Saran Gugur ({screening.isBelowPassingScore ? `< ${ADMIN_PASSING_SCORE}` : 'TMS'})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <select
                          aria-label={`Status seleksi ${item.nama}`}
                          value={item.status_seleksi || 'Pending'}
                          onChange={(e) => onUpdateStatus(item.id, e.target.value)}
                          className={`px-2 py-1 rounded-lg font-extrabold text-[11px] outline-none cursor-pointer border-2 ${
                            item.status_seleksi === 'Lolos Administrasi'
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#15803D]'
                              : item.status_seleksi === 'Diterima'
                              ? 'bg-[#DBEAFE] text-[#1D4ED8] border-[#1D4ED8]'
                              : item.status_seleksi === 'Cadangan'
                              ? 'bg-[#FEF9C3] text-amber-800 border-amber-500'
                              : item.status_seleksi === 'Tidak Lolos'
                              ? 'bg-red-100 text-red-700 border-red-600'
                              : 'bg-gray-100 text-gray-700 border-gray-400'
                          }`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Lolos Administrasi">Lolos Administrasi</option>
                          <option value="Tidak Lolos">Tidak Lolos</option>
                          <option value="Cadangan">Cadangan</option>
                          <option value="Diterima">Diterima (Final)</option>
                        </select>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectCandidate(item)}
                            className="min-w-[36px] min-h-[36px] p-1.5 bg-white border-2 border-[#111827] hover:bg-[#FFD60A] rounded-lg transition-colors cursor-pointer flex items-center justify-center"
                            title="Lihat Detail & Berkas"
                            aria-label={`Lihat detail ${item.nama}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete([item.id])}
                            className="min-w-[36px] min-h-[36px] p-1.5 bg-white border-2 border-[#111827] hover:bg-red-600 hover:text-white rounded-lg transition-colors text-red-600 cursor-pointer flex items-center justify-center"
                            title="Hapus Data"
                            aria-label={`Hapus ${item.nama}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationControls
          currentPage={pagination.page}
          totalPages={pagination.totalPages}
          onPageChange={onPageChange}
        />
      </div>
    </>
  );
}
