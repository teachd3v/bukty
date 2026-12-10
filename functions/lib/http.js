// Structured JSON HTTP Response & Logging Utilities for Cloudflare Pages Functions

const SENSITIVE_KEY_PATTERN = /(password|token|cookie|secret|authorization|nik|rekening)/i;

function sanitizeLogMeta(meta) {
  if (!meta || typeof meta !== 'object') return {};
  const cleaned = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      cleaned[key] = '[REDACTED]';
    } else if (value instanceof Error) {
      cleaned[key] = value.message;
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

export function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

export function logInfo(event, meta = {}) {
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'info',
      event,
      ...sanitizeLogMeta(meta),
    })
  );
}

export function logError(event, err = null, meta = {}) {
  console.warn(
    JSON.stringify({
      ts: new Date().toISOString(),
      level: 'error',
      event,
      error: err ? (err instanceof Error ? err.message : String(err)) : undefined,
      ...sanitizeLogMeta(meta),
    })
  );
}

export function errorResponse(status, publicMessage, err = null, context = {}, extraHeaders = {}) {
  if (err || status >= 500) {
    logError(context?.event || 'api_error', err, { status, ...context });
  }
  return jsonResponse(
    {
      success: false,
      message: publicMessage,
    },
    status,
    extraHeaders
  );
}
