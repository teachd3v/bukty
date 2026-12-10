// Frontend Error & Exception Monitoring Service (Sentry with graceful no-DSN fallback)

let sentryClient = null;
let initStarted = false;

export function initMonitoring() {
  if (initStarted || typeof window === 'undefined') return;
  initStarted = true;

  const dsn = import.meta.env?.VITE_SENTRY_DSN;
  if (!dsn || !String(dsn).trim()) return;

  import('@sentry/browser')
    .then((Sentry) => {
      Sentry.init({
        dsn: String(dsn).trim(),
        environment: import.meta.env.MODE || 'production',
        tracesSampleRate: 0.1,
      });
      sentryClient = Sentry;
    })
    .catch(() => {
      // Monitoring init failure must never break application startup
    });
}

export function captureException(error, context = {}) {
  if (sentryClient) {
    sentryClient.captureException(error, { extra: context });
  } else if (import.meta.env?.DEV) {
    console.warn('[monitoring]', error, context);
  }
}

export function captureMessage(message, level = 'info') {
  if (sentryClient) {
    sentryClient.captureMessage(message, level);
  } else if (import.meta.env?.DEV) {
    console.warn(`[monitoring:${level}]`, message);
  }
}
