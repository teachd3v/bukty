// Cloudflare Pages Function: GET /api/pantukhir (Server-Side Release Gating & Pagination)
import { toWibIso } from '../../shared/buktyScoring.js';
import { getSessionFromRequest } from '../lib/auth.js';
import { errorResponse, jsonResponse } from '../lib/http.js';

function isReleasedTime(timeStr) {
  if (!timeStr || !String(timeStr).trim()) return false;
  const iso = toWibIso(timeStr, '', '00');
  if (!iso) return false;
  const target = new Date(iso).getTime();
  return !Number.isNaN(target) && Date.now() >= target;
}

function buildFacetCounts(rows, field) {
  const counts = new Map();
  for (const r of rows) {
    const val = String(r[field] || '').trim();
    if (!val) continue;
    counts.set(val, (counts.get(val) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => a[0].localeCompare(b[0], 'id'))
    .map(([name, count]) => ({ name, count }));
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    const session = await getSessionFromRequest(request, env);
    const isAdmin = session?.role === 'admin';

    let ann = null;
    try {
      ann = await env.DB.prepare(`SELECT pantukhir_publish_time FROM announcements WHERE id = 1`).first();
    } catch {
      ann = null;
    }

    const released = isReleasedTime(ann?.pantukhir_publish_time);
    const url = new URL(request.url);

    if (!released && !isAdmin) {
      return jsonResponse(
        {
          success: true,
          released: false,
          previewBypass: false,
          data: [],
          pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
          filters: { provinces: [], campuses: [] },
          totalRecipients: 0,
        },
        200,
        { 'Cache-Control': 'no-store' }
      );
    }

    const { results } = await env.DB.prepare(`
      SELECT reg_id, nama, perguruan_tinggi, provinsi, status_seleksi
      FROM registrations
      WHERE status_seleksi = 'Diterima'
      ORDER BY nama COLLATE NOCASE ASC
    `).all();

    const allAccepted = results || [];
    const provinces = buildFacetCounts(allAccepted, 'provinsi');
    const campuses = buildFacetCounts(allAccepted, 'perguruan_tinggi');

    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const provinceFilter = (url.searchParams.get('province') || '').trim();
    const campusFilter = (url.searchParams.get('campus') || '').trim();
    const wantAll = url.searchParams.get('all') === '1';

    const requestedPage = parseInt(url.searchParams.get('page') || '1', 10);
    const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const requestedLimit = parseInt(url.searchParams.get('limit') || '10', 10);
    const limit = wantAll
      ? 100
      : Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 10));

    const filtered = allAccepted.filter((r) => {
      if (provinceFilter && provinceFilter !== 'ALL' && String(r.provinsi || '').trim() !== provinceFilter) {
        return false;
      }
      if (campusFilter && campusFilter !== 'ALL' && String(r.perguruan_tinggi || '').trim() !== campusFilter) {
        return false;
      }
      if (!search) return true;
      return (
        String(r.nama || '').toLowerCase().includes(search) ||
        String(r.perguruan_tinggi || '').toLowerCase().includes(search) ||
        String(r.provinsi || '').toLowerCase().includes(search) ||
        String(r.reg_id || '').toLowerCase().includes(search)
      );
    });

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
    const sliced = wantAll
      ? filtered.slice(0, 100)
      : filtered.slice((safePage - 1) * limit, safePage * limit);

    return jsonResponse(
      {
        success: true,
        released,
        previewBypass: !released && isAdmin,
        data: sliced,
        pagination: {
          page: safePage,
          limit,
          total,
          totalPages,
        },
        filters: {
          provinces,
          campuses,
        },
        totalRecipients: allAccepted.length,
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return errorResponse(500, 'Gagal memuat daftar penerima Pantukhir.', err, {
      event: 'pantukhir_get_error',
    });
  }
}
