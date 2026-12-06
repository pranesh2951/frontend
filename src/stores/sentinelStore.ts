import { create } from 'zustand';
import {
  AppNotification,
  BackendConnectionState,
  SentinelSettings,
  SentinelWebSocketEvent,
} from '@/types/sentinel';

const DEFAULT_API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
const DEFAULT_WS_URL =
  import.meta.env.VITE_WS_URL ||
  (DEFAULT_API_BASE.startsWith('/') && typeof window !== 'undefined'
    ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`
    : 'ws://localhost:8000/ws');

const TOKEN_STORAGE_KEY = 'sentinel_operator_token';

function readInitialOperatorToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export interface SentinelStoreState {
  // Backend connection state
  backendState: BackendConnectionState;
  lastBackendError: string | null;
  lastRefreshedAt: string;
  operatorToken: string;

  // Navigation & shell UI
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  globalSearch: string;

  // Notifications from live WebSocket / backend events
  notifications: AppNotification[];

  // WebSocket live status
  wsConnected: boolean;
  wsReconnectAttempt: number;
  wsLastEvent: SentinelWebSocketEvent | null;

  // Persistent user configuration
  settings: SentinelSettings;

  // Actions
  setBackendState: (state: BackendConnectionState, errorMessage?: string | null) => void;
  triggerRefresh: () => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (open: boolean) => void;
  setGlobalSearch: (query: string) => void;
  addNotification: (notification: Omit<AppNotification, 'id' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  setWsStatus: (connected: boolean, reconnectAttempt?: number) => void;
  setWsLastEvent: (event: SentinelWebSocketEvent) => void;
  updateSettings: (partial: Partial<SentinelSettings>) => void;
  setOperatorToken: (token: string) => void;
}

export const useSentinelStore = create<SentinelStoreState>((set) => ({
  backendState: 'connecting',
  lastBackendError: null,
  lastRefreshedAt: new Date().toISOString(),
  operatorToken: readInitialOperatorToken(),

  sidebarCollapsed: false,
  mobileMenuOpen: false,
  globalSearch: '',

  notifications: [],

  wsConnected: false,
  wsReconnectAttempt: 0,
  wsLastEvent: null,

  settings: {
    apiBaseUrl: DEFAULT_API_BASE,
    wsUrl: DEFAULT_WS_URL,
    pollingIntervalMs: 10_000,
    gemmaModelName: 'gemma-4-31b-it',
    modelRuntimeEndpoint: 'https://api.prod.adaptionlabs.ai',
    notificationsEnabled: true,
    criticalAlertsOnly: false,
    autoConnectWebSocket: true,
    metricsRetentionDays: 30,
    logsRetentionDays: 14,
    tracesRetentionDays: 7,
  },

  setBackendState: (backendState, lastBackendError = null) =>
    set({ backendState, lastBackendError }),

  triggerRefresh: () => set({ lastRefreshedAt: new Date().toISOString() }),

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),

  setGlobalSearch: (globalSearch) => set({ globalSearch }),

  addNotification: (notification) =>
    set((state) => ({
      notifications: [
        {
          ...notification,
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          read: false,
        },
        ...state.notifications,
      ].slice(0, 50),
    })),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),

  setWsStatus: (wsConnected, wsReconnectAttempt = 0) =>
    set({ wsConnected, wsReconnectAttempt }),

  setWsLastEvent: (wsLastEvent) => set({ wsLastEvent }),

  updateSettings: (partial) =>
    set((state) => ({
      settings: { ...state.settings, ...partial },
    })),

  setOperatorToken: (token) => {
    const clean = token.trim();
    try {
      if (clean) {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, clean);
      } else {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
    set({ operatorToken: clean });
  },
}));
