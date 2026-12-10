import { describe, it, expect, beforeEach } from 'vitest';
import { hashPassword, resetRateLimiterForTests, signSession } from '../functions/lib/auth.js';
import { onRequest as adminMiddleware } from '../functions/api/admin/_middleware.js';
import { onRequestPost as loginPost } from '../functions/api/admin/login.js';
import {
  onRequestGet as panelistsGet,
  onRequestPatch as panelistsPatch,
} from '../functions/api/admin/panelists.js';
import { onRequestGet as panelistsPublicGet } from '../functions/api/panelists-public.js';
import {
  onRequestPost as adminAnnPost,
  onRequestDelete as adminAnnDelete,
} from '../functions/api/admin/announcement.js';
import {
  onRequestGet as adminRegsGet,
  onRequestPatch as adminRegsPatch,
} from '../functions/api/admin/registrations.js';
import { onRequestGet as publicAnnGet } from '../functions/api/announcement.js';
import { onRequestGet as pantukhirGet } from '../functions/api/pantukhir.js';
import { onRequestGet as fileGet } from '../functions/api/files/[name].js';
import { onRequestPost as registerPost } from '../functions/api/register.js';

function createMockDb({ registrations = [], panelists = [], announcement = null } = {}) {
  const state = {
    registrations: registrations.map((r, i) => ({ id: r.id ?? i + 1, ...r })),
    panelists: panelists.map((p, i) => ({ id: p.id ?? i + 1, ...p })),
    announcements: announcement ? [{ id: 1, ...announcement }] : [],
    nextRegId: registrations.length + 10,
    nextPanelistId: panelists.length + 10,
  };

  function runQuery(sql, params) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (/^SELECT username, display_name FROM panelists WHERE is_active = 1/i.test(q)) {
      return state.panelists
        .filter((p) => Number(p.is_active) === 1)
        .map(({ username, display_name }) => ({ username, display_name }));
    }

    if (/^SELECT username, display_name, password, is_active FROM panelists WHERE username = \?/i.test(q)) {
      const row = state.panelists.find((p) => p.username === params[0]);
      return row ? [row] : [];
    }

    if (/^SELECT id, username, display_name, is_active, updated_at FROM panelists/i.test(q)) {
      if (/WHERE username = \?/i.test(q)) {
        const row = state.panelists.find((p) => p.username === params[0]);
        return row
          ? [
              {
                id: row.id,
                username: row.username,
                display_name: row.display_name,
                is_active: row.is_active,
                updated_at: row.updated_at || '',
              },
            ]
          : [];
      }
      return state.panelists.map((row) => ({
        id: row.id,
        username: row.username,
        display_name: row.display_name,
        is_active: row.is_active,
        updated_at: row.updated_at || '',
      }));
    }

    if (/^SELECT id, username, display_name, is_active FROM panelists WHERE username = \?/i.test(q)) {
      const row = state.panelists.find((p) => p.username === params[0]);
      return row ? [row] : [];
    }

    if (/^UPDATE panelists SET display_name = \?, password = \?, is_active = \?, updated_at = \? WHERE username = \?/i.test(q)) {
      const [display_name, password, is_active, updated_at, username] = params;
      const row = state.panelists.find((p) => p.username === username);
      if (row) Object.assign(row, { display_name, password, is_active, updated_at });
      return [];
    }

    if (/^UPDATE panelists SET password = \?, updated_at = \? WHERE username = \?/i.test(q)) {
      const [password, updated_at, username] = params;
      const row = state.panelists.find((p) => p.username === username);
      if (row) Object.assign(row, { password, updated_at });
      return [];
    }

    if (/^SELECT .* FROM announcements WHERE id = 1/i.test(q)) {
      const row = state.announcements[0];
      if (!row) return [];
      const colMatch = /SELECT (\w+) AS url FROM announcements/i.exec(q);
      if (colMatch) {
        return [{ url: row[colMatch[1]] || '' }];
      }
      return [row];
    }

    if (/^INSERT OR REPLACE INTO announcements/i.test(q)) {
      const [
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
        updated_at,
      ] = params;
      state.announcements = [
        {
          id: 1,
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
          updated_at,
        },
      ];
      return [];
    }

    if (/^UPDATE announcements SET (\w+) = '', (\w+) = '', updated_at = \? WHERE id = 1/i.test(q)) {
      const m = /^UPDATE announcements SET (\w+) = '', (\w+) = '', updated_at = \? WHERE id = 1/i.exec(q);
      if (state.announcements[0] && m) {
        state.announcements[0][m[1]] = '';
        state.announcements[0][m[2]] = '';
        state.announcements[0].updated_at = params[0];
      }
      return [];
    }

    if (/^SELECT uploaded_files_json FROM registrations WHERE LOWER/i.test(q)) {
      const uname = String(params[0] || '').toLowerCase();
      return state.registrations
        .filter(
          (r) =>
            String(r.panelist_1 || '').toLowerCase() === uname ||
            String(r.panelist_2 || '').toLowerCase() === uname
        )
        .map((r) => ({ uploaded_files_json: r.uploaded_files_json }));
    }

    if (/^SELECT reg_id, nama, perguruan_tinggi, provinsi, status_seleksi FROM registrations WHERE status_seleksi = 'Diterima'/i.test(q)) {
      return state.registrations
        .filter((r) => r.status_seleksi === 'Diterima')
        .sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    }

    if (/^SELECT \* FROM registrations WHERE 1=1/i.test(q)) {
      let rows = [...state.registrations];
      if (params.length >= 2) {
        const uname = String(params[0] || '').toLowerCase();
        rows = rows.filter(
          (r) =>
            String(r.panelist_1 || '').toLowerCase() === uname ||
            String(r.panelist_2 || '').toLowerCase() === uname
        );
      }
      return rows.sort((a, b) => b.id - a.id);
    }

    if (/^SELECT id, interview_json, panelist_1, panelist_2 FROM registrations WHERE id = \?/i.test(q)) {
      const row = state.registrations.find((r) => r.id === Number(params[0]));
      return row ? [row] : [];
    }

    if (/^UPDATE registrations SET interview_json = \? WHERE id = \?/i.test(q)) {
      const row = state.registrations.find((r) => r.id === Number(params[1]));
      if (row) row.interview_json = params[0];
      return [];
    }

    if (/^SELECT id, nama, nik, nim FROM registrations WHERE nik = \?/i.test(q)) {
      const [nik, nim, email] = params;
      const found = state.registrations.find(
        (r) =>
          r.nik === nik ||
          (nim && r.nim === nim) ||
          (email && String(r.email || '').toLowerCase() === String(email).toLowerCase())
      );
      return found ? [found] : [];
    }

    if (/^INSERT INTO registrations/i.test(q)) {
      const id = state.nextRegId++;
      state.registrations.push({
        id,
        reg_id: params[0],
        submitted_at: params[1],
        nama: params[2],
        nik: params[3],
        email: params[11],
        nim: params[20],
        status_seleksi: 'Pending',
      });
      return [];
    }

    return [];
  }

  return {
    state,
    prepare(sql) {
      let bound = [];
      const stmt = {
        bind(...args) {
          bound = args;
          return stmt;
        },
        async all() {
          return { results: runQuery(sql, bound) };
        },
        async first() {
          return runQuery(sql, bound)[0] || null;
        },
        async run() {
          runQuery(sql, bound);
          return { success: true };
        },
      };
      return stmt;
    },
    async batch(stmts) {
      for (const s of stmts) {
        await s.run();
      }
      return [];
    },
  };
}

