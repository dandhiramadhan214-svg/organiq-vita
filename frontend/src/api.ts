import type {
  ActivityLog,
  AiPredictPayload,
  AiPredictResult,
  AuthSession,
  AuthUser,
  Block,
  BlockPayload,
  CompostPile,
  CompostReading,
  EfficiencyData,
  LogPayload,
  OverviewData,
  ReadingPayload,
  ReportData,
  SensorReading,
} from './types';

const STORAGE_KEY = 'organiq_vita_auth_v1';

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed?.token && parsed?.user?.email) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: AuthSession): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession(): void {
  localStorage.removeItem(STORAGE_KEY);
}

function authHeader(): Record<string, string> {
  const s = getStoredSession();
  return s?.token ? { Authorization: `Bearer ${s.token}` } : {};
}

async function request<T>(url: string, options?: RequestInit, skipAuthRedirect = false): Promise<T> {
  const res = await fetch(url, {
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...authHeader(),
      ...options?.headers,
    },
    ...options,
  });

  if (res.status === 401 && !skipAuthRedirect) {
    clearStoredSession();
    unauthorizedHandler?.();
  }

  if (!res.ok) {
    let msg = `Permintaan gagal (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = String(err.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<AuthSession>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      true,
    ),
  me: () => request<{ user: AuthUser }>('/api/auth/me'),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, true),
  downloadFile: async (url: string, filename: string): Promise<void> => {
    const res = await fetch(url, { headers: authHeader() });
    if (res.status === 401) {
      clearStoredSession();
      unauthorizedHandler?.();
      throw new Error('Sesi telah berakhir. Silakan masuk kembali.');
    }
    if (!res.ok) {
      throw new Error(`Gagal mengunduh file (${res.status})`);
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  },

  overview: () => request<OverviewData>('/api/overview'),
  blocks: () => request<Block[]>('/api/blocks'),
  createBlock: (payload: BlockPayload) =>
    request<Block>('/api/blocks', { method: 'POST', body: JSON.stringify(payload) }),
  updateBlock: (id: number, payload: Partial<BlockPayload>) =>
    request<Block>(`/api/blocks/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBlock: (id: number) =>
    request<{ deleted: boolean }>(`/api/blocks/${id}`, { method: 'DELETE' }),
  blockReadings: (id: number, days = 14) =>
    request<SensorReading[]>(`/api/blocks/${id}/readings?days=${days}`),
  addReading: (id: number, payload: ReadingPayload) =>
    request<Block>(`/api/blocks/${id}/readings`, { method: 'POST', body: JSON.stringify(payload) }),
  simulateSensors: () =>
    request<{ updated_blocks: number; recorded_at: string; batch_latency_ms: number }>(
      '/api/sensors/simulate',
      { method: 'POST' },
    ),
  importReadingsCsv: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<{ processed: number; errors: string[] }>('/api/readings/import-csv', {
      method: 'POST',
      body: fd,
    });
  },
  compost: () => request<CompostPile[]>('/api/compost'),
  createCompost: (payload: {
    code: string;
    materials: string;
    started_on: string;
    volume_m3: number;
    core_temp: number;
    moisture: number;
    cn_ratio: number;
  }) => request<CompostPile>('/api/compost', { method: 'POST', body: JSON.stringify(payload) }),
  compostReadings: (id: number) => request<CompostReading[]>(`/api/compost/${id}/readings`),
  addCompostReading: (
    id: number,
    payload: { recorded_on?: string; core_temp: number; moisture: number; turned: boolean },
  ) =>
    request<CompostPile>(`/api/compost/${id}/readings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logs: (params?: { month?: string; block_id?: string; type?: string }) => {
    const qs = new URLSearchParams();
    if (params?.month) qs.set('month', params.month);
    if (params?.block_id) qs.set('block_id', params.block_id);
    if (params?.type && params.type !== 'Semua') qs.set('type', params.type);
    const q = qs.toString();
    return request<ActivityLog[]>(`/api/logs${q ? `?${q}` : ''}`);
  },
  checkCompliance: (type: string, name: string) => {
    const qs = new URLSearchParams({ type, name });
    return request<{ status: string; reason: string }>(`/api/logs/check?${qs.toString()}`);
  },
  createLog: (payload: LogPayload) =>
    request<ActivityLog>('/api/logs', { method: 'POST', body: JSON.stringify(payload) }),
  updateLog: (id: number, payload: Partial<LogPayload>) =>
    request<ActivityLog>(`/api/logs/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteLog: (id: number) =>
    request<{ deleted: boolean }>(`/api/logs/${id}`, { method: 'DELETE' }),
  report: (month?: string) =>
    request<ReportData>(`/api/report${month ? `?month=${month}` : ''}`),
  efficiency: () => request<EfficiencyData>('/api/efficiency'),
  predictAi: (payload: AiPredictPayload) =>
    request<AiPredictResult>('/api/ai/predict', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
