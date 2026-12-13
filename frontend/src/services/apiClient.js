const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = isFormData
    ? options.headers || {}
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (networkErr) {
    throw new ApiError(
      `Unable to reach SignBridge API at ${API_BASE_URL}. Please ensure FastAPI is running.`,
      0,
      networkErr?.message
    );
  }

  if (response.status === 204) return null;

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    const msg =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d) => d.msg).join('; ')
          : `Request failed with status ${response.status}`;
    throw new ApiError(msg, response.status, data);
  }

  return data;
}

export const apiClient = {
  baseUrl: API_BASE_URL,
  getHealth: () => request('/health'),
  getModelInfo: () => request('/api/v1/model-info'),
  getSigns: () => request('/api/v1/signs'),
  getAnalytics: () => request('/api/v1/analytics'),
  getSessions: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.source) query.set('source', params.source);
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request(`/api/v1/sessions${qs ? `?${qs}` : ''}`);
  },
  createSession: (payload) =>
    request('/api/v1/sessions', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSession: (id) =>
    request(`/api/v1/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  predictImage: (file, threshold = null) => {
    const formData = new FormData();
    formData.append('file', file);
    const qs = threshold != null ? `?threshold=${encodeURIComponent(threshold)}` : '';
    return request(`/api/v1/predict${qs}`, { method: 'POST', body: formData });
  },
};
