// Cloudflare Pages Function: POST /api/admin/logout
import { buildClearSessionCookie } from '../../lib/auth.js';
import { jsonResponse } from '../../lib/http.js';

export async function onRequestPost({ request }) {
  return jsonResponse(
    { success: true, message: 'Berhasil keluar dari sesi.' },
    200,
    {
      'Set-Cookie': buildClearSessionCookie(request),
      'Cache-Control': 'no-store',
    }
  );
}
