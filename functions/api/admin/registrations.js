// Cloudflare Pages Function: GET / PATCH / DELETE / POST /api/admin/registrations (BUKTY 2026)
import {
  ADMIN_PASSING_SCORE,
  calculateBuktyScores,
  checkBuktyEligibility,
  evaluateAdminScreening,
  matchCandidateByNameAndCampus,
} from '../../../shared/buktyScoring.js';
import { getSessionFromRequest } from '../../lib/auth.js';
import { errorResponse, jsonResponse, logError } from '../../lib/http.js';
import { PANTUKHIR_RECIPIENTS_PRESET } from '../../lib/presets/pantukhirRecipients.js';
import {
  ALLOWED_REGISTRATION_STATUSES,
  isValidUploadedFilesMap,
} from '../../lib/validation.js';

function isInPipelineRow(r) {
  if (!r) return false;
  if (['Lolos Administrasi', 'Diterima', 'Cadangan'].includes(r.status_seleksi)) return true;
  if (!r.interview_json) return false;
  try {
    const parsed = typeof r.interview_json === 'string' ? JSON.parse(r.interview_json) : r.interview_json;
    if (!parsed || typeof parsed !== 'object') return false;
    if (parsed.panelistEvaluations && typeof parsed.panelistEvaluations === 'object') {
      for (const ev of Object.values(parsed.panelistEvaluations)) {
        if (!ev || typeof ev !== 'object') continue;
        const vCount = Object.values(ev.verifications || {}).filter((v) => v === 'pass' || v === 'fail').length;
        const sCount = Object.values(ev.scores || {}).filter((v) => Number(v) >= 1 && Number(v) <= 4).length;
        if (vCount > 0 || sCount > 0) return true;
      }
    }
    const vCount = Object.values(parsed.verifications || {}).filter((v) => v === 'pass' || v === 'fail').length;
    const sCount = Object.values(parsed.scores || {}).filter((v) => Number(v) >= 1 && Number(v) <= 4).length;
    return vCount > 0 || sCount > 0;
  } catch {
    return false;
  }
}

function buildSummary(rows) {
  let pending = 0;
  let lolos = 0;
  let diterima = 0;
  let cadangan = 0;
  let tidakLolos = 0;
  let pipeline = 0;
  let totalNominal = 0;
  let saranLolos = 0;
  let saranGugur = 0;
  const pendingSaranGugurIds = [];
  const campusSet = new Set();

  for (const r of rows) {
    const st = r.status_seleksi || 'Pending';
    if (st === 'Pending' || !r.status_seleksi) pending += 1;
    else if (st === 'Lolos Administrasi') lolos += 1;
    else if (st === 'Diterima') diterima += 1;
    else if (st === 'Cadangan') cadangan += 1;
    else if (st === 'Tidak Lolos') tidakLolos += 1;

    if (isInPipelineRow(r)) pipeline += 1;

    const campus = String(r.perguruan_tinggi || '').trim().toLowerCase();
    if (campus) campusSet.add(campus);

    const uktVal = parseInt(String(r.nominal_ukt || '0').replace(/\D/g, ''), 10) || 0;
    totalNominal += uktVal;

    const scr = evaluateAdminScreening(r, ADMIN_PASSING_SCORE);
    if (scr.isRecommendedPass) {
      saranLolos += 1;
    } else {
      saranGugur += 1;
      if (!r.status_seleksi || r.status_seleksi === 'Pending') {
        pendingSaranGugurIds.push(r.id);
      }
    }
  }

  return {
    total: rows.length,
    pending,
    lolos,
    diterima,
    cadangan,
    tidakLolos,
    pipeline,
    uniqueCampuses: campusSet.size,
    totalNominal,
    saranLolos,
    saranGugur,
    pendingSaranGugurIds,
  };
}

