// Cloudflare Pages Nested Middleware: Enforces server-side authentication & RBAC on /api/admin/*
import { getSessionFromRequest } from '../../lib/auth.js';
import { jsonResponse } from '../../lib/http.js';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = context.request.method.toUpperCase();

  const isAuthEndpoint =
    (pathname === '/api/admin/login' && method === 'POST') ||
    (pathname === '/api/admin/logout' && method === 'POST') ||
    (pathname === '/api/admin/me' && method === 'GET');

  if (!isAuthEndpoint) {
    const session = await getSessionFromRequest(context.request, context.env);
    if (!session) {
      return jsonResponse(
        {
          success: false,
          message: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.',
        },
        401,
        { 'Cache-Control': 'no-store' }
      );
    }

    context.data = context.data || {};
    context.data.session = session;

    if (session.role === 'panelist') {
      const allowedForPanelist =
        pathname === '/api/admin/registrations' && (method === 'GET' || method === 'PATCH');
      if (!allowedForPanelist) {
        return jsonResponse(
          {
            success: false,
            message: 'Akses ditolak. Akun panelis tidak memiliki izin untuk aksi ini.',
          },
          403,
          { 'Cache-Control': 'no-store' }
        );
      }
    }
  }

  const response = await context.next();
  const secured = new Response(response.body, response);
  secured.headers.set('Cache-Control', 'no-store');
  return secured;
}
