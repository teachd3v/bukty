// Cloudflare Pages Function: POST /api/admin/login (Admin Utama + Panelis dengan Cookie HttpOnly & PBKDF2)
import {
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  getClientIp,
  hashPassword,
  recordLoginFailure,
  signSession,
  timingSafeEqual,
  verifyPassword,
} from '../../lib/auth.js';
import { errorResponse, jsonResponse, logInfo } from '../../lib/http.js';

export async function onRequestPost({ request, env }) {
  try {
    if (!env || typeof env.ADMIN_PASSWORD !== 'string' || !env.ADMIN_PASSWORD.trim()) {
      return jsonResponse(
        {
          success: false,
          message: 'Autentikasi belum dikonfigurasi pada server (ADMIN_PASSWORD belum disetel).',
        },
        503,
        { 'Cache-Control': 'no-store' }
      );
    }

    const ip = getClientIp(request);
    const rateCheck = checkLoginRateLimit(ip);
    if (!rateCheck.allowed) {
      return jsonResponse(
        {
          success: false,
          message: `Terlalu banyak percobaan login gagal. Coba kembali dalam ${Math.ceil(
            rateCheck.retryAfterSec / 60
          )} menit.`,
        },
        429,
        {
          'Cache-Control': 'no-store',
          'Retry-After': String(rateCheck.retryAfterSec),
        }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Format permintaan login tidak valid.' }, 400, {
        'Cache-Control': 'no-store',
      });
    }

    const accountType = String(body?.accountType || 'admin').trim().toLowerCase();
    const username = String(body?.username || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!password) {
      return jsonResponse({ success: false, message: 'Kata sandi wajib diisi.' }, 400, {
        'Cache-Control': 'no-store',
      });
    }

    // Mode 1: Panelist Login
    if (accountType === 'panelist' || (username && username !== 'admin')) {
      if (!username) {
        return jsonResponse({ success: false, message: 'Pilih akun panelis terlebih dahulu.' }, 400, {
          'Cache-Control': 'no-store',
        });
      }

      if (!env.DB) {
        return jsonResponse(
          { success: false, message: 'Database D1 belum terhubung pada server.' },
          503,
          { 'Cache-Control': 'no-store' }
        );
      }

      const panelist = await env.DB.prepare(
        `SELECT username, display_name, password, is_active FROM panelists WHERE username = ?`
      )
        .bind(username)
        .first();

      if (!panelist) {
        recordLoginFailure(ip);
        return jsonResponse({ success: false, message: 'Akun atau kata sandi panelis salah.' }, 401, {
          'Cache-Control': 'no-store',
        });
      }

      if (!Number(panelist.is_active)) {
        return jsonResponse(
          { success: false, message: 'Akun panelis ini sedang dinonaktifkan oleh Admin.' },
          403,
          { 'Cache-Control': 'no-store' }
        );
      }

      const { valid, needsRehash } = await verifyPassword(password, String(panelist.password || ''));
      if (!valid) {
        recordLoginFailure(ip);
        return jsonResponse({ success: false, message: 'Kata sandi panelis salah.' }, 401, {
          'Cache-Control': 'no-store',
        });
      }

      if (needsRehash) {
        const hashed = await hashPassword(password);
        await env.DB.prepare(`UPDATE panelists SET password = ?, updated_at = ? WHERE username = ?`)
          .bind(hashed, new Date().toISOString(), panelist.username)
          .run();
      }

      clearLoginFailures(ip);
      const token = await signSession(
        {
          role: 'panelist',
          username: panelist.username,
          displayName: panelist.display_name,
        },
        env
      );

      logInfo('login_success', { role: 'panelist', username: panelist.username });

      return jsonResponse(
        {
          success: true,
          role: 'panelist',
          username: panelist.username,
          displayName: panelist.display_name,
          message: `Login berhasil sebagai ${panelist.display_name}`,
        },
        200,
        {
          'Set-Cookie': buildSessionCookie(token, request),
          'Cache-Control': 'no-store',
        }
      );
    }

    // Mode 2: Admin Utama Login
    if (timingSafeEqual(password, env.ADMIN_PASSWORD)) {
      clearLoginFailures(ip);
      const token = await signSession(
        {
          role: 'admin',
          username: 'admin',
          displayName: 'Admin Utama',
        },
        env
      );

      logInfo('login_success', { role: 'admin', username: 'admin' });

      return jsonResponse(
        {
          success: true,
          role: 'admin',
          username: 'admin',
          displayName: 'Admin Utama',
          message: 'Autentikasi berhasil',
        },
        200,
        {
          'Set-Cookie': buildSessionCookie(token, request),
          'Cache-Control': 'no-store',
        }
      );
    }

    recordLoginFailure(ip);
    return jsonResponse({ success: false, message: 'Kata sandi admin salah.' }, 401, {
      'Cache-Control': 'no-store',
    });
  } catch (err) {
    return errorResponse(500, 'Terjadi kesalahan saat proses autentikasi.', err, {
      event: 'admin_login_error',
    }, { 'Cache-Control': 'no-store' });
  }
}
