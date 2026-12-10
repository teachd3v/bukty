// Cloudflare Pages Function: GET /api/panelists-public
// Returns ONLY active panelist usernames and display names for login dropdown / schedule labels (NEVER passwords).
import { errorResponse, jsonResponse } from '../lib/http.js';

export async function onRequestGet({ env }) {
  try {
    if (!env || !env.DB) {
      return jsonResponse({ success: true, data: [] }, 200, { 'Cache-Control': 'no-store' });
    }

    let results = [];
    try {
      const res = await env.DB.prepare(
        `SELECT username, display_name FROM panelists WHERE is_active = 1 ORDER BY id ASC`
      ).all();
      results = res.results || [];
    } catch {
      results = [];
    }

    return jsonResponse(
      { success: true, data: results },
      200,
      { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=120' }
    );
  } catch (err) {
    return errorResponse(500, 'Gagal memuat daftar panelis.', err, {
      event: 'panelists_public_error',
    });
  }
}
