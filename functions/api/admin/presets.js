// Cloudflare Pages Function: GET /api/admin/presets (Admin Only)
import { getSessionFromRequest } from '../../lib/auth.js';
import { errorResponse, jsonResponse } from '../../lib/http.js';
import { PANTUKHIR_RECIPIENTS_PRESET } from '../../lib/presets/pantukhirRecipients.js';
import {
  DEFAULT_INTERVIEW_BLOCKS,
  INTERVIEW_SCHEDULE_PRESET,
} from '../../lib/presets/interviewSchedule.js';

export async function onRequestGet({ request, env, data }) {
  try {
    const session = data?.session || (await getSessionFromRequest(request, env));
    if (!session) {
      return jsonResponse({ success: false, message: 'Sesi tidak valid.' }, 401, {
        'Cache-Control': 'no-store',
      });
    }
    if (session.role !== 'admin') {
      return jsonResponse({ success: false, message: 'Akses ditolak.' }, 403, {
        'Cache-Control': 'no-store',
      });
    }

    return jsonResponse(
      {
        success: true,
        data: {
          pantukhir: PANTUKHIR_RECIPIENTS_PRESET,
          schedule: INTERVIEW_SCHEDULE_PRESET,
          blocks: DEFAULT_INTERVIEW_BLOCKS,
        },
      },
      200,
      { 'Cache-Control': 'no-store' }
    );
  } catch (err) {
    return errorResponse(500, 'Gagal memuat data preset panitia.', err, {
      event: 'admin_presets_error',
    });
  }
}
