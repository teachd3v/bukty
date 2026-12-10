// Web Crypto Authentication, PBKDF2 Password Hashing, HMAC-SHA256 Sessions & Rate Limiting
// Uses ONLY Web Crypto API (compatible with Cloudflare Workers & Node 22+)

export const SESSION_COOKIE_NAME = 'bukty_session';
export const SESSION_TTL_SECONDS = 86400;
export const PBKDF2_ITERATIONS = 100000; // Cloudflare Workers maximum PBKDF2 iterations

const LOGIN_RATE_LIMIT_MAX_FAILURES = 10;
const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_RATE_LIMIT_MAX_ENTRIES = 2000;

const loginFailuresMap = new Map();

function toBase64Url(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function timingSafeEqual(strA, strB) {
  if (typeof strA !== 'string' || typeof strB !== 'string') return false;
  const enc = new TextEncoder();
  const bytesA = enc.encode(strA);
  const bytesB = enc.encode(strB);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    const a = i < bytesA.length ? bytesA[i] : 0;
    const b = i < bytesB.length ? bytesB[i] : 0;
    diff |= a ^ b;
  }
  return diff === 0;
}

async function derivePbkdf2Bits(password, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

export async function hashPassword(plaintext) {
  const pwd = String(plaintext || '');
  if (!pwd) {
    throw new Error('Kata sandi tidak boleh kosong');
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await derivePbkdf2Bits(pwd, salt, PBKDF2_ITERATIONS);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(derived)}`;
}

export async function verifyPassword(plaintext, stored) {
  if (typeof plaintext !== 'string' || typeof stored !== 'string' || !plaintext || !stored) {
    return { valid: false, needsRehash: false };
  }

  if (stored.startsWith('pbkdf2_sha256$')) {
    const parts = stored.split('$');
    if (parts.length !== 4) {
      return { valid: false, needsRehash: false };
    }
    const iterations = parseInt(parts[1], 10);
    if (!Number.isFinite(iterations) || iterations < 1000 || iterations > PBKDF2_ITERATIONS) {
      return { valid: false, needsRehash: false };
    }
    try {
      const saltBytes = fromBase64Url(parts[2]);
      const expectedHash = parts[3];
      const derived = await derivePbkdf2Bits(plaintext, saltBytes, iterations);
      const actualHash = toBase64Url(derived);
      return {
        valid: timingSafeEqual(actualHash, expectedHash),
        needsRehash: false,
      };
    } catch {
      return { valid: false, needsRehash: false };
    }
  }

  // Legacy plaintext compatibility: constant-time compare and trigger transparent PBKDF2 rehash
  const isLegacyMatch = timingSafeEqual(plaintext, stored);
  return {
    valid: isLegacyMatch,
    needsRehash: isLegacyMatch,
  };
}

export function generateRandomPassword(length = 12) {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}

async function getSigningKey(env) {
  const explicitSecret = env && typeof env.SESSION_SECRET === 'string' ? env.SESSION_SECRET.trim() : '';
  const adminPass = env && typeof env.ADMIN_PASSWORD === 'string' ? env.ADMIN_PASSWORD.trim() : '';

  if (!explicitSecret && !adminPass) {
    throw new Error('Server session secret tidak terkonfigurasi');
  }

  const enc = new TextEncoder();
  let rawKeyBytes;
  if (explicitSecret) {
    rawKeyBytes = await crypto.subtle.digest('SHA-256', enc.encode(`bukty-session-secret:${explicitSecret}`));
  } else {
    rawKeyBytes = await crypto.subtle.digest('SHA-256', enc.encode(`bukty-admin-derived-secret:${adminPass}`));
  }

  return crypto.subtle.importKey(
    'raw',
    rawKeyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signSession(payload, env) {
  const nowSec = Math.floor(Date.now() / 1000);
  const sessionData = {
    role: payload.role,
    username: payload.username,
    displayName: payload.displayName || payload.username,
    iat: nowSec,
    exp: nowSec + (payload.ttlSeconds || SESSION_TTL_SECONDS),
  };

  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(sessionData)));
  const key = await getSigningKey(env);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(sigBuf);
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token, env) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  try {
    const key = await getSigningKey(env);
    const enc = new TextEncoder();
    const expectedSigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
    const expectedSigB64 = toBase64Url(expectedSigBuf);
    if (!timingSafeEqual(sigB64, expectedSigB64)) {
      return null;
    }

    const decodedJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const parsed = JSON.parse(decodedJson);
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !['admin', 'panelist'].includes(parsed.role) ||
      !parsed.username ||
      !Number.isFinite(parsed.exp) ||
      parsed.exp <= nowSec
    ) {
      return null;
    }

    return {
      role: parsed.role,
      username: String(parsed.username),
      displayName: String(parsed.displayName || parsed.username),
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export async function getSessionFromRequest(request, env) {
  const cookieHeader = request?.headers?.get?.('cookie') || '';
  const cookies = parseCookieHeader(cookieHeader);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;
  return verifySessionToken(token, env);
}

export function buildSessionCookie(token, request, maxAge = SESSION_TTL_SECONDS) {
  let isHttps = false;
  try {
    isHttps = new URL(request.url).protocol === 'https:';
  } catch {
    isHttps = false;
  }
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/api; Max-Age=${maxAge}${
    isHttps ? '; Secure' : ''
  }`;
}

export function buildClearSessionCookie(request) {
  return buildSessionCookie('', request, 0);
}

export function getClientIp(request) {
  const cfIp = request?.headers?.get?.('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = request?.headers?.get?.('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim() || 'unknown';
  return 'unknown';
}

function pruneTimestamps(timestamps, now) {
  return timestamps.filter((ts) => now - ts < LOGIN_RATE_LIMIT_WINDOW_MS);
}

export function checkLoginRateLimit(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  const existing = loginFailuresMap.get(key);
  if (!existing) {
    return { allowed: true, retryAfterSec: 0 };
  }
  const fresh = pruneTimestamps(existing, now);
  if (fresh.length === 0) {
    loginFailuresMap.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  loginFailuresMap.set(key, fresh);
  if (fresh.length >= LOGIN_RATE_LIMIT_MAX_FAILURES) {
    const oldest = fresh[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + LOGIN_RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordLoginFailure(ip, now = Date.now()) {
  const key = String(ip || 'unknown');
  if (!loginFailuresMap.has(key) && loginFailuresMap.size >= LOGIN_RATE_LIMIT_MAX_ENTRIES) {
    const oldestKey = loginFailuresMap.keys().next().value;
    if (oldestKey !== undefined) {
      loginFailuresMap.delete(oldestKey);
    }
  }
  const existing = pruneTimestamps(loginFailuresMap.get(key) || [], now);
  existing.push(now);
  loginFailuresMap.set(key, existing);
  const retryAfterSec =
    existing.length >= LOGIN_RATE_LIMIT_MAX_FAILURES
      ? Math.max(1, Math.ceil((existing[0] + LOGIN_RATE_LIMIT_WINDOW_MS - now) / 1000))
      : 0;
  return { count: existing.length, retryAfterSec };
}

export function clearLoginFailures(ip) {
  loginFailuresMap.delete(String(ip || 'unknown'));
}

export function resetRateLimiterForTests() {
  loginFailuresMap.clear();
}
