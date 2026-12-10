// Cloudflare Pages Function: GET /api/admin/me
import { getSessionFromRequest } from '../../lib/auth.js';
import { jsonResponse } from '../../lib/http.js';

export async function onRequestGet({ request, env }) {
  const session = await getSessionFromRequest(request, env);
  if (!session) {
    return jsonResponse(
      { success: true, authenticated: false, session: null },
      200,
      { 'Cache-Control': 'no-store' }
    );
  }

  return jsonResponse(
    {
      success: true,
      authenticated: true,
      session: {
        role: session.role,
        username: session.username,
        displayName: session.displayName,
        exp: session.exp,
      },
    },
    200,
    { 'Cache-Control': 'no-store' }
  );
}