export async function onRequestGet({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.', data: [] }, 401, {
        'Cache-Control': 'no-store',
      });
    }

    const url = new URL(request.url);
    const search = (url.searchParams.get('search') || '').trim();
    const status = (url.searchParams.get('status') || '').trim();
    const provinsi = (url.searchParams.get('provinsi') || '').trim();
    const statusYatim = (url.searchParams.get('status_yatim') || '').trim();
    const adminRec = (url.searchParams.get('admin_rec') || '').trim();
    const sortOrder = (url.searchParams.get('sort') || 'newest').trim();
    const pipelineOnly = url.searchParams.get('pipeline') === '1';
    const wantAll = url.searchParams.get('all') === '1';

    const requestedPage = parseInt(url.searchParams.get('page') || '1', 10);
    const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const requestedLimit = parseInt(url.searchParams.get('limit') || '25', 10);
    const limit = wantAll
      ? 2000
      : Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 25));

    // RBAC: Panelists are strictly forced to their own assigned username
    const enforcedPanelist =
      session.role === 'panelist'
        ? session.username.toLowerCase()
        : (url.searchParams.get('panelist') || '').trim().toLowerCase();

    if (!env || !env.DB) {
      return jsonResponse(
        {
          success: true,
          data: [],
          pagination: { page: 1, limit, total: 0, totalPages: 0 },
          summary: buildSummary([]),
        },
        200,
        { 'Cache-Control': 'no-store' }
      );
    }

    // Fetch summary rows scoped to role (global for admin, assigned-only for panelist)
    let scopeSql = `SELECT * FROM registrations WHERE 1=1`;
    const scopeParams = [];
    if (enforcedPanelist) {
      scopeSql += ` AND (LOWER(COALESCE(panelist_1, '')) = ? OR LOWER(COALESCE(panelist_2, '')) = ?)`;
      scopeParams.push(enforcedPanelist, enforcedPanelist);
    }
    scopeSql += ` ORDER BY id DESC`;

    const scopeStmt = env.DB.prepare(scopeSql);
    const scopeRes = scopeParams.length > 0 ? await scopeStmt.bind(...scopeParams).all() : await scopeStmt.all();
    const allScopedRows = scopeRes.results || [];
    const summary = buildSummary(allScopedRows);

    // Apply requested filters
    let filtered = allScopedRows;

    if (pipelineOnly) {
      filtered = filtered.filter((r) => isInPipelineRow(r));
    }

    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          String(r.nama || '').toLowerCase().includes(q) ||
          String(r.nim || '').toLowerCase().includes(q) ||
          String(r.perguruan_tinggi || '').toLowerCase().includes(q) ||
          String(r.reg_id || '').toLowerCase().includes(q) ||
          String(r.provinsi || '').toLowerCase().includes(q)
      );
    }

    if (status && status !== 'Semua') {
      filtered = filtered.filter((r) => (r.status_seleksi || 'Pending') === status);
    }

    if (provinsi && provinsi !== 'Semua') {
      filtered = filtered.filter((r) => r.provinsi === provinsi);
    }

    if (statusYatim && statusYatim !== 'Semua') {
      filtered = filtered.filter((r) => r.status_yatim === statusYatim);
    }

    if (adminRec === 'SARAN_LOLOS' || adminRec === 'SARAN_GUGUR') {
      filtered = filtered.filter((r) => evaluateAdminScreening(r, ADMIN_PASSING_SCORE).recommendation === adminRec);
    }

    if (sortOrder === 'score_desc' || sortOrder === 'score_asc') {
      filtered = [...filtered].sort((a, b) => {
        const sA = calculateBuktyScores(a).score_total;
        const sB = calculateBuktyScores(b).score_total;
        return sortOrder === 'score_asc' ? sA - sB : sB - sA;
      });
    }

    const total = filtered.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const safePage = totalPages === 0 ? 1 : Math.min(page, totalPages);
    const sliced = wantAll ? filtered.slice(0, 2000) : filtered.slice((safePage - 1) * limit, safePage * limit);

    return jsonResponse(
      {
        success: true,
        data: sliced,
        pagination: {
          page: safePage,
          limit,
          total,
          totalPages,
        },
        summary,
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return errorResponse(500, 'Gagal memuat data pendaftar.', err, {
      event: 'admin_registrations_get_error',
    });
  }
}

