// Cloudflare Pages Function: GET /api/files/:name (Protected & Anti-XSS R2 Streaming)
import { toWibIso } from '../../../shared/buktyScoring.js';
import { getSessionFromRequest } from '../../lib/auth.js';
import { errorResponse, jsonResponse } from '../../lib/http.js';

const SAFE_INLINE_EXT_MIME = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const SAFE_ATTACHMENT_EXT_MIME = {
  '.heic': 'image/heic',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function resolveSafeDispositionAndMime(fileName) {
  const lower = String(fileName || '').toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx !== -1 ? lower.slice(dotIdx) : '';

  if (SAFE_INLINE_EXT_MIME[ext]) {
    return {
      contentType: SAFE_INLINE_EXT_MIME[ext],
      inline: true,
    };
  }
  if (SAFE_ATTACHMENT_EXT_MIME[ext]) {
    return {
      contentType: SAFE_ATTACHMENT_EXT_MIME[ext],
      inline: false,
    };
  }
  // Block HTML, SVG, JS, XML or unknown types from ever rendering inline
  return {
    contentType: 'application/octet-stream',
    inline: false,
  };
}

function isUnsafeKey(name) {
  return !name || name.includes('..') || name.includes('/') || name.includes('\\') || name.includes('\0');
}

function isReleasedTime(timeStr) {
  if (!timeStr || !String(timeStr).trim()) return false;
  const iso = toWibIso(timeStr, '', '00');
  if (!iso) return false;
  const target = new Date(iso).getTime();
  return !Number.isNaN(target) && Date.now() >= target;
}

async function isPublicAnnouncementFile(env, namesToCheck) {
  if (!env || !env.DB) return false;
  try {
    const ann = await env.DB.prepare(`SELECT * FROM announcements WHERE id = 1`).first();
    if (!ann) return false;

    const urlSet = new Set(namesToCheck.map((n) => `/api/files/${n}`));

    if (isReleasedTime(ann.publish_time)) {
      for (const col of ['file1_url', 'file2_url', 'file3_url']) {
        if (ann[col] && urlSet.has(ann[col])) return true;
      }
    }

    if (isReleasedTime(ann.pantukhir_publish_time)) {
      if (ann.pantukhir_file_url && urlSet.has(ann.pantukhir_file_url)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

async function isFileAssignedToPanelist(env, username, namesToCheck) {
  if (!env || !env.DB || !username) return false;
  try {
    const { results } = await env.DB.prepare(
      `SELECT uploaded_files_json FROM registrations WHERE LOWER(COALESCE(panelist_1, '')) = ? OR LOWER(COALESCE(panelist_2, '')) = ?`
    )
      .bind(username.toLowerCase(), username.toLowerCase())
      .all();

    const nameSet = new Set(namesToCheck);
    const urlSet = new Set(namesToCheck.map((n) => `/api/files/${n}`));

    for (const row of results || []) {
      if (!row?.uploaded_files_json) continue;
      try {
        const files = JSON.parse(row.uploaded_files_json);
        for (const entry of Object.values(files || {})) {
          if (!entry || typeof entry !== 'object') continue;
          if (entry.fileName && nameSet.has(entry.fileName)) return true;
          if (entry.fileUrl && urlSet.has(entry.fileUrl)) return true;
        }
      } catch {
        // Ignore malformed JSON row
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function onRequestGet({ params, request, env }) {
  try {
    const rawName = String(params?.name || '');
    let decodedName = rawName;
    try {
      decodedName = decodeURIComponent(rawName);
    } catch {
      return jsonResponse({ success: false, message: 'Nama berkas tidak valid.' }, 400);
    }

    if (isUnsafeKey(rawName) || isUnsafeKey(decodedName)) {
      return jsonResponse({ success: false, message: 'Nama berkas tidak valid.' }, 400);
    }

    if (!env || !env.FILES) {
      return new Response('R2 Storage belum terhubung', { status: 503 });
    }

    const candidateNames = Array.from(new Set([rawName, decodedName]));
    const isPublicAnnouncement = await isPublicAnnouncementFile(env, candidateNames);

    if (!isPublicAnnouncement) {
      const session = await getSessionFromRequest(request, env);
      if (!session) {
        return jsonResponse(
          { success: false, message: 'Autentikasi diperlukan untuk mengakses berkas pendaftar.' },
          401,
          { 'Cache-Control': 'no-store' }
        );
      }

      if (session.role === 'panelist') {
        const assigned = await isFileAssignedToPanelist(env, session.username, candidateNames);
        if (!assigned) {
          return jsonResponse(
            { success: false, message: 'Anda tidak memiliki akses ke berkas pendaftar ini.' },
            403,
            { 'Cache-Control': 'no-store' }
          );
        }
      } else if (session.role !== 'admin') {
        return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403, {
          'Cache-Control': 'no-store',
        });
      }
    }

    let object = await env.FILES.get(rawName);
    let resolvedName = rawName;
    if (!object && decodedName !== rawName) {
      object = await env.FILES.get(decodedName);
      resolvedName = decodedName;
    }

    if (!object) {
      return new Response('File tidak ditemukan di Cloudflare R2', { status: 404 });
    }

    const { contentType, inline } = resolveSafeDispositionAndMime(resolvedName);
    const safeDownloadName = resolvedName.replace(/[^a-zA-Z0-9._-]/g, '_');

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set(
      'Content-Disposition',
      inline ? 'inline' : `attachment; filename="${safeDownloadName}"`
    );
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'self'; object-src 'self'"
    );
    if (object.httpEtag) {
      headers.set('ETag', object.httpEtag);
    }
    headers.set(
      'Cache-Control',
      isPublicAnnouncement ? 'public, max-age=3600' : 'private, no-store'
    );

    return new Response(object.body, { status: 200, headers });
  } catch (err) {
    return errorResponse(500, 'Gagal memuat berkas dari penyimpanan.', err, {
      event: 'files_get_error',
    });
  }
}
