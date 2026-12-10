// Cloudflare Pages Function: POST /api/upload (Validated & Scoped Upload to R2 Bucket)
import { toWibIso } from '../../shared/buktyScoring.js';
import { getSessionFromRequest } from '../lib/auth.js';
import { errorResponse, jsonResponse } from '../lib/http.js';
import { MAX_UPLOAD_BYTES, validateUploadFile } from '../lib/validation.js';

function randomHex(byteCount = 6) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  try {
    const url = new URL(request.url);
    const contentType = request.headers.get('content-type') || '';
    const session = await getSessionFromRequest(request, env);

    let scope = (url.searchParams.get('scope') || '').trim().toLowerCase();
    let origName = 'document.pdf';
    let fileData = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      if (!scope) {
        scope = String(formData.get('scope') || 'applicant').trim().toLowerCase();
      }
      const file = formData.get('file');
      if (!file || typeof file.arrayBuffer !== 'function') {
        return jsonResponse({ success: false, message: 'File tidak ditemukan.' }, 400);
      }
      if (typeof file.size === 'number' && file.size > MAX_UPLOAD_BYTES) {
        return jsonResponse(
          { success: false, message: 'Ukuran berkas melebihi batas maksimal 5 MB per file.' },
          413
        );
      }
      origName = file.name || 'document.pdf';
      fileData = await file.arrayBuffer();
    } else {
      let json;
      try {
        json = await request.json();
      } catch {
        return jsonResponse({ success: false, message: 'Format permintaan unggah tidak valid.' }, 400);
      }
      if (!scope) {
        scope = String(json?.scope || 'applicant').trim().toLowerCase();
      }
      origName = json?.name || 'document.pdf';
      if (json?.base64) {
        const base64Data = String(json.base64).replace(/^data:.+;base64,/, '');
        if (base64Data.length > Math.ceil(MAX_UPLOAD_BYTES * 1.4)) {
          return jsonResponse(
            { success: false, message: 'Ukuran berkas melebihi batas maksimal 5 MB per file.' },
            413
          );
        }
        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        fileData = bytes.buffer;
      }
    }

    if (scope === 'announcement') {
      if (!session || session.role !== 'admin') {
        return jsonResponse(
          { success: false, message: 'Hanya Admin yang dapat mengunggah dokumen pengumuman.' },
          403
        );
      }
    } else {
      // Applicant document upload: allowed while registration is open, or by authenticated Admin
      if (!session || session.role !== 'admin') {
        let deadlineIso = '2026-11-25T23:59:59+07:00';
        if (env && env.DB) {
          try {
            const cfg = await env.DB.prepare(
              `SELECT registration_deadline FROM announcements WHERE id = 1`
            ).first();
            if (cfg && cfg.registration_deadline) {
              deadlineIso = toWibIso(cfg.registration_deadline, deadlineIso, '59');
            }
          } catch {
            // Use default deadline
          }
        }
        const deadline = new Date(deadlineIso).getTime();
        if (!Number.isNaN(deadline) && Date.now() >= deadline) {
          return jsonResponse(
            {
              success: false,
              message: 'Batas waktu pendaftaran dan unggah berkas BUKTY telah resmi ditutup.',
            },
            403
          );
        }
      }
    }

    const validation = validateUploadFile(origName, fileData);
    if (!validation.valid) {
      return jsonResponse({ success: false, message: validation.message }, validation.status);
    }

    if (!env || !env.FILES) {
      return jsonResponse(
        { success: false, message: 'Penyimpanan R2 (FILES) belum terhubung.' },
        503
      );
    }

    const safeBase = origName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const prefix = scope === 'announcement' ? 'ann' : 'doc';
    const fileName = `${prefix}_${Date.now()}_${randomHex(6)}_${safeBase}`;

    await env.FILES.put(fileName, fileData, {
      httpMetadata: { contentType: validation.mimeType },
    });

    const fileUrl = `/api/files/${fileName}`;
    return jsonResponse({
      success: true,
      fileName,
      fileUrl,
      message: 'File berhasil diunggah ke Cloudflare R2',
    });
  } catch (err) {
    return errorResponse(500, 'Gagal mengunggah berkas ke penyimpanan server.', err, {
      event: 'upload_post_error',
    });
  }
}
