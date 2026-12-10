// Cloudflare Pages Function: GET / POST / DELETE /api/admin/announcement (Admin Only)
import { sanitizeExternalUrl } from '../../../shared/buktyScoring.js';
import { getSessionFromRequest } from '../../lib/auth.js';
import { errorResponse, jsonResponse } from '../../lib/http.js';

export async function onRequestGet({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.' }, 401);
    }
    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403);
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    let config = await env.DB.prepare(`SELECT * FROM announcements WHERE id = 1`).first();

    if (!config) {
      config = {
        id: 1,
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
        updated_at: '',
      };
    }

    return jsonResponse({ success: true, data: config });
  } catch (err) {
    return errorResponse(500, 'Gagal memuat konfigurasi pengumuman.', err, {
      event: 'admin_announcement_get_error',
    });
  }
}

export async function onRequestPost({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.' }, 401);
    }
    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403);
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Payload JSON tidak valid.' }, 400);
    }

    const {
      publish_time,
      file1_name,
      file1_url,
      file2_name,
      file2_url,
      file3_name,
      file3_url,
      wa_group_admin_url,
      pantukhir_publish_time,
      pantukhir_file_name,
      pantukhir_file_url,
      wa_group_pantukhir_url,
      timeline_json,
      registration_deadline,
      show_announcement_menus,
    } = body || {};

    const urlChecks = [
      { label: 'Link Grup WA Konfirmasi', raw: wa_group_admin_url, allowRel: false },
      { label: 'Link Grup WA Penerima', raw: wa_group_pantukhir_url, allowRel: false },
      { label: 'URL Dokumen 01', raw: file1_url, allowRel: true },
      { label: 'URL Dokumen 02', raw: file2_url, allowRel: true },
      { label: 'URL Dokumen 03', raw: file3_url, allowRel: true },
      { label: 'URL SK Pantukhir', raw: pantukhir_file_url, allowRel: true },
    ];

    for (const check of urlChecks) {
      const trimmed = String(check.raw || '').trim();
      if (trimmed && trimmed !== '#') {
        const sanitized = sanitizeExternalUrl(trimmed, { allowRelativeFiles: check.allowRel });
        if (!sanitized) {
          return jsonResponse(
            { success: false, message: `${check.label} tidak valid (gunakan protokol https://).` },
            400
          );
        }
      }
    }

    const safeFile1Url = sanitizeExternalUrl(file1_url, { allowRelativeFiles: true });
    const safeFile2Url = sanitizeExternalUrl(file2_url, { allowRelativeFiles: true });
    const safeFile3Url = sanitizeExternalUrl(file3_url, { allowRelativeFiles: true });
    const safePantukhirUrl = sanitizeExternalUrl(pantukhir_file_url, { allowRelativeFiles: true });
    const safeWaAdminUrl = sanitizeExternalUrl(wa_group_admin_url);
    const safeWaPantukhirUrl = sanitizeExternalUrl(wa_group_pantukhir_url);

    const serializedTimeline =
      typeof timeline_json === 'string'
        ? timeline_json
        : Array.isArray(timeline_json)
        ? JSON.stringify(timeline_json)
        : '';

    await env.DB.prepare(`
      INSERT OR REPLACE INTO announcements (
        id, publish_time, file1_name, file1_url, file2_name, file2_url, file3_name, file3_url,
        wa_group_admin_url, pantukhir_publish_time, pantukhir_file_name, pantukhir_file_url,
        wa_group_pantukhir_url, timeline_json, registration_deadline, show_announcement_menus, updated_at
      )
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
      .bind(
        publish_time || '',
        file1_name || '',
        safeFile1Url,
        file2_name || '',
        safeFile2Url,
        file3_name || '',
        safeFile3Url,
        safeWaAdminUrl,
        pantukhir_publish_time || '',
        pantukhir_file_name || '',
        safePantukhirUrl,
        safeWaPantukhirUrl,
        serializedTimeline,
        registration_deadline || '',
        show_announcement_menus ? 1 : 0,
        new Date().toISOString()
      )
      .run();

    return jsonResponse({
      success: true,
      message: 'Pengaturan jadwal & pengumuman BUKTY berhasil diperbarui',
    });
  } catch (err) {
    return errorResponse(500, 'Gagal menyimpan pengaturan pengumuman.', err, {
      event: 'admin_announcement_post_error',
    });
  }
}

export async function onRequestDelete({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.' }, 401);
    }
    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403);
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Payload JSON tidak valid.' }, 400);
    }

    const { fileKey } = body || {};

    const columnMap = {
      file1: ['file1_name', 'file1_url'],
      file2: ['file2_name', 'file2_url'],
      file3: ['file3_name', 'file3_url'],
      pantukhir: ['pantukhir_file_name', 'pantukhir_file_url'],
    };

    const cols = columnMap[fileKey];
    if (!cols) {
      return jsonResponse({ success: false, message: 'Kunci dokumen tidak valid.' }, 400);
    }

    // Only delete the R2 object currently stored in the database for this slot (NEVER arbitrary client fileUrl)
    const [nameCol, urlCol] = cols;
    const existing = await env.DB.prepare(`SELECT ${urlCol} AS url FROM announcements WHERE id = 1`).first();
    const storedUrl = existing?.url;

    if (
      env.FILES &&
      typeof storedUrl === 'string' &&
      storedUrl.startsWith('/api/files/') &&
      !storedUrl.includes('..')
    ) {
      const objectKey = decodeURIComponent(storedUrl.replace('/api/files/', ''));
      if (objectKey && !objectKey.includes('/') && !objectKey.includes('\\')) {
        try {
          await env.FILES.delete(objectKey);
        } catch {
          // Non-fatal if R2 object already absent
        }
      }
    }

    await env.DB.prepare(
      `UPDATE announcements SET ${nameCol} = '', ${urlCol} = '', updated_at = ? WHERE id = 1`
    )
      .bind(new Date().toISOString())
      .run();

    return jsonResponse({
      success: true,
      message: 'Dokumen pengumuman berhasil dihapus',
    });
  } catch (err) {
    return errorResponse(500, 'Gagal menghapus dokumen pengumuman.', err, {
      event: 'admin_announcement_delete_error',
    });
  }
}
