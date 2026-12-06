import { QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useSentinelStore } from '@/stores/sentinelStore';
import { SentinelWebSocketEvent, SentinelWebSocketEventType } from '@/types/sentinel';

const HANDLED_EVENT_TYPES: Set<SentinelWebSocketEventType> = new Set([
  'incident.created',
  'incident.updated',
  'telemetry.updated',
  'agent.progress',
  'investigation.started',
  'investigation.completed',
  'root_cause.completed',
  'remediation.proposed',
  'remediation.rejected',
  'recovery.awaiting_approval',
  'recovery.started',
  'recovery.completed',
  'recovery.failed',
  'verification.completed',
  'neural_engine.unavailable',
  'anomaly.detected',
  'monitoring.config_updated',
]);

/**
 * Resilient WebSocket client for Project Sentinel real-time backend events.
 * Uses bounded exponential backoff (1s -> 30s, max 8 attempts) and updates
 * TanStack Query caches + notifications cleanly without crashing if disconnected.
 */
class SentinelWebSocketManager {
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private attempt = 0;
  private readonly maxAttempts = 8;
  private queryClient: QueryClient | null = null;
  private manuallyStopped = false;
  private recentEventKeys: Set<string> = new Set();

  public bindQueryClient(client: QueryClient): void {
    this.queryClient = client;
  }

  public connect(): void {
    const store = useSentinelStore.getState();
    this.manuallyStopped = false;
    this.clearReconnectTimer();

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const wsUrl = store.settings.wsUrl;
    try {
      const ws = new WebSocket(wsUrl);
      this.socket = ws;

      ws.onopen = () => {
        this.attempt = 0;
        useSentinelStore.getState().setWsStatus(true, 0);
        useSentinelStore.getState().setBackendState('connected', null);
      };

      ws.onmessage = (msg) => {
        this.handleMessage(msg.data);
      };

      ws.onerror = () => {
        useSentinelStore.getState().setWsStatus(false, this.attempt);
      };

      ws.onclose = () => {
        this.socket = null;
        useSentinelStore.getState().setWsStatus(false, this.attempt);
        if (!this.manuallyStopped) {
          this.scheduleReconnect();
        }
      };
    } catch {
      useSentinelStore.getState().setWsStatus(false, this.attempt);
      if (!this.manuallyStopped) {
        this.scheduleReconnect();
      }
    }
  }

  public disconnect(): void {
    this.manuallyStopped = true;
    this.attempt = 0;
    this.clearReconnectTimer();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    useSentinelStore.getState().setWsStatus(false, 0);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.attempt >= this.maxAttempts) {
      return;
    }
    this.attempt += 1;
    const delayMs = Math.min(30_000, 1000 * Math.pow(2, this.attempt - 1));
    useSentinelStore.getState().setWsStatus(false, this.attempt);

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delayMs);
  }

  private handleMessage(rawData: unknown): void {
    if (typeof rawData !== 'string') return;
    try {
      const parsed = JSON.parse(rawData) as SentinelWebSocketEvent;
      if (!parsed || !HANDLED_EVENT_TYPES.has(parsed.type)) return;

      const dedupKey = `${parsed.type}|${parsed.timestamp}|${JSON.stringify(parsed.payload ?? {}).slice(0, 120)}`;
      if (this.recentEventKeys.has(dedupKey)) return;
      this.recentEventKeys.add(dedupKey);
      if (this.recentEventKeys.size > 200) {
        this.recentEventKeys.clear();
      }

      const store = useSentinelStore.getState();
      store.setWsLastEvent(parsed);

      if (parsed.type === 'incident.created') {
        store.addNotification({
          title: 'New Incident Detected',
          message: 'Monitoring & Symbolic Engine opened or updated an incident.',
          severity: 'critical',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/incidents',
        });
        if (store.settings.notificationsEnabled) {
          toast.error('New incident detected by Sentinel backend');
        }
      } else if (parsed.type === 'anomaly.detected') {
        store.addNotification({
          title: 'Anomaly Detected',
          message: 'Custom Monitoring Engine flagged abnormal service telemetry.',
          severity: 'warning',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/',
        });
      } else if (parsed.type === 'monitoring.config_updated') {
        store.addNotification({
          title: 'Monitoring Config Updated',
          message: 'Detection thresholds or windows updated cleanly.',
          severity: 'info',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/settings',
        });
      } else if (parsed.type === 'recovery.completed' || parsed.type === 'verification.completed') {
        store.addNotification({
          title: `Event: ${parsed.type}`,
          message: 'Recovery workflow state updated from backend.',
          severity: 'success',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/recovery',
        });
      } else if (parsed.type === 'recovery.awaiting_approval') {
        store.addNotification({
          title: 'Approval Required',
          message: 'A staged remediation action awaits operator authorization.',
          severity: 'warning',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/recovery',
        });
      } else if (parsed.type === 'remediation.rejected' || parsed.type === 'recovery.failed') {
        store.addNotification({
          title: parsed.type === 'remediation.rejected' ? 'Remediation Blocked' : 'Recovery Failed',
          message: 'Backend rejected or failed recovery; review escalation.',
          severity: 'critical',
          timestamp: parsed.timestamp || new Date().toISOString(),
          route: '/recovery',
        });
      }

      if (this.queryClient) {
        void this.queryClient.invalidateQueries();
      }
    } catch {
      // Ignore malformed frames safely
    }
  }
}

export const sentinelWs = new SentinelWebSocketManager();
