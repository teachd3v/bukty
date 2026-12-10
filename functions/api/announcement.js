// Cloudflare Pages Function: GET /api/announcement (Server-Side Release Gating)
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

export async function onRequestGet({ request, env }) {
  try {
    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    const session = await getSessionFromRequest(request, env);
    const isAdmin = session?.role === 'admin';

    let config = null;
    try {
      config = await env.DB.prepare(`SELECT * FROM announcements WHERE id = 1`).first();
    } catch {
      config = null;
    }

    if (!config) {
      config = {
        publish_time: '',
        file1_name: '',
        file1_url: '',
        file2_name: '',
        file2_url: '',
        file3_name: '',
        file3_url: '',
        wa_group_admin_url: '',
        pantukhir_publish_time: '',
        pantukhir_file_name: '',
        pantukhir_file_url: '',
        wa_group_pantukhir_url: '',
        timeline_json: '',
        registration_deadline: '',
        show_announcement_menus: 0,
      };
    }

    const adminReleased = isReleasedTime(config.publish_time);
    const pantukhirReleased = isReleasedTime(config.pantukhir_publish_time);

    const safeData = {
      ...config,
      admin_released: adminReleased,
      pantukhir_released: pantukhirReleased,
      is_admin_preview: isAdmin,
    };

    if (!isAdmin && !adminReleased) {
      safeData.file1_name = '';
      safeData.file1_url = '';
      safeData.file2_name = '';
      safeData.file2_url = '';
      safeData.file3_name = '';
      safeData.file3_url = '';
      safeData.wa_group_admin_url = '';
    }

    if (!isAdmin && !pantukhirReleased) {
      safeData.pantukhir_file_name = '';
      safeData.pantukhir_file_url = '';
      safeData.wa_group_pantukhir_url = '';
    }

    const headers = isAdmin
      ? { 'Cache-Control': 'private, no-store' }
      : { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=60', Vary: 'Cookie' };

    return jsonResponse({ success: true, data: safeData }, 200, headers);
  } catch (err) {
    return errorResponse(500, 'Gagal memuat informasi pengumuman.', err, {
      event: 'announcement_get_error',
    });
  }
}
