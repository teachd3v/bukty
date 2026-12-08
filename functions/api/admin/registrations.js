// Cloudflare Pages Function: GET / PATCH / DELETE / POST /api/admin/registrations (BUKTY 2026)

const TARGET_PROVINCES = [
  'jawa timur',
  'jawa barat',
  'di yogyakarta',
  'yogyakarta',
  'sumatera barat',
  'sumatera utara',
  'dki jakarta',
  'banten',
  'sumatera selatan',
  'sulawesi selatan',
  'riau',
  'lampung',
  'jawa tengah',
  'aceh',
  'nanggroe aceh darussalam',
];

function parseRp(val) {
  if (!val) return 0;
  return parseFloat(val.toString().replace(/[^0-9]/g, '')) || 0;
}

function isQualifiedBukty(r) {
  const religion = (r.agama || '').trim().toLowerCase();
  if (religion !== 'islam') return false;

  const prov = (r.provinsi || '').trim().toLowerCase();
  if (!TARGET_PROVINCES.includes(prov)) return false;

  const jenisPt = (r.jenis_pt || 'PTN').trim().toUpperCase();
  if (jenisPt !== 'PTN') return false;

  const isMaba = (r.status_mahasiswa || '') === 'Mahasiswa Baru';
  const ipkVal = parseFloat(String(r.ipk || '').replace(',', '.')) || 0;
  if (!isMaba && ipkVal < 3.0) return false;

  const otherSch = (r.sedang_beasiswa_lain || '').trim().toLowerCase();
  if (otherSch === 'ya' || otherSch === 'pernah') return false;

  return true;
}

// BUKTY Priority Scoring: 35% Status Yatim + 45% Rasio Beban UKT + 20% Tanggungan
function calculateScores(r) {
  const ukt = parseRp(r.nominal_ukt);
  const income = parseRp(r.penghasilan_ortu);
  const adjustedIncome = income === 0 ? 100000 : income;
  const ratio = ukt / adjustedIncome;

  const score_ratio = Math.min(ratio * 100, 100);

  const yatimRaw = (r.status_yatim || '').trim().toLowerCase();
  const kondisiRaw = (r.kondisi_khusus || '').trim().toLowerCase();
  let score_yatim = 30;
  if (yatimRaw === 'yatim piatu') score_yatim = 100;
  else if (yatimRaw === 'yatim') score_yatim = 90;
  else if (!yatimRaw && kondisiRaw.includes('meninggal')) score_yatim = 90;

  const tanggungan = parseInt(r.jumlah_tanggungan, 10) || 0;
  let score_tanggungan = 30;
  if (tanggungan >= 5) score_tanggungan = 100;
  else if (tanggungan === 4) score_tanggungan = 85;
  else if (tanggungan === 3) score_tanggungan = 70;
  else if (tanggungan === 2) score_tanggungan = 50;

  const score_total = (score_yatim * 0.35) + (score_ratio * 0.45) + (score_tanggungan * 0.20);

  return {
    score_yatim,
    score_ratio: parseFloat(score_ratio.toFixed(2)),
    score_tanggungan,
    score_total: parseFloat(score_total.toFixed(2)),
    raw_ratio: ratio,
    raw_ukt: ukt,
    raw_tanggungan: tanggungan,
  };
}

