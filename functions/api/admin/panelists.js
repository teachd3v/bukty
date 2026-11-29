// Cloudflare Pages Function: GET / PATCH / POST /api/admin/panelists
// Manages 11 Panelist accounts and 2-panelist-per-10-candidates interview schedule assignments

async function ensureSchema(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS panelists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      updated_at TEXT
    )
  `).run();

  const existing = await db.prepare(`SELECT COUNT(*) AS cnt FROM panelists`).first();
  if (!existing || Number(existing.cnt) === 0) {
    const now = new Date().toISOString();
    const stmts = [];
    for (let i = 1; i <= 11; i++) {
      stmts.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO panelists (username, display_name, password, is_active, updated_at) VALUES (?, ?, ?, 1, ?)`
          )
          .bind(`panelis${i}`, `Panelis ${i}`, `buktypanelis${i}`, now)
      );
    }
    await db.batch(stmts);
  }

  const alterCols = [
    `ALTER TABLE registrations ADD COLUMN interview_date TEXT`,
    `ALTER TABLE registrations ADD COLUMN interview_batch TEXT`,
    `ALTER TABLE registrations ADD COLUMN panelist_1 TEXT`,
    `ALTER TABLE registrations ADD COLUMN panelist_2 TEXT`,
  ];
  for (const stmt of alterCols) {
    try {
      await db.prepare(stmt).run();
    } catch (e) {
      // Column already exists
    }
  }
}

