// Cloudflare Pages Function: GET / PATCH / POST /api/admin/panelists (Admin Only, No Plaintext Password Exposure)
import { matchCandidateByNameAndCampus } from '../../../shared/buktyScoring.js';
import {
  generateRandomPassword,
  getSessionFromRequest,
  hashPassword,
} from '../../lib/auth.js';
import { errorResponse, jsonResponse } from '../../lib/http.js';
import { INTERVIEW_SCHEDULE_PRESET } from '../../lib/presets/interviewSchedule.js';
import { INTERVIEW_DATES } from '../../../src/utils/interviewSchedulePreset.js';

const ALLOWED_INTERVIEW_DATES = new Set(INTERVIEW_DATES.map((d) => d.value));

export async function onRequestGet({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.', data: [] }, 401);
    }
    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.', data: [] }, 403);
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.', data: [] }, 503);
    }

    // NEVER select or return the password column
    const { results } = await env.DB.prepare(
      `SELECT id, username, display_name, is_active, updated_at FROM panelists ORDER BY id ASC`
    ).all();

    return jsonResponse({ success: true, data: results || [] });
  } catch (err) {
    return errorResponse(500, 'Gagal memuat daftar panelis.', err, {
      event: 'admin_panelists_get_error',
    });
  }
}

export async function onRequestPatch({ request, env, data }) {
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

    const { username, display_name, password, is_active, reset_password } = body || {};
    const cleanUsername = String(username || '').trim().toLowerCase();

    if (!cleanUsername) {
      return jsonResponse({ success: false, message: 'Username panelis wajib diisi.' }, 400);
    }

    const existing = await env.DB.prepare(
      `SELECT id, username, display_name, is_active FROM panelists WHERE username = ?`
    )
      .bind(cleanUsername)
      .first();

    if (!existing) {
      return jsonResponse({ success: false, message: 'Akun panelis tidak ditemukan.' }, 404);
    }

    const nextDisplay = String(display_name || '').trim() || existing.display_name;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;
    const nowIso = new Date().toISOString();

    let generatedPassword = null;
    let hashedPassword = null;

    if (reset_password === true) {
      generatedPassword = generateRandomPassword(12);
      hashedPassword = await hashPassword(generatedPassword);
    } else if (typeof password === 'string' && password.trim() !== '') {
      const rawPwd = password.trim();
      if (rawPwd.length < 8) {
        return jsonResponse(
          { success: false, message: 'Kata sandi baru panelis minimal 8 karakter.' },
          400
        );
      }
      hashedPassword = await hashPassword(rawPwd);
    }

    if (hashedPassword) {
      await env.DB.prepare(
        `UPDATE panelists SET display_name = ?, password = ?, is_active = ?, updated_at = ? WHERE username = ?`
      )
        .bind(nextDisplay, hashedPassword, nextActive, nowIso, cleanUsername)
        .run();
    } else {
      await env.DB.prepare(
        `UPDATE panelists SET display_name = ?, is_active = ?, updated_at = ? WHERE username = ?`
      )
        .bind(nextDisplay, nextActive, nowIso, cleanUsername)
        .run();
    }

    const responsePayload = {
      success: true,
      message: generatedPassword
        ? `Kata sandi ${nextDisplay} berhasil direset.`
        : `Akun ${nextDisplay} berhasil diperbarui`,
    };
    if (generatedPassword) {
      responsePayload.generatedPassword = generatedPassword;
    }

    return jsonResponse(responsePayload);
  } catch (err) {
    return errorResponse(500, 'Gagal memperbarui akun panelis.', err, {
      event: 'admin_panelists_patch_error',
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

    const action = body?.action || '';

    // Action 0: Create a new Panelist account dynamically
    if (action === 'create_panelist') {
      const rawUsername = String(body.username || '')
        .trim()
        .toLowerCase();
      const displayName = String(body.display_name || '').trim();
      let plainPassword = String(body.password || '').trim();
      let generatedPassword = null;

      if (!/^[a-z0-9_]{3,32}$/.test(rawUsername)) {
        return jsonResponse(
          {
            success: false,
            message: 'Username hanya boleh huruf kecil, angka, atau garis bawah (3–32 karakter).',
          },
          400
        );
      }

      if (!displayName) {
        return jsonResponse(
          { success: false, message: 'Nama tampilan panelis wajib diisi.' },
          400
        );
      }

      if (!plainPassword) {
        plainPassword = generateRandomPassword(12);
        generatedPassword = plainPassword;
      } else if (plainPassword.length < 8) {
        return jsonResponse(
          { success: false, message: 'Kata sandi panelis minimal 8 karakter.' },
          400
        );
      }

      const duplicate = await env.DB.prepare(`SELECT id FROM panelists WHERE username = ?`)
        .bind(rawUsername)
        .first();
      if (duplicate) {
        return jsonResponse(
          { success: false, message: `Username "${rawUsername}" sudah digunakan.` },
          409
        );
      }

      const now = new Date().toISOString();
      const hashed = await hashPassword(plainPassword);
      await env.DB.prepare(
        `INSERT INTO panelists (username, display_name, password, is_active, updated_at) VALUES (?, ?, ?, 1, ?)`
      )
        .bind(rawUsername, displayName, hashed, now)
        .run();

      const created = await env.DB.prepare(
        `SELECT id, username, display_name, is_active, updated_at FROM panelists WHERE username = ?`
      )
        .bind(rawUsername)
        .first();

      const resBody = {
        success: true,
        data: created,
        message: `Akun ${displayName} (${rawUsername}) berhasil ditambahkan`,
      };
      if (generatedPassword) {
        resBody.generatedPassword = generatedPassword;
      }

      return jsonResponse(resBody, 201);
    }

    // Action 1: Bulk apply 100-candidate schedule preset
    if (action === 'assign_schedule') {
      const entries =
        Array.isArray(body.entries) && body.entries.length > 0
          ? body.entries
          : INTERVIEW_SCHEDULE_PRESET;

      const { results: allRegs } = await env.DB.prepare(
        `SELECT id, reg_id, nama, perguruan_tinggi, status_seleksi, interview_batch FROM registrations`
      ).all();

      const regs = allRegs || [];
      const usedRegIds = new Set();
      const statements = [];
      const matched = [];
      const unmatched = [];

      for (const entry of entries) {
        const found = matchCandidateByNameAndCampus(entry, regs, usedRegIds);
        if (found) {
          usedRegIds.add(found.id);
          const shouldPromote = !found.status_seleksi || found.status_seleksi === 'Pending';
          if (shouldPromote) {
            statements.push(
              env.DB.prepare(
                `UPDATE registrations SET interview_date = ?, interview_batch = ?, panelist_1 = ?, panelist_2 = ?, status_seleksi = 'Lolos Administrasi' WHERE id = ?`
              ).bind(
                entry.interview_date || '',
                entry.interview_batch || '',
                entry.panelist_1 || '',
                entry.panelist_2 || '',
                found.id
              )
            );
          } else {
            statements.push(
              env.DB.prepare(
                `UPDATE registrations SET interview_date = ?, interview_batch = ?, panelist_1 = ?, panelist_2 = ? WHERE id = ?`
              ).bind(
                entry.interview_date || '',
                entry.interview_batch || '',
                entry.panelist_1 || '',
                entry.panelist_2 || '',
                found.id
              )
            );
          }
          matched.push({
            no: entry.no,
            nama: entry.nama,
            reg_id: found.reg_id,
            batch: entry.interview_batch,
          });
        } else {
          unmatched.push({
            no: entry.no,
            nama: entry.nama,
            perguruan_tinggi: entry.perguruan_tinggi,
            batch: entry.interview_batch,
          });
        }
      }

      for (let i = 0; i < statements.length; i += 40) {
        await env.DB.batch(statements.slice(i, i + 40));
      }

      return jsonResponse({
        success: true,
        matchedCount: matched.length,
        unmatchedCount: unmatched.length,
        unmatched,
        message: `Jadwal wawancara berhasil diterapkan ke ${matched.length} dari ${entries.length} pendaftar.`,
      });
    }

    // Action 2: Update panelist assignment for an entire block
    if (action === 'update_block_panelists') {
      const { interview_batch, panelist_1 = '', panelist_2 = '' } = body;
      if (!interview_batch) {
        return jsonResponse({ success: false, message: 'Blok wajib diisi.' }, 400);
      }

      await env.DB.prepare(
        `UPDATE registrations SET panelist_1 = ?, panelist_2 = ? WHERE interview_batch = ?`
      )
        .bind(panelist_1 || '', panelist_2 || '', interview_batch)
        .run();

      const msg =
        panelist_1 && panelist_2
          ? `Panelis untuk ${interview_batch} diperbarui (${panelist_1} & ${panelist_2})`
          : panelist_1
          ? `Panelis untuk ${interview_batch} diperbarui (${panelist_1})`
          : `Panelis untuk ${interview_batch} dikosongkan (menunggu konfirmasi)`;

      return jsonResponse({ success: true, message: msg });
    }

    // Action 3: Update schedule/panelists for a single candidate
    if (action === 'update_candidate_schedule') {
      const { id, interview_date, interview_batch, panelist_1, panelist_2 } = body;
      if (!id) {
        return jsonResponse({ success: false, message: 'ID pendaftar wajib diisi.' }, 400);
      }
      if (interview_date && !ALLOWED_INTERVIEW_DATES.has(interview_date)) {
        return jsonResponse({ success: false, message: 'Tanggal wawancara tidak valid.' }, 400);
      }

      await env.DB.prepare(
        `UPDATE registrations SET interview_date = ?, interview_batch = ?, panelist_1 = ?, panelist_2 = ? WHERE id = ?`
      )
        .bind(interview_date || '', interview_batch || '', panelist_1 || '', panelist_2 || '', id)
        .run();

      return jsonResponse({
        success: true,
        message: 'Jadwal & panelis pendaftar berhasil diperbarui',
      });
    }

    return jsonResponse({ success: false, message: 'Aksi tidak dikenal.' }, 400);
  } catch (err) {
    return errorResponse(500, 'Gagal memproses permintaan panelis.', err, {
      event: 'admin_panelists_post_error',
    });
  }
}
