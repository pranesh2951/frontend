import axios, { AxiosError, AxiosInstance } from 'axios';
import { useSentinelStore } from '@/stores/sentinelStore';
import { ProviderStatusPayload } from '@/types/sentinel';

/**
 * Shared Axios instance configured dynamically from runtime settings / VITE_API_BASE_URL.
 */
export const apiClient: AxiosInstance = axios.create({
  timeout: 90000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const { settings, operatorToken } = useSentinelStore.getState();
  config.baseURL = settings.apiBaseUrl;
  if (operatorToken) {
    config.headers.Authorization = `Bearer ${operatorToken}`;
  }
  return config;
});

/**
 * Extracts a human-readable error message from an Axios error without leaking secrets.
 */
export function formatApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{ detail?: string; message?: string }>;
    if (axiosErr.response?.data?.detail) {
      return axiosErr.response.data.detail;
    }
    if (axiosErr.response?.data?.message) {
      return axiosErr.response.data.message;
    }
    if (axiosErr.code === 'ECONNABORTED') {
      return 'Backend request timed out';
    }
    if (!axiosErr.response) {
      return 'FastAPI backend unreachable';
    }
    return `HTTP ${axiosErr.response.status}: ${axiosErr.message}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Unexpected API error';
}

/**
 * Executes a live backend request and updates global backend connection state.
 * Rethrows a clean Error on failure so TanStack Query renders error/disconnected states safely.
 */
export async function executeApiRequest<T>(requestFn: () => Promise<T>): Promise<T> {
  const store = useSentinelStore.getState();
  try {
    const result = await requestFn();
    if (store.backendState !== 'connected' || store.lastBackendError !== null) {
      store.setBackendState('connected', null);
    }
    return result;
  } catch (error) {
    const reason = formatApiError(error);
    store.setBackendState('disconnected', reason);
    throw new Error(reason);
  }
}

/**
 * Probes backend `/health` endpoint without mutating page queries.
 */
export async function checkBackendHealth(): Promise<{ ok: boolean; detail: string; latencyMs: number }> {
  const started = performance.now();
  try {
    const baseUrl = useSentinelStore.getState().settings.apiBaseUrl;
    await axios.get(`${baseUrl}/health`, { timeout: 4000 });
    return {
      ok: true,
      detail: 'Connected to FastAPI Sentinel backend',
      latencyMs: Math.round(performance.now() - started),
    };
  } catch (error) {
    return {
      ok: false,
      detail: formatApiError(error),
      latencyMs: Math.round(performance.now() - started),
    };
  }
}

/**
 * Queries `/provider/status` for sanitized AdaptionLabs Neural Engine 2 status.
 */
export async function fetchProviderStatus(refresh = false): Promise<ProviderStatusPayload> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<ProviderStatusPayload>('/provider/status', {
      params: refresh ? { refresh: true } : undefined,
    });
    return res.data;
  });
}

export interface AuthSessionStatus {
  auth_enforced: boolean;
  authenticated: boolean;
  role: string | null;
  actor?: string;
  environment?: string;
}

export async function fetchAuthSession(): Promise<AuthSessionStatus> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<AuthSessionStatus>('/auth/session');
    return res.data;
  });
}

export async function loginOperatorToken(token: string, actorLabel?: string): Promise<AuthSessionStatus> {
  const res = await apiClient.post<AuthSessionStatus>('/auth/login', {
    token,
    actor_label: actorLabel || undefined,
  });
  return res.data;
}