function normalizeStr(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env || !env.DB) {
      return new Response(
        JSON.stringify({ success: false, message: 'Database D1 tidak ditemukan', data: [] }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await ensureSchema(env.DB);
    const url = new URL(request.url);
    const isPublic = url.searchParams.get('public') === '1';

    if (isPublic) {
      const { results } = await env.DB.prepare(
        `SELECT username, display_name FROM panelists WHERE is_active = 1 ORDER BY id ASC`
      ).all();
      return new Response(
        JSON.stringify({ success: true, data: results || [] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const { results } = await env.DB.prepare(
      `SELECT id, username, display_name, password, is_active, updated_at FROM panelists ORDER BY id ASC`
    ).all();

    return new Response(
      JSON.stringify({ success: true, data: results || [] }),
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
    if (!env || !env.DB) {
      return new Response(
        JSON.stringify({ success: false, message: 'Database D1 tidak ditemukan' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await ensureSchema(env.DB);
    const body = await request.json();
    const { username, display_name, password, is_active } = body || {};

    if (!username) {
      return new Response(
        JSON.stringify({ success: false, message: 'Username panelis wajib diisi' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const existing = await env.DB.prepare(`SELECT * FROM panelists WHERE username = ?`).bind(username).first();
    if (!existing) {
      return new Response(
        JSON.stringify({ success: false, message: 'Akun panelis tidak ditemukan' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const nextDisplay = (display_name || '').trim() || existing.display_name;
    const nextPassword = (password || '').trim() || existing.password;
    const nextActive = is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active;

    await env.DB.prepare(
      `UPDATE panelists SET display_name = ?, password = ?, is_active = ?, updated_at = ? WHERE username = ?`
    )
      .bind(nextDisplay, nextPassword, nextActive, new Date().toISOString(), username)
      .run();

    return new Response(
      JSON.stringify({
        success: true,
        message: `Akun ${nextDisplay} berhasil diperbarui`,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env || !env.DB) {
      return new Response(
        JSON.stringify({ success: false, message: 'Database D1 tidak ditemukan' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    await ensureSchema(env.DB);
    const body = await request.json();
    const action = body?.action || '';

    // Action 0: Create a new Panelist account dynamically (e.g. panelis12, panelis13, ...)
    if (action === 'create_panelist') {
      const rawUsername = String(body.username || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '');
      const displayName = String(body.display_name || '').trim();
      const password = String(body.password || '').trim();

      if (!rawUsername || !displayName || !password) {
        return new Response(
          JSON.stringify({ success: false, message: 'Username, nama tampilan, dan kata sandi wajib diisi' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const duplicate = await env.DB.prepare(`SELECT id FROM panelists WHERE username = ?`)
        .bind(rawUsername)
        .first();
      if (duplicate) {
        return new Response(
          JSON.stringify({ success: false, message: `Username "${rawUsername}" sudah digunakan` }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const now = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO panelists (username, display_name, password, is_active, updated_at) VALUES (?, ?, ?, 1, ?)`
      )
        .bind(rawUsername, displayName, password, now)
        .run();

      const created = await env.DB.prepare(
        `SELECT id, username, display_name, password, is_active, updated_at FROM panelists WHERE username = ?`
      )
        .bind(rawUsername)
        .first();

      return new Response(
        JSON.stringify({
          success: true,
          data: created,
          message: `Akun ${displayName} (${rawUsername}) berhasil ditambahkan`,
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Action 1: Bulk apply 100-candidate schedule preset (matched by nama + perguruan_tinggi)
    if (action === 'assign_schedule') {
      const entries = Array.isArray(body.entries) ? body.entries : [];
      if (entries.length === 0) {
        return new Response(
          JSON.stringify({ success: false, message: 'Daftar jadwal kosong' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      const { results: allRegs } = await env.DB.prepare(
        `SELECT id, reg_id, nama, perguruan_tinggi, status_seleksi FROM registrations`
      ).all();

      const regs = allRegs || [];
      const usedRegIds = new Set();
      const statements = [];
      const matched = [];
      const unmatched = [];

      for (const entry of entries) {
        const targetName = normalizeStr(entry.nama);
        const targetCampus = normalizeStr(entry.perguruan_tinggi);

        // 1. Exact normalized nama + campus substring/exact match
        let found = regs.find(
          (r) =>
            !usedRegIds.has(r.id) &&
            normalizeStr(r.nama) === targetName &&
            (normalizeStr(r.perguruan_tinggi) === targetCampus ||
              normalizeStr(r.perguruan_tinggi).includes(targetCampus) ||
              targetCampus.includes(normalizeStr(r.perguruan_tinggi)))
        );

        // 2. Fallback: exact normalized nama if unique among remaining registrations
        if (!found) {
          const nameMatches = regs.filter(
            (r) => !usedRegIds.has(r.id) && normalizeStr(r.nama) === targetName
          );
          if (nameMatches.length === 1) {
            found = nameMatches[0];
          } else if (nameMatches.length > 1 && targetCampus) {
            // Pick best campus token overlap (handles e.g. Miftahul Jannah Unand vs UIN Banten)
            const targetTokens = targetCampus.split(' ').filter((w) => w.length > 2);
            let best = null;
            let bestScore = -1;
            for (const cand of nameMatches) {
              const candCampus = normalizeStr(cand.perguruan_tinggi);
              const overlap = targetTokens.filter((t) => candCampus.includes(t)).length;
              if (overlap > bestScore) {
                bestScore = overlap;
                best = cand;
              }
            }
            if (best && bestScore > 0) found = best;
          }
        }

        if (found) {
          usedRegIds.add(found.id);
          // Also ensure matched candidate is at least Lolos Administrasi if currently Pending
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
          matched.push({ no: entry.no, nama: entry.nama, reg_id: found.reg_id, batch: entry.interview_batch });
        } else {
          unmatched.push({ no: entry.no, nama: entry.nama, perguruan_tinggi: entry.perguruan_tinggi, batch: entry.interview_batch });
        }
      }

      // Execute in chunks of 40 for Cloudflare D1 batch safety
      for (let i = 0; i < statements.length; i += 40) {
        await env.DB.batch(statements.slice(i, i + 40));
      }

      return new Response(
        JSON.stringify({
          success: true,
          matchedCount: matched.length,
          unmatchedCount: unmatched.length,
          unmatched,
          message: `Jadwal wawancara berhasil diterapkan ke ${matched.length} dari ${entries.length} pendaftar.`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Action 2: Update panelist assignment for an entire block (Blok 01..Blok 10; both panelist_1 and panelist_2 can be cleared)
    if (action === 'update_block_panelists') {
      const { interview_batch, panelist_1 = '', panelist_2 = '' } = body;
      if (!interview_batch) {
        return new Response(
          JSON.stringify({ success: false, message: 'Blok wajib diisi' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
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

      return new Response(
        JSON.stringify({
          success: true,
          message: msg,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Action 3: Update schedule/panelists for a single candidate
    if (action === 'update_candidate_schedule') {
      const { id, interview_date, interview_batch, panelist_1, panelist_2 } = body;
      if (!id) {
        return new Response(
          JSON.stringify({ success: false, message: 'ID pendaftar wajib diisi' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      await env.DB.prepare(
        `UPDATE registrations SET interview_date = ?, interview_batch = ?, panelist_1 = ?, panelist_2 = ? WHERE id = ?`
      )
        .bind(interview_date || '', interview_batch || '', panelist_1 || '', panelist_2 || '', id)
        .run();

      return new Response(
        JSON.stringify({ success: true, message: 'Jadwal & panelis pendaftar berhasil diperbarui' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, message: 'Aksi tidak dikenal' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
