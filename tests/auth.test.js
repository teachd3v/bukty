import { describe, it, expect, beforeEach } from 'vitest';
import {
  PBKDF2_ITERATIONS,
  buildClearSessionCookie,
  buildSessionCookie,
  checkLoginRateLimit,
  clearLoginFailures,
  hashPassword,
  parseCookieHeader,
  recordLoginFailure,
  resetRateLimiterForTests,
  signSession,
  timingSafeEqual,
  verifyPassword,
  verifySessionToken,
} from '../functions/lib/auth.js';

describe('functions/lib/auth', () => {
  beforeEach(() => {
    resetRateLimiterForTests();
  });

  it('compares strings in constant time', () => {
    expect(timingSafeEqual('secret-123', 'secret-123')).toBe(true);
    expect(timingSafeEqual('secret-123', 'secret-124')).toBe(false);
    expect(timingSafeEqual('short', 'much-longer')).toBe(false);
    expect(timingSafeEqual(null, 'abc')).toBe(false);
  });

  it('hashes and verifies PBKDF2-SHA256 passwords and flags legacy plaintext for rehash', async () => {
    const hashed = await hashPassword('SandiKuat#2026');
    expect(hashed.startsWith(`pbkdf2_sha256$${PBKDF2_ITERATIONS}$`)).toBe(true);

    const good = await verifyPassword('SandiKuat#2026', hashed);
    expect(good).toEqual({ valid: true, needsRehash: false });

    const bad = await verifyPassword('SandiSalah', hashed);
    expect(bad).toEqual({ valid: false, needsRehash: false });

    // Transparent legacy plaintext migration path
    const legacyMatch = await verifyPassword('old-plain-pass', 'old-plain-pass');
    expect(legacyMatch).toEqual({ valid: true, needsRehash: true });

    const legacyWrong = await verifyPassword('wrong', 'old-plain-pass');
    expect(legacyWrong).toEqual({ valid: false, needsRehash: false });
  });

  it('signs, verifies, and rejects tampered or expired HMAC session tokens', async () => {
    const env = {
      SESSION_SECRET: 'super-secret-signing-key-2026',
      ADMIN_PASSWORD: 'admin-password-strong',
    };

    const token = await signSession(
      { role: 'admin', username: 'admin', displayName: 'Admin Utama' },
      env
    );
    const verified = await verifySessionToken(token, env);
    expect(verified?.role).toBe('admin');
    expect(verified?.username).toBe('admin');

    // Tampered token must fail
    const [payloadB64, sigB64] = token.split('.');
    const tampered = `${payloadB64}.${sigB64.slice(0, -1)}${sigB64.endsWith('A') ? 'B' : 'A'}`;
    expect(await verifySessionToken(tampered, env)).toBeNull();

    // Expired token must fail
    const expired = await signSession(
      { role: 'panelist', username: 'panelis1', displayName: 'Panelis 1', ttlSeconds: -5 },
      env
    );
    expect(await verifySessionToken(expired, env)).toBeNull();

    // Wrong secret must fail
    expect(await verifySessionToken(token, { SESSION_SECRET: 'different-secret' })).toBeNull();
  });

  it('builds secure HttpOnly session cookies and parses headers accurately', () => {
    const httpsReq = new Request('https://bukty.greatedunesia.id/api/admin/login');
    const cookieHttps = buildSessionCookie('tok.val', httpsReq, 3600);
    expect(cookieHttps).toContain('bukty_session=tok.val');
    expect(cookieHttps).toContain('HttpOnly');
    expect(cookieHttps).toContain('SameSite=Strict');
    expect(cookieHttps).toContain('Path=/api');
    expect(cookieHttps).toContain('Max-Age=3600');
    expect(cookieHttps).toContain('; Secure');

    const httpReq = new Request('http://localhost:8788/api/admin/login');
    const cookieHttp = buildSessionCookie('tok.val', httpReq, 3600);
    expect(cookieHttp).not.toContain('; Secure');

    const clearCookie = buildClearSessionCookie(httpsReq);
    expect(clearCookie).toContain('Max-Age=0');

    const parsed = parseCookieHeader('foo=bar; bukty_session=abc%2E123; theme=dark');
    expect(parsed.bukty_session).toBe('abc.123');
    expect(parsed.foo).toBe('bar');
  });

  it('enforces sliding-window login rate limiting after 10 failures', () => {
    const ip = '203.0.113.10';
    const baseTime = 1_700_000_000_000;

    for (let i = 0; i < 9; i++) {
      const check = checkLoginRateLimit(ip, baseTime + i * 1000);
      expect(check.allowed).toBe(true);
      recordLoginFailure(ip, baseTime + i * 1000);
    }

    // 10th failure triggers block
    recordLoginFailure(ip, baseTime + 9000);
    const blocked = checkLoginRateLimit(ip, baseTime + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);

    // Different IP stays allowed
    expect(checkLoginRateLimit('203.0.113.99', baseTime + 10_000).allowed).toBe(true);

    // Window expires after 15 minutes
    const afterWindow = checkLoginRateLimit(ip, baseTime + 16 * 60 * 1000);
    expect(afterWindow.allowed).toBe(true);

    // Manual clear restores immediately
    recordLoginFailure(ip, baseTime + 20_000);
    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip, baseTime + 21_000).allowed).toBe(true);
  });
});