function createMockR2(initialObjects = {}) {
  const store = new Map(Object.entries(initialObjects));
  return {
    store,
    async get(key) {
      const item = store.get(key);
      if (!item) return null;
      return {
        body: item.body,
        httpEtag: item.etag || '"mock-etag"',
      };
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

describe('Backend API security, RBAC & integration behavior', () => {
  const baseEnv = {
    ADMIN_PASSWORD: 'SuperStrongAdminPassword#2026',
    SESSION_SECRET: 'TestSessionSecretKeyForHmacSigning#2026',
  };

  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it('enforces 401/403 RBAC across /api/admin/* middleware', async () => {
    const db = createMockDb();
    const env = { ...baseEnv, DB: db };

    // Unauthenticated access to protected route -> 401
    const anonRes = await adminMiddleware({
      request: new Request('https://bukty.test/api/admin/registrations'),
      env,
      next: () => new Response('should-not-reach'),
    });
    expect(anonRes.status).toBe(401);

    // Panelist cookie trying to call admin-only /api/admin/panelists -> 403
    const panelToken = await signSession(
      { role: 'panelist', username: 'panelis1', displayName: 'Panelis 1' },
      env
    );
    const panelForbidden = await adminMiddleware({
      request: new Request('https://bukty.test/api/admin/panelists', {
        headers: { Cookie: `bukty_session=${panelToken}` },
      }),
      env,
      next: () => new Response('should-not-reach'),
    });
    expect(panelForbidden.status).toBe(403);

    // Panelist calling DELETE /api/admin/registrations -> 403
    const panelDeleteForbidden = await adminMiddleware({
      request: new Request('https://bukty.test/api/admin/registrations', {
        method: 'DELETE',
        headers: { Cookie: `bukty_session=${panelToken}` },
      }),
      env,
      next: () => new Response('should-not-reach'),
    });
    expect(panelDeleteForbidden.status).toBe(403);

    // Panelist calling GET /api/admin/registrations -> allowed through with session in context.data
    const panelAllowed = await adminMiddleware({
      request: new Request('https://bukty.test/api/admin/registrations'),
      env,
      next: async () => new Response('ok', { status: 200 }),
    });
    expect(panelAllowed.status).toBe(401); // sanity: without cookie still 401

    const ctx = {
      request: new Request('https://bukty.test/api/admin/registrations', {
        headers: { Cookie: `bukty_session=${panelToken}` },
      }),
      env,
      next: async () => new Response('ok', { status: 200 }),
    };
    const passRes = await adminMiddleware(ctx);
    expect(passRes.status).toBe(200);
    expect(ctx.data.session.username).toBe('panelis1');
    expect(passRes.headers.get('Cache-Control')).toBe('no-store');
  });

  it('requires ADMIN_PASSWORD, sets HttpOnly cookie without returning token, rehashes legacy plaintext panelist, and rate limits brute force', async () => {
    const db = createMockDb({
      panelists: [
        {
          id: 1,
          username: 'panelis1',
          display_name: 'Panelis Satu',
          password: 'legacy-plaintext-password',
          is_active: 1,
        },
      ],
    });

    // Missing ADMIN_PASSWORD -> 503
    const misconfigRes = await loginPost({
      request: new Request('https://bukty.test/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ accountType: 'admin', password: 'any' }),
      }),
      env: { DB: db },
    });
    expect(misconfigRes.status).toBe(503);

    // Panelist legacy login upgrades plaintext password in D1 to PBKDF2
    const env = { ...baseEnv, DB: db };
    const panLoginRes = await loginPost({
      request: new Request('https://bukty.test/api/admin/login', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '198.51.100.1' },
        body: JSON.stringify({
          accountType: 'panelist',
          username: 'panelis1',
          password: 'legacy-plaintext-password',
        }),
      }),
      env,
    });
    expect(panLoginRes.status).toBe(200);
    const panBody = await panLoginRes.json();
    expect(panBody.role).toBe('panelist');
    expect(panBody.token).toBeUndefined();
    expect(panLoginRes.headers.get('Set-Cookie')).toContain('HttpOnly');
    expect(db.state.panelists[0].password.startsWith('pbkdf2_sha256$')).toBe(true);

    // 10 bad admin logins trigger 429 lockout
    for (let i = 0; i < 10; i++) {
      const badRes = await loginPost({
        request: new Request('https://bukty.test/api/admin/login', {
          method: 'POST',
          headers: { 'cf-connecting-ip': '198.51.100.2' },
          body: JSON.stringify({ accountType: 'admin', password: 'wrong-password' }),
        }),
        env,
      });
      expect(badRes.status).toBe(401);
    }
    const lockedRes = await loginPost({
      request: new Request('https://bukty.test/api/admin/login', {
        method: 'POST',
        headers: { 'cf-connecting-ip': '198.51.100.2' },
        body: JSON.stringify({ accountType: 'admin', password: baseEnv.ADMIN_PASSWORD }),
      }),
      env,
    });
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.headers.get('Retry-After')).toBeTruthy();
  });

  it('never leaks panelist password hashes and resets passwords securely', async () => {
    const db = createMockDb({
      panelists: [
        {
          id: 1,
          username: 'panelis1',
          display_name: 'Panelis 1',
          password: await hashPassword('Initial#123'),
          is_active: 1,
        },
      ],
    });
    const env = { ...baseEnv, DB: db };
    const adminSession = { role: 'admin', username: 'admin', displayName: 'Admin Utama' };

    const pubRes = await panelistsPublicGet({ env });
    const pubJson = await pubRes.json();
    expect(pubJson.data[0].password).toBeUndefined();

    const adminGetRes = await panelistsGet({
      request: new Request('https://bukty.test/api/admin/panelists'),
      env,
      data: { session: adminSession },
    });
    const adminGetJson = await adminGetRes.json();
    expect(adminGetJson.data[0].password).toBeUndefined();

    const resetRes = await panelistsPatch({
      request: new Request('https://bukty.test/api/admin/panelists', {
        method: 'PATCH',
        body: JSON.stringify({ username: 'panelis1', reset_password: true }),
      }),
      env,
      data: { session: adminSession },
    });
    const resetJson = await resetRes.json();
    expect(resetRes.status).toBe(200);
    expect(resetJson.generatedPassword).toHaveLength(12);
    expect(db.state.panelists[0].password.startsWith('pbkdf2_sha256$')).toBe(true);
  });

  it('scopes panelist GET/PATCH registrations to assigned candidates only', async () => {
    const db = createMockDb({
      registrations: [
        { id: 1, reg_id: 'BUKTY-1', nama: 'Assigned One', panelist_1: 'panelis1', panelist_2: '' },
        { id: 2, reg_id: 'BUKTY-2', nama: 'Other Candidate', panelist_1: 'panelis2', panelist_2: '' },
      ],
    });
    const env = { ...baseEnv, DB: db };
    const panelSession = { role: 'panelist', username: 'panelis1', displayName: 'Panelis 1' };

    const listRes = await adminRegsGet({
      request: new Request('https://bukty.test/api/admin/registrations?all=1'),
      env,
      data: { session: panelSession },
    });
    const listJson = await listRes.json();
    expect(listJson.data.map((r) => r.id)).toEqual([1]);

    // Panelist cannot grade unassigned candidate
    const forbiddenPatch = await adminRegsPatch({
      request: new Request('https://bukty.test/api/admin/registrations', {
        method: 'PATCH',
        body: JSON.stringify({ id: 2, panelist_evaluation: { notes: 'hacked' } }),
      }),
      env,
      data: { session: panelSession },
    });
    expect(forbiddenPatch.status).toBe(403);

    // Panelist can grade assigned candidate
    const okPatch = await adminRegsPatch({
      request: new Request('https://bukty.test/api/admin/registrations', {
        method: 'PATCH',
        body: JSON.stringify({
          id: 1,
          panelist_evaluation: {
            verifications: { identitas_kampus: 'pass' },
            scores: { kondisi_ekonomi: 4 },
            notes: 'Layak dibantu',
          },
        }),
      }),
      env,
      data: { session: panelSession },
    });
    expect(okPatch.status).toBe(200);
  });

  it('validates announcement URLs and ignores arbitrary client fileUrl on DELETE', async () => {
    const db = createMockDb({
      announcement: {
        file1_name: 'sk.pdf',
        file1_url: '/api/files/ann_real_sk.pdf',
      },
    });
    const files = createMockR2({
      'ann_real_sk.pdf': { body: '%PDF-1.4 real' },
      'other_candidate_ktp.pdf': { body: 'secret-ktp' },
    });
    const env = { ...baseEnv, DB: db, FILES: files };
    const adminSession = { role: 'admin', username: 'admin', displayName: 'Admin Utama' };

    const badUrlRes = await adminAnnPost({
      request: new Request('https://bukty.test/api/admin/announcement', {
        method: 'POST',
        body: JSON.stringify({ wa_group_admin_url: 'javascript:alert(1)' }),
      }),
      env,
      data: { session: adminSession },
    });
    expect(badUrlRes.status).toBe(400);

    // Client tries passing unrelated fileUrl in body — server must ignore it and only delete DB's stored key
    const delRes = await adminAnnDelete({
      request: new Request('https://bukty.test/api/admin/announcement', {
        method: 'DELETE',
        body: JSON.stringify({
          fileKey: 'file1',
          fileUrl: '/api/files/other_candidate_ktp.pdf',
        }),
      }),
      env,
      data: { session: adminSession },
    });
    expect(delRes.status).toBe(200);
    expect(files.store.has('ann_real_sk.pdf')).toBe(false);
    expect(files.store.has('other_candidate_ktp.pdf')).toBe(true);
  });

  it('enforces server-side release gating on /api/announcement and /api/pantukhir plus pagination', async () => {
    const db = createMockDb({
      announcement: {
        publish_time: '2099-01-01T09:00:00+07:00',
        file1_name: 'rahasia.pdf',
        file1_url: '/api/files/ann_secret.pdf',
        wa_group_admin_url: 'https://chat.whatsapp.com/secret',
        pantukhir_publish_time: '2099-01-05T09:00:00+07:00',
        pantukhir_file_name: 'sk_final.pdf',
        pantukhir_file_url: '/api/files/sk_final.pdf',
        wa_group_pantukhir_url: 'https://chat.whatsapp.com/final',
      },
      registrations: [
        { id: 1, reg_id: 'BUKTY-01', nama: 'Budi', perguruan_tinggi: 'UI', provinsi: 'DKI Jakarta', status_seleksi: 'Diterima' },
        { id: 2, reg_id: 'BUKTY-02', nama: 'Ayu', perguruan_tinggi: 'UGM', provinsi: 'DI Yogyakarta', status_seleksi: 'Diterima' },
        { id: 3, reg_id: 'BUKTY-03', nama: 'Citra', perguruan_tinggi: 'ITB', provinsi: 'Jawa Barat', status_seleksi: 'Diterima' },
      ],
    });
    const env = { ...baseEnv, DB: db };

    // Anonymous before release -> files & WA links redacted, pantukhir empty
    const anonAnn = await publicAnnGet({
      request: new Request('https://bukty.test/api/announcement'),
      env,
    });
    const anonAnnJson = await anonAnn.json();
    expect(anonAnnJson.data.admin_released).toBe(false);
    expect(anonAnnJson.data.file1_url).toBe('');
    expect(anonAnnJson.data.wa_group_admin_url).toBe('');

    const anonPant = await pantukhirGet({
      request: new Request('https://bukty.test/api/pantukhir'),
      env,
    });
    const anonPantJson = await anonPant.json();
    expect(anonPantJson.released).toBe(false);
    expect(anonPantJson.data).toEqual([]);

    // Admin cookie unlocks preview + pagination works
    const adminToken = await signSession(
      { role: 'admin', username: 'admin', displayName: 'Admin' },
      env
    );
    const adminPant = await pantukhirGet({
      request: new Request('https://bukty.test/api/pantukhir?page=1&limit=2', {
        headers: { Cookie: `bukty_session=${adminToken}` },
      }),
      env,
    });
    const adminPantJson = await adminPant.json();
    expect(adminPantJson.totalRecipients).toBe(3);
    expect(adminPantJson.pagination.totalPages).toBe(2);
    expect(adminPantJson.data).toHaveLength(2);
    expect(adminPantJson.filters.provinces).toHaveLength(3);
  });

  it('protects private applicant PII files in /api/files/[name], blocks traversal, and adds anti-XSS headers', async () => {
    const db = createMockDb({
      announcement: {
        publish_time: '2020-01-01T00:00:00+07:00',
        file1_url: '/api/files/ann_public.pdf',
      },
      registrations: [
        {
          id: 1,
          panelist_1: 'panelis1',
          panelist_2: '',
          uploaded_files_json: JSON.stringify({
            ktp: { fileName: 'doc_123_ktp.pdf', fileUrl: '/api/files/doc_123_ktp.pdf' },
            script: { fileName: 'evil.html', fileUrl: '/api/files/evil.html' },
          }),
        },
      ],
    });
    const files = createMockR2({
      'ann_public.pdf': { body: '%PDF-1.4 public' },
      'doc_123_ktp.pdf': { body: '%PDF-1.4 pii' },
      'evil.html': { body: '<script>alert(1)</script>' },
    });
    const env = { ...baseEnv, DB: db, FILES: files };

    // Traversal rejected
    const travRes = await fileGet({
      params: { name: '..%2Fsecret.txt' },
      request: new Request('https://bukty.test/api/files/..%2Fsecret.txt'),
      env,
    });
    expect(travRes.status).toBe(400);

    // Released announcement PDF is public
    const pubFile = await fileGet({
      params: { name: 'ann_public.pdf' },
      request: new Request('https://bukty.test/api/files/ann_public.pdf'),
      env,
    });
    expect(pubFile.status).toBe(200);
    expect(pubFile.headers.get('X-Content-Type-Options')).toBe('nosniff');

    // Private applicant file -> 401 anonymous
    const anonPii = await fileGet({
      params: { name: 'doc_123_ktp.pdf' },
      request: new Request('https://bukty.test/api/files/doc_123_ktp.pdf'),
      env,
    });
    expect(anonPii.status).toBe(401);

    // Unassigned panelist -> 403
    const otherPanelToken = await signSession(
      { role: 'panelist', username: 'panelis2', displayName: 'Panelis 2' },
      env
    );
    const otherPanelRes = await fileGet({
      params: { name: 'doc_123_ktp.pdf' },
      request: new Request('https://bukty.test/api/files/doc_123_ktp.pdf', {
        headers: { Cookie: `bukty_session=${otherPanelToken}` },
      }),
      env,
    });
    expect(otherPanelRes.status).toBe(403);

    // Assigned panelist -> 200 with private no-store + CSP
    const okPanelToken = await signSession(
      { role: 'panelist', username: 'panelis1', displayName: 'Panelis 1' },
      env
    );
    const okPanelRes = await fileGet({
      params: { name: 'doc_123_ktp.pdf' },
      request: new Request('https://bukty.test/api/files/doc_123_ktp.pdf', {
        headers: { Cookie: `bukty_session=${okPanelToken}` },
      }),
      env,
    });
    expect(okPanelRes.status).toBe(200);
    expect(okPanelRes.headers.get('Cache-Control')).toBe('private, no-store');
    expect(okPanelRes.headers.get('Content-Security-Policy')).toContain("default-src 'none'");

    // .html forced to application/octet-stream attachment
    const adminToken = await signSession(
      { role: 'admin', username: 'admin', displayName: 'Admin' },
      env
    );
    const htmlRes = await fileGet({
      params: { name: 'evil.html' },
      request: new Request('https://bukty.test/api/files/evil.html', {
        headers: { Cookie: `bukty_session=${adminToken}` },
      }),
      env,
    });
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.headers.get('Content-Type')).toBe('application/octet-stream');
    expect(htmlRes.headers.get('Content-Disposition')).toContain('attachment;');
  });

  it('enforces validation, registration deadline, duplicate check, and server regId on /api/register', async () => {
    const db = createMockDb({
      announcement: { registration_deadline: '2099-12-31T23:59:59+07:00' },
      registrations: [{ id: 1, nik: '3578012345679999', nim: 'NIM999', email: 'dup@mail.com' }],
    });
    const env = { ...baseEnv, DB: db };

    const validPayload = {
      regId: 'CLIENT-FORGED-ID',
      nama: 'Budi Santoso',
      nik: '3578012345670002',
      ttl: 'Malang, 10 Jan 2005',
      gender: 'Laki-laki',
      agama: 'Islam',
      provinsi: 'Jawa Timur',
      alamatDomisili: 'Jl. Soekarno Hatta No. 1',
      alamatKtp: 'Jl. Soekarno Hatta No. 1',
      noHp: '081234567891',
      email: 'budi@ub.ac.id',
      instagram: 'https://instagram.com/budisantoso',
      followSosmed: 'Ya',
      statusMahasiswa: 'Mahasiswa Aktif',
      jenisPt: 'PTN',
      perguruanTinggi: 'Universitas Brawijaya',
      fakultasProdi: 'FILKOM / Teknik Informatika',
      jenjang: 'S1',
      semester: '4',
      nim: '235150200111001',
      ipk: '3.75',
      tahunKelulusan: '2027',
      nominalUkt: '2.400.000',
      statusUkt: 'Sudah Dibayarkan',
      statusYatim: 'Yatim',
      namaOrtu: 'Siti',
      pekerjaanOrtu: 'Pedagang',
      penghasilanOrtu: '1.000.000',
      jumlahTanggungan: '2',
      kondisiPekerjaan: 'Tidak Tetap',
      statusRumah: 'Sewa',
      kondisiKhusus: 'Tidak Ada',
      bersediaProgramSosial: 'Ya',
      bersediaPublikasi: 'Ya',
    };

    // Valid registration ignores client-forged regId and creates BUKTY-2026-*
    const okRes = await registerPost({
      request: new Request('https://bukty.test/api/register', {
        method: 'POST',
        body: JSON.stringify(validPayload),
      }),
      env,
    });
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.regId).toMatch(/^BUKTY-2026-\d{6}$/);

    // Duplicate NIK -> 409
    const dupRes = await registerPost({
      request: new Request('https://bukty.test/api/register', {
        method: 'POST',
        body: JSON.stringify({ ...validPayload, nik: '3578012345679999' }),
      }),
      env,
    });
    expect(dupRes.status).toBe(409);

    // Closed deadline -> 403
    db.state.announcements[0].registration_deadline = '2020-01-01T00:00:00+07:00';
    const closedRes = await registerPost({
      request: new Request('https://bukty.test/api/register', {
        method: 'POST',
        body: JSON.stringify(validPayload),
      }),
      env,
    });
    expect(closedRes.status).toBe(403);
  });
});
