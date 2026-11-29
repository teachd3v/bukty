// Cloudflare Pages Function: POST /api/admin/login (Admin Utama + 11 Akun Panelis)

async function ensurePanelistsSeeded(db) {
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
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const accountType = (body.accountType || 'admin').toLowerCase();
    const username = (body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    // Mode 1: Panelist Login (panelis1 .. panelis11)
    if (accountType === 'panelist' || (username && username.startsWith('panelis'))) {
      if (!username) {
        return new Response(
          JSON.stringify({ success: false, message: 'Pilih akun panelis terlebih dahulu' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (env && env.DB) {
        await ensurePanelistsSeeded(env.DB);
        const panelist = await env.DB.prepare(
          `SELECT username, display_name, password, is_active FROM panelists WHERE username = ?`
        )
          .bind(username)
          .first();

        if (!panelist) {
          return new Response(
            JSON.stringify({ success: false, message: 'Akun panelis tidak ditemukan' }),
            { status: 401, headers: { 'Content-Type': 'application/json' } }
          );
        }

        if (!Number(panelist.is_active)) {
          return new Response(
            JSON.stringify({ success: false, message: 'Akun panelis ini sedang dinonaktifkan oleh Admin' }),
            { status: 403, headers: { 'Content-Type': 'application/json' } }
          );
        }

        if (password === panelist.password) {
          const token = `token_bukty_panelist_${panelist.username}_${Date.now()}`;
          return new Response(
            JSON.stringify({
              success: true,
              token,
              role: 'panelist',
              username: panelist.username,
              displayName: panelist.display_name,
              message: `Login berhasil sebagai ${panelist.display_name}`,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ success: false, message: 'Kata sandi panelis salah' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }

      // Fallback when D1 is unavailable (local dev without wrangler)
      const num = username.replace('panelis', '');
      if (password === `buktypanelis${num}`) {
        return new Response(
          JSON.stringify({
            success: true,
            token: `token_bukty_panelist_${username}_${Date.now()}`,
            role: 'panelist',
            username,
            displayName: `Panelis ${num}`,
            message: `Login berhasil sebagai Panelis ${num}`,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: false, message: 'Kata sandi panelis salah' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Mode 2: Admin Utama Login
    const ADMIN_PASS = env && env.ADMIN_PASSWORD ? env.ADMIN_PASSWORD : 'admin2026';

    if (password === ADMIN_PASS) {
      const token = 'token_bukty_admin_' + Date.now();
      return new Response(
        JSON.stringify({
          success: true,
          token,
          role: 'admin',
          username: 'admin',
          displayName: 'Admin Utama',
          message: 'Autentikasi berhasil',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, message: 'Kata sandi admin salah' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, message: err.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