export async function onRequestPatch({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.' }, 401, {
        'Cache-Control': 'no-store',
      });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Payload JSON tidak valid.' }, 400);
    }

    // RBAC: Panelists may ONLY submit Mode A0 independent evaluation for candidates assigned to them
    if (session.role === 'panelist') {
      if (!body || !body.panelist_evaluation || !body.id) {
        return jsonResponse(
          { success: false, message: 'Akses ditolak. Panelis hanya dapat menyimpan penilaian wawancara.' },
          403,
          { 'Cache-Control': 'no-store' }
        );
      }

      if (!env || !env.DB) {
        return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
      }

      const panelistUsername = session.username.toLowerCase();
      const existing = await env.DB.prepare(
        `SELECT id, interview_json, panelist_1, panelist_2 FROM registrations WHERE id = ?`
      )
        .bind(body.id)
        .first();

      if (!existing) {
        return jsonResponse({ success: false, message: 'Data pendaftar tidak ditemukan.' }, 404);
      }

      const p1 = String(existing.panelist_1 || '').trim().toLowerCase();
      const p2 = String(existing.panelist_2 || '').trim().toLowerCase();
      if (p1 !== panelistUsername && p2 !== panelistUsername) {
        return jsonResponse(
          { success: false, message: 'Anda tidak memiliki akses untuk menilai pendaftar ini.' },
          403
        );
      }

      let currentObj = {};
      try {
        currentObj = existing.interview_json ? JSON.parse(existing.interview_json) : {};
        if (!currentObj || typeof currentObj !== 'object') currentObj = {};
      } catch {
        currentObj = {};
      }

      const evalPayload =
        body.panelist_evaluation && typeof body.panelist_evaluation === 'object'
          ? body.panelist_evaluation
          : {};

      const nextPanelistEvals = {
        ...(currentObj.panelistEvaluations && typeof currentObj.panelistEvaluations === 'object'
          ? currentObj.panelistEvaluations
          : {}),
        [panelistUsername]: {
          ...evalPayload,
          interviewerName: session.displayName || panelistUsername,
          updatedAt: new Date().toISOString(),
        },
      };

      const mergedJson = JSON.stringify({
        ...currentObj,
        panelistEvaluations: nextPanelistEvals,
        updatedAt: new Date().toISOString(),
      });

      await env.DB.prepare(`UPDATE registrations SET interview_json = ? WHERE id = ?`)
        .bind(mergedJson, body.id)
        .run();

      return jsonResponse(
        {
          success: true,
          interview_json: mergedJson,
          message: 'Penilaian panelis berhasil disimpan',
        },
        200,
        { 'Cache-Control': 'no-store' }
      );
    }

    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403);
    }

    // Admin Mode A0: optional direct panelist_evaluation test/override if admin calls it
    if (body.panelist_evaluation && body.id && body.panelist_username) {
      if (!env || !env.DB) {
        return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
      }
      const panelistUsername = String(body.panelist_username).trim().toLowerCase();
      const existing = await env.DB.prepare(
        `SELECT id, interview_json FROM registrations WHERE id = ?`
      )
        .bind(body.id)
        .first();
      if (!existing) {
        return jsonResponse({ success: false, message: 'Data pendaftar tidak ditemukan.' }, 404);
      }
      let currentObj = {};
      try {
        currentObj = existing.interview_json ? JSON.parse(existing.interview_json) : {};
        if (!currentObj || typeof currentObj !== 'object') currentObj = {};
      } catch {
        currentObj = {};
      }
      const nextPanelistEvals = {
        ...(currentObj.panelistEvaluations || {}),
        [panelistUsername]: {
          ...body.panelist_evaluation,
          interviewerName: body.panelist_display_name || panelistUsername,
          updatedAt: new Date().toISOString(),
        },
      };
      const mergedJson = JSON.stringify({
        ...currentObj,
        panelistEvaluations: nextPanelistEvals,
        updatedAt: new Date().toISOString(),
      });
      await env.DB.prepare(`UPDATE registrations SET interview_json = ? WHERE id = ?`)
        .bind(mergedJson, body.id)
        .run();
      return jsonResponse({ success: true, interview_json: mergedJson, message: 'Penilaian panelis berhasil disimpan' });
    }

    // Admin Mode A1: Bulk Apply Official Pantukhir Recipients Preset
    if (body.action === 'apply_pantukhir_preset') {
      const entries =
        Array.isArray(body.entries) && body.entries.length > 0
          ? body.entries
          : PANTUKHIR_RECIPIENTS_PRESET;

      const resetNonListed = body.resetNonListed !== false;
      const allowedResetStatuses = ['Cadangan', 'Lolos Administrasi', 'Tidak Lolos'];
      const safeResetStatus = allowedResetStatuses.includes(body.resetStatus)
        ? body.resetStatus
        : 'Cadangan';

      if (!env || !env.DB) {
        return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
      }

      const { results: allRegs } = await env.DB.prepare(
        `SELECT id, reg_id, nama, perguruan_tinggi, provinsi, status_seleksi, interview_batch FROM registrations`
      ).all();

      const regs = allRegs || [];
      const usedIds = new Set();
      const statements = [];
      const matched = [];
      const unmatched = [];
      const resetList = [];
      let updatedCount = 0;
      let alreadyAcceptedCount = 0;

      for (const entry of entries) {
        const found = matchCandidateByNameAndCampus(entry, regs, usedIds);
        if (found) {
          usedIds.add(found.id);
          if (found.status_seleksi !== 'Diterima') {
            statements.push(
              env.DB.prepare(`UPDATE registrations SET status_seleksi = 'Diterima' WHERE id = ?`).bind(
                found.id
              )
            );
            updatedCount += 1;
          } else {
            alreadyAcceptedCount += 1;
          }
          matched.push({
            no: entry.no,
            id: found.id,
            reg_id: found.reg_id,
            nama: found.nama,
            perguruan_tinggi: found.perguruan_tinggi,
            previous_status: found.status_seleksi,
          });
        } else {
          unmatched.push({
            no: entry.no,
            nama: entry.nama,
            perguruan_tinggi: entry.perguruan_tinggi,
          });
        }
      }

      if (resetNonListed) {
        for (const r of regs) {
          if (r.status_seleksi === 'Diterima' && !usedIds.has(r.id)) {
            statements.push(
              env.DB.prepare(`UPDATE registrations SET status_seleksi = ? WHERE id = ?`).bind(
                safeResetStatus,
                r.id
              )
            );
            resetList.push({
              id: r.id,
              reg_id: r.reg_id,
              nama: r.nama,
              perguruan_tinggi: r.perguruan_tinggi,
            });
          }
        }
      }

      for (let i = 0; i < statements.length; i += 40) {
        await env.DB.batch(statements.slice(i, i + 40));
      }

      const countRow = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt FROM registrations WHERE status_seleksi = 'Diterima'`
      ).first();
      const totalDiterimaNow = Number(countRow?.cnt || 0);

      return jsonResponse({
        success: true,
        matchedCount: matched.length,
        updatedCount,
        alreadyAcceptedCount,
        unmatchedCount: unmatched.length,
        resetCount: resetList.length,
        totalDiterimaNow,
        matched,
        unmatched,
        resetList,
        message: `Penetapan Pantukhir selesai: ${matched.length}/${entries.length} penerima cocok dan berstatus Diterima.`,
      });
    }

    // Admin Mode A: Batch Status Updates
    if (Array.isArray(body.updates) && body.updates.length > 0) {
      for (const u of body.updates) {
        if (!u || !u.id || !ALLOWED_REGISTRATION_STATUSES.includes(u.status_seleksi)) {
          return jsonResponse(
            { success: false, message: 'Data status batch mengandung nilai tidak valid.' },
            400
          );
        }
      }

      if (!env || !env.DB) {
        return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
      }

      const statements = body.updates.map((u) =>
        env.DB.prepare(`UPDATE registrations SET status_seleksi = ? WHERE id = ?`).bind(
          u.status_seleksi,
          u.id
        )
      );
      for (let i = 0; i < statements.length; i += 40) {
        await env.DB.batch(statements.slice(i, i + 40));
      }

      return jsonResponse({
        success: true,
        message: `${body.updates.length} status penerima BUKTY berhasil diperbarui secara otomatis`,
      });
    }

    // Admin Mode B: Single Candidate Update
    const { id, status_seleksi, catatan_admin, interview_json, uploaded_files_json } = body;

    if (!id || (!status_seleksi && typeof uploaded_files_json !== 'string')) {
      return jsonResponse({ success: false, message: 'ID dan data pembaruan wajib diisi.' }, 400);
    }

    if (status_seleksi && !ALLOWED_REGISTRATION_STATUSES.includes(status_seleksi)) {
      return jsonResponse({ success: false, message: 'Nilai status_seleksi tidak valid.' }, 400);
    }

    if (typeof uploaded_files_json === 'string') {
      try {
        const parsedFiles = JSON.parse(uploaded_files_json);
        if (!isValidUploadedFilesMap(parsedFiles)) {
          return jsonResponse({ success: false, message: 'Format tautan berkas tidak valid.' }, 400);
        }
      } catch {
        return jsonResponse({ success: false, message: 'Format uploaded_files_json tidak valid.' }, 400);
      }
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    if (typeof uploaded_files_json === 'string' && !status_seleksi) {
      await env.DB.prepare(`UPDATE registrations SET uploaded_files_json = ? WHERE id = ?`)
        .bind(uploaded_files_json, id)
        .run();
    } else {
      if (interview_json !== undefined && catatan_admin !== undefined) {
        await env.DB.prepare(
          `UPDATE registrations SET status_seleksi = ?, catatan_admin = ?, interview_json = ? WHERE id = ?`
        )
          .bind(
            status_seleksi,
            catatan_admin || '',
            typeof interview_json === 'string' ? interview_json : JSON.stringify(interview_json),
            id
          )
          .run();
      } else if (catatan_admin !== undefined) {
        await env.DB.prepare(`UPDATE registrations SET status_seleksi = ?, catatan_admin = ? WHERE id = ?`)
          .bind(status_seleksi, catatan_admin || '', id)
          .run();
      } else {
        await env.DB.prepare(`UPDATE registrations SET status_seleksi = ? WHERE id = ?`)
          .bind(status_seleksi, id)
          .run();
      }

      if (typeof uploaded_files_json === 'string') {
        await env.DB.prepare(`UPDATE registrations SET uploaded_files_json = ? WHERE id = ?`)
          .bind(uploaded_files_json, id)
          .run();
      }
    }

    const candidate = await env.DB.prepare(`SELECT * FROM registrations WHERE id = ?`).bind(id).first();

    // Google Sheets Realtime Webhook Sync
    if (candidate && env && env.GOOGLE_SHEET_WEBHOOK) {
      try {
        const scores = calculateBuktyScores(candidate);
        const payload = { ...candidate, ...scores };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        try {
          const webhookRes = await fetch(env.GOOGLE_SHEET_WEBHOOK, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });
          if (!webhookRes.ok) {
            logError('google_sheets_webhook_http_error', new Error(`HTTP ${webhookRes.status}`), {
              candidateId: id,
            });
          }
        } finally {
          clearTimeout(timeoutId);
        }
      } catch (webhookErr) {
        logError('google_sheets_webhook_failed', webhookErr, { candidateId: id });
      }
    }

    return jsonResponse({ success: true, message: 'Status seleksi & wawancara berhasil diperbarui' });
  } catch (err) {
    return errorResponse(500, 'Gagal memperbarui data pendaftar.', err, {
      event: 'admin_registrations_patch_error',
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

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ success: false, message: 'Payload JSON tidak valid.' }, 400);
    }

    const rawIds = body?.ids;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      return jsonResponse({ success: false, message: 'Daftar ID wajib diisi.' }, 400);
    }

    const cleanIds = rawIds.map((val) => Number(val));
    if (cleanIds.some((n) => !Number.isInteger(n) || n <= 0)) {
      return jsonResponse({ success: false, message: 'Daftar ID mengandung nilai tidak valid.' }, 400);
    }

    if (!env || !env.DB) {
      return jsonResponse({ success: false, message: 'Database D1 tidak ditemukan.' }, 503);
    }

    const placeholders = cleanIds.map(() => '?').join(',');
    await env.DB.prepare(`DELETE FROM registrations WHERE id IN (${placeholders})`)
      .bind(...cleanIds)
      .run();

    return jsonResponse({
      success: true,
      message: `${cleanIds.length} data pendaftar berhasil dihapus`,
    });
  } catch (err) {
    return errorResponse(500, 'Gagal menghapus data pendaftar.', err, {
      event: 'admin_registrations_delete_error',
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

    if (!env.GOOGLE_SHEET_WEBHOOK) {
      return jsonResponse(
        { success: false, message: 'Environment variable GOOGLE_SHEET_WEBHOOK belum dipasang.' },
        400
      );
    }

    const res = await env.DB.prepare(`SELECT * FROM registrations`).all();
    const registrations = res.results || [];

    const qualified = registrations.filter((r) => checkBuktyEligibility(r).isQualified);
    const scored = qualified.map((r) => ({ ...r, ...calculateBuktyScores(r) }));
    const sorted = scored.sort((a, b) => {
      if (b.score_total !== a.score_total) return b.score_total - a.score_total;
      if (b.score_yatim !== a.score_yatim) return b.score_yatim - a.score_yatim;
      if (b.raw_ratio !== a.raw_ratio) return b.raw_ratio - a.raw_ratio;
      if (b.raw_ukt !== a.raw_ukt) return b.raw_ukt - a.raw_ukt;
      if (b.raw_tanggungan !== a.raw_tanggungan) return b.raw_tanggungan - a.raw_tanggungan;
      return a.id - b.id;
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    let webhookRes;
    try {
      webhookRes = await fetch(env.GOOGLE_SHEET_WEBHOOK, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sorted),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!webhookRes.ok) {
      throw new Error(`Webhook HTTP ${webhookRes.status}`);
    }

    const text = await webhookRes.text();
    if (text.startsWith('Error')) {
      throw new Error(text);
    }

    return jsonResponse({
      success: true,
      message: `Sync berhasil: ${scored.length} data pendaftar BUKTY terkirim ke Google Sheets`,
    });
  } catch (err) {
    return errorResponse(500, 'Gagal melakukan sinkronisasi ke Google Sheets.', err, {
      event: 'admin_registrations_sync_error',
    });
  }
}