function normalizeStr(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactStr(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

const CAMPUS_STOP_WORDS = new Set([
  'universitas',
  'institut',
  'politeknik',
  'negeri',
  'islam',
  'agama',
  'uin',
  'iain',
  'stain',
  'dan',
  'di',
]);

function pipelinePriority(r) {
  let p = 0;
  if ((r.interview_batch || '').trim()) p += 4;
  if (['Diterima', 'Lolos Administrasi', 'Cadangan'].includes(r.status_seleksi)) p += 2;
  return p;
}

function pickBestByPipeline(list) {
  if (!list || list.length === 0) return null;
  return [...list].sort((a, b) => {
    const diff = pipelinePriority(b) - pipelinePriority(a);
    if (diff !== 0) return diff;
    return (a.id || 0) - (b.id || 0);
  })[0];
}

function isNameMatch(regNama, targetName, targetCompact) {
  if (!targetName && !targetCompact) return false;
  if (normalizeStr(regNama) === targetName) return true;
  if (targetCompact && compactStr(regNama) === targetCompact) return true;
  return false;
}

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get('search') || '';
    const status = url.searchParams.get('status') || '';
    const panelist = (url.searchParams.get('panelist') || '').trim().toLowerCase();

    let results = [];

    if (env && env.DB) {
      // Ensure scheduling columns exist seamlessly
      for (const col of ['interview_date', 'interview_batch', 'panelist_1', 'panelist_2']) {
        try {
          await env.DB.prepare(`ALTER TABLE registrations ADD COLUMN ${col} TEXT`).run();
        } catch (e) {}
      }

      let query = `SELECT * FROM registrations WHERE 1=1`;
      const params = [];

      if (panelist) {
        query += ` AND (panelist_1 = ? OR panelist_2 = ?)`;
        params.push(panelist, panelist);
      }

      if (search) {
        query += ` AND (nama LIKE ? OR nim LIKE ? OR perguruan_tinggi LIKE ? OR reg_id LIKE ? OR provinsi LIKE ?)`;
        const term = `%${search}%`;
        params.push(term, term, term, term, term);
      }

      if (status && status !== 'Semua') {
        query += ` AND status_seleksi = ?`;
        params.push(status);
      }

      query += ` ORDER BY id DESC`;

      const stmt = env.DB.prepare(query);
      const res = params.length > 0 ? await stmt.bind(...params).all() : await stmt.all();
      results = res.results || [];
    }

    return new Response(
      JSON.stringify({ success: true, data: results }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message, data: [] }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function onRequestPatch({ request, env }) {
  try {
    const body = await request.json();

    // Mode A0: Concurrency-Safe Panelist Independent Evaluation Merge (never overwrites other panelist or status_seleksi)
    if (body.panelist_evaluation && body.id && body.panelist_username) {
      const panelistUsername = String(body.panelist_username).trim().toLowerCase();
      if (env && env.DB) {
        try {
          await env.DB.prepare(`ALTER TABLE registrations ADD COLUMN interview_json TEXT`).run();
        } catch (e) {}

        const existing = await env.DB.prepare(
          `SELECT id, interview_json, panelist_1, panelist_2 FROM registrations WHERE id = ?`
        )
          .bind(body.id)
          .first();

        if (!existing) {
          return new Response(
            JSON.stringify({ success: false, message: 'Data pendaftar tidak ditemukan' }),
            { status: 404, headers: { 'Content-Type': 'application/json' } }
          );
        }

        // Verify panelist is assigned to this candidate
        const p1 = (existing.panelist_1 || '').trim().toLowerCase();
        const p2 = (existing.panelist_2 || '').trim().toLowerCase();
        if (p1 !== panelistUsername && p2 !== panelistUsername) {
          return new Response(
            JSON.stringify({
              success: false,
              message: 'Anda tidak memiliki akses untuk menilai pendaftar ini',
            }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }

        let currentObj = {};
        try {
          currentObj = existing.interview_json ? JSON.parse(existing.interview_json) : {};
          if (!currentObj || typeof currentObj !== 'object') currentObj = {};
        } catch (e) {
          currentObj = {};
        }

        const nextPanelistEvals = {
          ...(currentObj.panelistEvaluations && typeof currentObj.panelistEvaluations === 'object'
            ? currentObj.panelistEvaluations
            : {}),
          [panelistUsername]: {
            ...body.panelist_evaluation,
            interviewerName:
              body.panelist_display_name ||
              body.panelist_evaluation.interviewerName ||
              panelistUsername,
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

        return new Response(
          JSON.stringify({
            success: true,
            interview_json: mergedJson,
            message: 'Penilaian panelis berhasil disimpan',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, message: 'Penilaian panelis tersimpan (mode lokal)' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Mode A1: Bulk Apply Official Pantukhir Recipients Preset (matched by nama + perguruan_tinggi)
    if (body.action === 'apply_pantukhir_preset') {
      const entries = Array.isArray(body.entries) ? body.entries : [];
      if (entries.length === 0) {
        return new Response(
          JSON.stringify({ success: false, message: 'Daftar penerima Pantukhir kosong' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const resetNonListed = body.resetNonListed !== false;
      const allowedResetStatuses = ['Cadangan', 'Lolos Administrasi', 'Tidak Lolos'];
      const safeResetStatus = allowedResetStatuses.includes(body.resetStatus)
        ? body.resetStatus
        : 'Cadangan';

      if (!env || !env.DB) {
        return new Response(
          JSON.stringify({ success: true, localFallback: true, message: 'Mode lokal tanpa D1' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      try {
        await env.DB.prepare(`ALTER TABLE registrations ADD COLUMN interview_batch TEXT`).run();
      } catch (e) {}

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
        const targetName = normalizeStr(entry?.nama);
        const targetCompact = compactStr(entry?.nama);
        const targetCampus = normalizeStr(entry?.perguruan_tinggi);
        const available = regs.filter((r) => !usedIds.has(r.id));

        // Tier 1: Exact normalized name + exact normalized campus
        const tier1Matches = available.filter(
          (r) =>
            isNameMatch(r.nama, targetName, targetCompact) &&
            normalizeStr(r.perguruan_tinggi) === targetCampus
        );
        let found = pickBestByPipeline(tier1Matches);

        // Tier 2: Exact normalized name + substring campus match
        if (!found && targetCampus) {
          const tier2Matches = available.filter((r) => {
            if (!isNameMatch(r.nama, targetName, targetCompact)) return false;
            const candCampus = normalizeStr(r.perguruan_tinggi);
            return (
              candCampus &&
              (candCampus.includes(targetCampus) || targetCampus.includes(candCampus))
            );
          });
          found = pickBestByPipeline(tier2Matches);
        }

        // Tier 3: Name match with disambiguation if multiple candidates share the same name
        if (!found) {
          const nameMatches = available.filter((r) =>
            isNameMatch(r.nama, targetName, targetCompact)
          );
          if (nameMatches.length === 1) {
            found = nameMatches[0];
          } else if (nameMatches.length > 1 && targetCampus) {
            const allTokens = targetCampus.split(' ').filter((w) => w.length > 2);
            const distinctiveTokens = allTokens.filter((w) => !CAMPUS_STOP_WORDS.has(w));
            let best = null;
            let bestDistinctive = -1;
            let bestTotal = -1;
            let bestPriority = -1;

            for (const cand of nameMatches) {
              const candCampus = normalizeStr(cand.perguruan_tinggi);
              const candTokens = new Set(candCampus.split(' ').filter((w) => w.length > 2));
              const distinctiveOverlap = distinctiveTokens.filter(
                (t) => candCampus.includes(t) || candTokens.has(t)
              ).length;
              const totalOverlap = allTokens.filter(
                (t) => candCampus.includes(t) || candTokens.has(t)
              ).length;
              const prio = pipelinePriority(cand);

              if (
                distinctiveOverlap > bestDistinctive ||
                (distinctiveOverlap === bestDistinctive && totalOverlap > bestTotal) ||
                (distinctiveOverlap === bestDistinctive &&
                  totalOverlap === bestTotal &&
                  prio > bestPriority) ||
                (distinctiveOverlap === bestDistinctive &&
                  totalOverlap === bestTotal &&
                  prio === bestPriority &&
                  best &&
                  (cand.id || 0) < (best.id || 0))
              ) {
                best = cand;
                bestDistinctive = distinctiveOverlap;
                bestTotal = totalOverlap;
                bestPriority = prio;
              }
            }

            if (
              best &&
              (bestDistinctive > 0 || (distinctiveTokens.length === 0 && bestTotal > 0))
            ) {
              found = best;
            }
          }
        }

        if (found) {
          usedIds.add(found.id);
          if (found.status_seleksi !== 'Diterima') {
            statements.push(
              env.DB.prepare(`UPDATE registrations SET status_seleksi = 'Diterima' WHERE id = ?`).bind(
                found.id
              )
            );
            updatedCount++;
          } else {
            alreadyAcceptedCount++;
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

      return new Response(
        JSON.stringify({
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
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Mode A: Batch Status Updates (e.g. Auto-Assign Top 32 Interview Recipients)
    if (Array.isArray(body.updates) && body.updates.length > 0) {
      if (env && env.DB) {
        const statements = body.updates
          .filter((u) => u && u.id && u.status_seleksi)
          .map((u) =>
            env.DB.prepare(`UPDATE registrations SET status_seleksi = ? WHERE id = ?`).bind(
              u.status_seleksi,
              u.id
            )
          );
        if (statements.length > 0) {
          await env.DB.batch(statements);
        }
      }
      return new Response(
        JSON.stringify({
          success: true,
          message: `${body.updates.length} status penerima BUKTY berhasil diperbarui secara otomatis`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Mode B: Single Candidate Update (Status, Catatan, Interview JSON, or Uploaded Files JSON)
    const { id, status_seleksi, catatan_admin, interview_json, uploaded_files_json } = body;

    if (!id || (!status_seleksi && typeof uploaded_files_json !== 'string')) {
      return new Response(
        JSON.stringify({ success: false, message: 'ID dan data pembaruan wajib diisi' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    let candidate = null;

    if (env && env.DB) {
      if (typeof uploaded_files_json === 'string' && !status_seleksi) {
        await env.DB.prepare(`
          UPDATE registrations
          SET uploaded_files_json = ?
          WHERE id = ?
        `).bind(uploaded_files_json, id).run();
      } else {
        // Ensure interview_json column exists for seamless migration on existing D1 databases
        if (interview_json !== undefined) {
          try {
            await env.DB.prepare(`ALTER TABLE registrations ADD COLUMN interview_json TEXT`).run();
          } catch (alterErr) {
            // Column already exists; safe to ignore
          }
        }

        if (interview_json !== undefined && catatan_admin !== undefined) {
          await env.DB.prepare(`
            UPDATE registrations
            SET status_seleksi = ?, catatan_admin = ?, interview_json = ?
            WHERE id = ?
          `).bind(
            status_seleksi,
            catatan_admin || '',
            typeof interview_json === 'string' ? interview_json : JSON.stringify(interview_json),
            id
          ).run();
        } else if (catatan_admin !== undefined) {
          await env.DB.prepare(`
            UPDATE registrations
            SET status_seleksi = ?, catatan_admin = ?
            WHERE id = ?
          `).bind(status_seleksi, catatan_admin || '', id).run();
        } else {
          await env.DB.prepare(`
            UPDATE registrations
            SET status_seleksi = ?
            WHERE id = ?
          `).bind(status_seleksi, id).run();
        }

        if (typeof uploaded_files_json === 'string') {
          await env.DB.prepare(`
            UPDATE registrations
            SET uploaded_files_json = ?
            WHERE id = ?
          `).bind(uploaded_files_json, id).run();
        }
      }

      candidate = await env.DB.prepare(`SELECT * FROM registrations WHERE id = ?`).bind(id).first();
    }

    // Google Sheets Realtime Webhook Sync
    if (candidate && env && env.GOOGLE_SHEET_WEBHOOK) {
      try {
        const scores = calculateScores(candidate);
        const payload = {
          ...candidate,
          ...scores,
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        await fetch(env.GOOGLE_SHEET_WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (webhookErr) {
        console.error('Google Sheets Sync failed:', webhookErr.message);
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Status seleksi & wawancara berhasil diperbarui' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const { ids } = await request.json();

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return new Response(
        JSON.stringify({ success: false, message: 'Daftar ID wajib diisi' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (env && env.DB) {
      const placeholders = ids.map(() => '?').join(',');
      await env.DB.prepare(`DELETE FROM registrations WHERE id IN (${placeholders})`).bind(...ids).run();
    }

    return new Response(
      JSON.stringify({ success: true, message: `${ids.length} data pendaftar berhasil dihapus` }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function onRequestPost({ env }) {
  try {
    if (!env || !env.DB) {
      return new Response(
        JSON.stringify({ success: false, message: 'Database D1 tidak ditemukan' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!env.GOOGLE_SHEET_WEBHOOK) {
      return new Response(
        JSON.stringify({ success: false, message: 'Environment variable GOOGLE_SHEET_WEBHOOK belum dipasang' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const res = await env.DB.prepare(`SELECT * FROM registrations`).all();
    const registrations = res.results || [];

    const qualified = registrations.filter(isQualifiedBukty);

    const scored = qualified.map((r) => ({
      ...r,
      ...calculateScores(r),
    }));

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

    const webhookRes = await fetch(env.GOOGLE_SHEET_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sorted),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    const text = await webhookRes.text();
    if (text.startsWith('Error')) {
      throw new Error(text);
    }

    return new Response(
      JSON.stringify({ success: true, message: `Sync berhasil: ${scored.length} data pendaftar BUKTY terkirim ke Google Sheets` }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
