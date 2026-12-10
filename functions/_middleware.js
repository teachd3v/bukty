// Cloudflare Pages Middleware: SEO canonical host protection & global security headers
export async function onRequest(context) {
  const url = new URL(context.request.url);

  // Serve Google Search Console HTML verification directly with HTTP 200
  // (bypasses Cloudflare Pages automatic .html -> extensionless 308 redirect)
  if (url.pathname === '/google3ec65194025fa7bb.html') {
    return new Response('google-site-verification: google3ec65194025fa7bb.html', {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const response = await context.next();
  const newResponse = new Response(response.body, response);

  // Prevent duplicate indexing on Cloudflare *.pages.dev preview/default hostnames
  // and keep admin/API routes out of search engine indexes
  if (
    url.hostname.endsWith('.pages.dev') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/api/')
  ) {
    newResponse.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  // Global security headers
  newResponse.headers.set('X-Content-Type-Options', 'nosniff');
  if (!newResponse.headers.has('X-Frame-Options')) {
    newResponse.headers.set('X-Frame-Options', 'SAMEORIGIN');
  }
  newResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  newResponse.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (url.protocol === 'https:') {
    newResponse.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  if (
    !url.pathname.startsWith('/api/files/') &&
    !newResponse.headers.has('Content-Security-Policy')
  ) {
    newResponse.headers.set(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob:",
        "connect-src 'self' https://*.ingest.sentry.io https://*.ingest.us.sentry.io",
        "frame-src 'self' blob:",
        "frame-ancestors 'self'",
        "object-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    );
  }

  return newResponse;
}
