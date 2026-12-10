// Centralized Frontend API Client with HttpOnly cookie credentials, timeouts & typed ApiError

export class ApiError extends Error {
  constructor(message, status = 500, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(
  url,
  { method = 'GET', body, headers = {}, timeoutMs = 15000, cache = 'no-store' } = {}
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = { ...headers };
  let requestBody = body;

  if (body !== undefined && !isFormData && typeof body !== 'string') {
    requestHeaders['Content-Type'] = requestHeaders['Content-Type'] || 'application/json';
    requestBody = JSON.stringify(body);
  }

  try {
    const res = await fetch(url, {
      method,
      headers: requestHeaders,
      body: requestBody,
      credentials: 'same-origin',
      cache,
      signal: controller.signal,
    });

    const rawText = await res.text();
    let json = null;
    if (rawText) {
      try {
        json = JSON.parse(rawText);
      } catch {
        json = null;
      }
    }

    if (!res.ok || (json && json.success === false)) {
      const msg =
        json?.message ||
        (res.status === 401
          ? 'Sesi tidak valid atau telah berakhir. Silakan login kembali.'
          : res.status === 403
          ? 'Anda tidak memiliki izin untuk melakukan aksi ini.'
          : `Permintaan gagal (HTTP ${res.status}).`);
      throw new ApiError(msg, res.status, json);
    }

    return json ?? { success: true };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new ApiError('Koneksi ke server melebihi batas waktu. Silakan coba kembali.', 408);
    }
    throw new ApiError('Gagal terhubung ke server. Periksa koneksi internet Anda.', 0);
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v) !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const authApi = {
  me: () => apiRequest('/api/admin/me'),
  login: ({ accountType, username, password }) =>
    apiRequest('/api/admin/login', {
      method: 'POST',
      body: { accountType, username, password },
    }),
  logout: () => apiRequest('/api/admin/logout', { method: 'POST' }),
  listPublicPanelists: () => apiRequest('/api/panelists-public'),
};

export const registrationsApi = {
  submit: (data) =>
    apiRequest('/api/register', {
      method: 'POST',
      body: data,
      timeoutMs: 25000,
    }),
  list: (params = {}) => apiRequest(`/api/admin/registrations${buildQuery(params)}`),
  update: (payload) =>
    apiRequest('/api/admin/registrations', {
      method: 'PATCH',
      body: payload,
    }),
  remove: (ids) =>
    apiRequest('/api/admin/registrations', {
      method: 'DELETE',
      body: { ids },
    }),
  syncSheets: () =>
    apiRequest('/api/admin/registrations', {
      method: 'POST',
      timeoutMs: 30000,
    }),
  recoverFiles: (apply = true) =>
    apiRequest('/api/admin/recover-files', {
      method: apply ? 'POST' : 'GET',
      timeoutMs: 30000,
    }),
};

export const panelistsApi = {
  list: () => apiRequest('/api/admin/panelists'),
  update: (payload) =>
    apiRequest('/api/admin/panelists', {
      method: 'PATCH',
      body: payload,
    }),
  create: (payload) =>
    apiRequest('/api/admin/panelists', {
      method: 'POST',
      body: { action: 'create_panelist', ...payload },
    }),
  assignSchedule: (entries) =>
    apiRequest('/api/admin/panelists', {
      method: 'POST',
      body: entries ? { action: 'assign_schedule', entries } : { action: 'assign_schedule' },
      timeoutMs: 30000,
    }),
  updateBlock: (payload) =>
    apiRequest('/api/admin/panelists', {
      method: 'POST',
      body: { action: 'update_block_panelists', ...payload },
    }),
  updateCandidateSchedule: (payload) =>
    apiRequest('/api/admin/panelists', {
      method: 'POST',
      body: { action: 'update_candidate_schedule', ...payload },
    }),
};

export const announcementApi = {
  getPublic: () => apiRequest('/api/announcement', { cache: 'default' }),
  getAdmin: () => apiRequest('/api/admin/announcement'),
  save: (payload) =>
    apiRequest('/api/admin/announcement', {
      method: 'POST',
      body: payload,
    }),
  deleteFile: (fileKey) =>
    apiRequest('/api/admin/announcement', {
      method: 'DELETE',
      body: { fileKey },
    }),
};

export const pantukhirApi = {
  list: (params = {}) => apiRequest(`/api/pantukhir${buildQuery(params)}`),
};

export const presetsApi = {
  getAll: () => apiRequest('/api/admin/presets'),
};

export const kampusApi = {
  search: (q, province) => apiRequest(`/api/kampus${buildQuery({ q, province })}`, { cache: 'default' }),
};

export const uploadApi = {
  uploadFile: (file, scope = 'applicant') => {
    const fd = new FormData();
    fd.append('scope', scope);
    fd.append('file', file);
    return apiRequest(`/api/upload${buildQuery({ scope })}`, {
      method: 'POST',
      body: fd,
      timeoutMs: 60000,
    });
  },
};
