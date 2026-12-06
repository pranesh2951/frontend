import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  Cpu,
  Database,
  PlugZap,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AuthSessionStatus,
  checkBackendHealth,
  fetchAuthSession,
  fetchProviderStatus,
  loginOperatorToken,
} from '@/api/client';
import {
  useMonitoringConfigMutations,
  useMonitoringConfigQuery,
} from '@/hooks/useSentinelData';
import { SectionCard } from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { sentinelWs } from '@/services/websocket';
import { useSentinelStore } from '@/stores/sentinelStore';
import { ProviderStatusPayload } from '@/types/sentinel';

export const SettingsPage: React.FC = () => {
  const settings = useSentinelStore((s) => s.settings);
  const updateSettings = useSentinelStore((s) => s.updateSettings);
  const operatorToken = useSentinelStore((s) => s.operatorToken);
  const setOperatorToken = useSentinelStore((s) => s.setOperatorToken);
  const backendState = useSentinelStore((s) => s.backendState);
  const setBackendState = useSentinelStore((s) => s.setBackendState);
  const wsConnected = useSentinelStore((s) => s.wsConnected);
  const wsReconnectAttempt = useSentinelStore((s) => s.wsReconnectAttempt);

  const [apiBaseUrl, setApiBaseUrl] = useState(settings.apiBaseUrl);
  const [wsUrl, setWsUrl] = useState(settings.wsUrl);
  const [pollingIntervalMs, setPollingIntervalMs] = useState(settings.pollingIntervalMs);
  const [testingHealth, setTestingHealth] = useState(false);
  const [healthMessage, setHealthMessage] = useState<string | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderStatusPayload | null>(null);
  const [probingProvider, setProbingProvider] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSessionStatus | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [actorLabel, setActorLabel] = useState('operator@sentinel');

  const monConfigQuery = useMonitoringConfigQuery();
  const { updateConfigMutation, registerServiceMutation } = useMonitoringConfigMutations();
  const [monApiKey, setMonApiKey] = useState('');
  const [windowSec, setWindowSec] = useState(300);
  const [collectSec, setCollectSec] = useState(15);
  const [latWarnMs, setLatWarnMs] = useState(500);
  const [errWarnPct, setErrWarnPct] = useState(2.0);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcDeps, setNewSvcDeps] = useState('');

  useEffect(() => {
    if (monConfigQuery.data) {
      setWindowSec(monConfigQuery.data.window_seconds);
      setCollectSec(monConfigQuery.data.collection_interval_seconds);
      setLatWarnMs(monConfigQuery.data.latency_warning_ms);
      setErrWarnPct(monConfigQuery.data.error_rate_warning_pct);
    }
  }, [monConfigQuery.data]);

  const loadProviderStatus = async (refresh = false) => {
    setProbingProvider(true);
    try {
      const data = await fetchProviderStatus(refresh);
      setProviderStatus(data);
      if (refresh) {
        if (data.healthy) {
          toast.success(`AdaptionLabs reachable (${data.model_id})`);
        } else {
          toast.warning(data.last_error || 'AdaptionLabs key not configured or unreachable');
        }
      }
    } catch {
      setProviderStatus(null);
    } finally {
      setProbingProvider(false);
    }
  };

  useEffect(() => {
    void loadProviderStatus(false);
    void fetchAuthSession().then(setAuthSession).catch(() => undefined);
  }, []);

  const handleSaveEndpoints = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      apiBaseUrl: apiBaseUrl.trim(),
      wsUrl: wsUrl.trim(),
      pollingIntervalMs: Number(pollingIntervalMs) || 10_000,
    });
    toast.success('API & WebSocket endpoints updated');
  };

  const handleTestBackend = async () => {
    setTestingHealth(true);
    updateSettings({ apiBaseUrl: apiBaseUrl.trim() });
    const res = await checkBackendHealth();
    setTestingHealth(false);
    setHealthMessage(`${res.detail} (${res.latencyMs}ms)`);
    if (res.ok) {
      setBackendState('connected', null);
      toast.success(`Backend healthy (${res.latencyMs}ms)`);
    } else {
      setBackendState('disconnected', res.detail);
      toast.error(`Backend probe failed: ${res.detail}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title="FastAPI Backend Configuration"
          subtitle="Configure REST telemetry and orchestration endpoint"
          rightSlot={
            <StatusBadge variant={backendState === 'connected' ? 'healthy' : 'critical'}>
              {backendState === 'connected' ? 'ONLINE' : 'OFFLINE'}
            </StatusBadge>
          }
        >
          <form onSubmit={handleSaveEndpoints} className="space-y-4">
            <div>
              <label htmlFor="api-base-url" className="block text-xs font-medium text-sentinel-muted">
                Backend API Base URL (VITE_API_BASE_URL)
              </label>
              <input
                id="api-base-url"
                type="url"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-2 font-mono text-xs text-sentinel-text focus:border-cyan-500/60 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="polling-interval" className="block text-xs font-medium text-sentinel-muted">
                Telemetry Polling Interval (ms)
              </label>
              <input
                id="polling-interval"
                type="number"
                min={2000}
                step={1000}
                value={pollingIntervalMs}
                onChange={(e) => setPollingIntervalMs(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-2 font-mono text-xs text-sentinel-text focus:border-cyan-500/60 focus:outline-none"
              />
            </div>

            {healthMessage && (
              <p className="rounded border border-sentinel-border bg-sentinel-bg/80 px-3 py-2 font-mono text-[11px] text-sentinel-text">
                Last Health Probe: {healthMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Save className="h-3.5 w-3.5" />
                Save Configuration
              </button>
              <button
                type="button"
                onClick={handleTestBackend}
                disabled={testingHealth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sentinel-border bg-sentinel-elevated px-3.5 py-2 text-xs font-medium text-sentinel-text hover:border-sentinel-borderStrong disabled:opacity-50"
              >
                <PlugZap className="h-3.5 w-3.5 text-cyan-300" />
                {testingHealth ? 'Probing /health...' : 'Test Backend Connection'}
              </button>
            </div>
          </form>

          <div className="mt-5 border-t border-sentinel-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-sentinel-text">Operator Control-Plane Session</span>
              <StatusBadge variant={authSession?.authenticated ? 'healthy' : 'degraded'}>
                {authSession
                  ? `${authSession.authenticated ? 'AUTHENTICATED' : 'LOCKED'} (${authSession.role ?? 'none'})`
                  : 'CHECKING'}
              </StatusBadge>
            </div>
            <p className="mt-1 text-[11px] text-sentinel-subtle">
              {authSession?.auth_enforced
                ? 'Production token enforcement is active. Authenticate with an operator token to approve/execute actions.'
                : 'Open dev mode active; supply an operator token when backend token enforcement is enabled.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Paste operator or viewer token (stored in sessionStorage only)"
                className="min-w-[220px] flex-1 rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-xs text-sentinel-text focus:border-cyan-500/60 focus:outline-none"
              />
              <input
                type="text"
                value={actorLabel}
                onChange={(e) => setActorLabel(e.target.value)}
                placeholder="operator@sentinel"
                className="w-40 rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-xs text-sentinel-text"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    const session = await loginOperatorToken(tokenInput, actorLabel);
                    setOperatorToken(tokenInput);
                    setAuthSession(session);
                    setTokenInput('');
                    toast.success(`Authenticated as ${session.role} (${session.actor || actorLabel})`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Invalid operator token');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Sign In
              </button>
              {operatorToken && (
                <button
                  type="button"
                  onClick={() => {
                    setOperatorToken('');
                    void fetchAuthSession().then(setAuthSession).catch(() => undefined);
                    toast.info('Operator token cleared from session');
                  }}
                  className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-3 py-1.5 text-xs text-sentinel-muted hover:text-sentinel-text"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="WebSocket Event Stream Configuration"
          subtitle="Real-time incident, agent.progress, and recovery events"
          rightSlot={
            <StatusBadge variant={wsConnected ? 'healthy' : 'neutral'}>
              {wsConnected ? (
                <>
                  <Wifi className="h-3 w-3" /> CONNECTED
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" /> DISCONNECTED
                </>
              )}
            </StatusBadge>
          }
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="ws-url" className="block text-xs font-medium text-sentinel-muted">
                WebSocket Endpoint (VITE_WS_URL)
              </label>
              <input
                id="ws-url"
                type="text"
                value={wsUrl}
                onChange={(e) => setWsUrl(e.target.value)}
                className="mt-1 w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-2 font-mono text-xs text-sentinel-text focus:border-cyan-500/60 focus:outline-none"
              />
            </div>

            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-sentinel-muted">Reconnect Strategy</span>
                <span className="font-mono text-sentinel-text">Bounded Backoff (max 8 attempts)</span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-sentinel-muted">Current Retry Counter</span>
                <span className="font-mono text-sentinel-text">{wsReconnectAttempt}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  updateSettings({ wsUrl: wsUrl.trim(), autoConnectWebSocket: true });
                  sentinelWs.connect();
                  toast.info(`Connecting WebSocket to ${wsUrl.trim()}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
              >
                <Wifi className="h-3.5 w-3.5" />
                Connect WebSocket
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ autoConnectWebSocket: false });
                  sentinelWs.disconnect();
                  toast.info('WebSocket disconnected');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sentinel-border bg-sentinel-elevated px-3 py-1.5 text-xs font-medium text-sentinel-muted hover:text-sentinel-text"
              >
                <WifiOff className="h-3.5 w-3.5" />
                Disconnect
              </button>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard
          title="Neural Engine 2 (AdaptionLabs)"
          subtitle="Hosted Gemma configuration & safety posture (no secrets exposed)"
          rightSlot={
            <button
              type="button"
              onClick={() => void loadProviderStatus(true)}
              disabled={probingProvider}
              className="inline-flex items-center gap-1 rounded border border-sentinel-border bg-sentinel-bg px-2 py-1 text-[10px] font-medium text-sentinel-text hover:border-cyan-500/40 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${probingProvider ? 'animate-spin' : ''}`} />
              Probe Live
            </button>
          }
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Cpu className="h-3.5 w-3.5 text-violet-400" /> Active Model
              </dt>
              <dd className="font-mono text-sentinel-text">
                {providerStatus?.model_id ?? settings.gemmaModelName}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Server className="h-3.5 w-3.5 text-cyan-400" /> Inference Endpoint
              </dt>
              <dd className="truncate font-mono text-sentinel-text">
                {providerStatus?.base_url ?? settings.modelRuntimeEndpoint}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Activity className="h-3.5 w-3.5 text-emerald-400" /> Provider State
              </dt>
              <dd>
                {providerStatus ? (
                  <StatusBadge
                    variant={
                      providerStatus.healthy
                        ? 'healthy'
                        : providerStatus.configured
                          ? 'degraded'
                          : 'neutral'
                    }
                  >
                    {providerStatus.healthy
                      ? `CONNECTED (${providerStatus.circuit_state})`
                      : providerStatus.configured
                        ? `UNAVAILABLE (${providerStatus.circuit_state})`
                        : 'KEY NOT CONFIGURED'}
                  </StatusBadge>
                ) : (
                  <StatusBadge variant={backendState === 'connected' ? 'neutral' : 'critical'}>
                    {backendState === 'connected' ? 'Status Unavailable' : 'Awaiting Backend'}
                  </StatusBadge>
                )}
              </dd>
            </div>
            {providerStatus?.gemma_models && providerStatus.gemma_models.length > 0 && (
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-sentinel-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" /> Hosted Gemma Models
                </dt>
                <dd className="font-mono text-[11px] text-cyan-200">
                  {providerStatus.gemma_models.join(', ')}
                </dd>
              </div>
            )}
            {providerStatus?.last_error && (
              <p className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
                {providerStatus.last_error}
              </p>
            )}
          </dl>
        </SectionCard>

        <SectionCard
          title="Notification Preferences"
          subtitle="Alert routing for incident & recovery events"
        >
          <div className="space-y-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3">
              <span className="flex items-center gap-2 text-sentinel-text">
                <Bell className="h-4 w-4 text-cyan-400" />
                Enable Toast Alerts
              </span>
              <input
                type="checkbox"
                checked={settings.notificationsEnabled}
                onChange={(e) => updateSettings({ notificationsEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3">
              <span className="text-sentinel-text">Critical Severity Alerts Only</span>
              <input
                type="checkbox"
                checked={settings.criticalAlertsOnly}
                onChange={(e) => updateSettings({ criticalAlertsOnly: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>
          </div>
        </SectionCard>

        <SectionCard
          title="Telemetry Data Retention"
          subtitle="OpenTelemetry storage policy (configured on backend)"
        >
          <dl className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Database className="h-3.5 w-3.5 text-blue-400" /> Time-Series Metrics
              </dt>
              <dd className="sentinel-mono-num font-semibold text-sentinel-text">
                {settings.metricsRetentionDays} days
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Database className="h-3.5 w-3.5 text-cyan-400" /> Structured Logs
              </dt>
              <dd className="sentinel-mono-num font-semibold text-sentinel-text">
                {settings.logsRetentionDays} days
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-sentinel-muted">
                <Database className="h-3.5 w-3.5 text-violet-400" /> Distributed Traces
              </dt>
              <dd className="sentinel-mono-num font-semibold text-sentinel-text">
                {settings.tracesRetentionDays} days
              </dd>
            </div>
          </dl>
        </SectionCard>
      </div>

      {/* Custom Monitoring Engine Controls (Section 4F) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title="Custom Monitoring Thresholds & Windows"
          subtitle="Live windowing, collection interval, and static threshold controls"
          rightSlot={
            <StatusBadge variant={monConfigQuery.data?.auth_protected ? 'healthy' : 'degraded'}>
              {monConfigQuery.data?.auth_protected ? 'API KEY PROTECTED' : 'LOCAL OPEN MODE'}
            </StatusBadge>
          }
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateConfigMutation.mutate(
                {
                  updates: {
                    window_seconds: Number(windowSec),
                    collection_interval_seconds: Number(collectSec),
                    latency_warning_ms: Number(latWarnMs),
                    error_rate_warning_pct: Number(errWarnPct),
                  },
                  apiKey: monApiKey || undefined,
                },
                {
                  onSuccess: () => toast.success('Monitoring thresholds updated'),
                  onError: (err) => toast.error(err instanceof Error ? err.message : 'Update failed'),
                }
              );
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-sentinel-muted">Aggregation Window (sec)</label>
                <input
                  type="number"
                  min={30}
                  max={86400}
                  value={windowSec}
                  onChange={(e) => setWindowSec(Number(e.target.value))}
                  className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-sentinel-muted">Collection Interval (sec)</label>
                <input
                  type="number"
                  min={1}
                  max={3600}
                  value={collectSec}
                  onChange={(e) => setCollectSec(Number(e.target.value))}
                  className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-sentinel-muted">Latency Warning (ms)</label>
                <input
                  type="number"
                  min={1}
                  value={latWarnMs}
                  onChange={(e) => setLatWarnMs(Number(e.target.value))}
                  className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-sentinel-muted">Error Rate Warning (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={errWarnPct}
                  onChange={(e) => setErrWarnPct(Number(e.target.value))}
                  className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-sentinel-muted">Monitoring API Key (optional if server enforces auth)</label>
              <input
                type="password"
                value={monApiKey}
                onChange={(e) => setMonApiKey(e.target.value)}
                placeholder="X-Monitoring-Api-Key"
                className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
              />
            </div>
            <button
              type="submit"
              disabled={updateConfigMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 font-medium text-cyan-200 hover:bg-cyan-500/25"
            >
              <Save className="h-3.5 w-3.5" />
              Apply Monitoring Settings
            </button>
          </form>
        </SectionCard>

        <SectionCard
          title="Register Monitored Application / External Target"
          subtitle="Pre-register services and static/inferred dependencies (e.g., future NEXORA services)"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSvcName.trim()) return;
              const deps = newSvcDeps
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              registerServiceMutation.mutate(
                {
                  payload: { service_name: newSvcName.trim(), dependencies: deps, environment: 'monitored' },
                  apiKey: monApiKey || undefined,
                },
                {
                  onSuccess: (res) => {
                    toast.success(`Registered service ${res.registered}`);
                    setNewSvcName('');
                    setNewSvcDeps('');
                  },
                  onError: (err) => toast.error(err instanceof Error ? err.message : 'Registration failed'),
                }
              );
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block text-sentinel-muted">Service Identifier</label>
              <input
                type="text"
                value={newSvcName}
                onChange={(e) => setNewSvcName(e.target.value)}
                placeholder="e.g., nexora-checkout"
                className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
              />
            </div>
            <div>
              <label className="mb-1 block text-sentinel-muted">Inferred Static Dependencies (comma-separated)</label>
              <input
                type="text"
                value={newSvcDeps}
                onChange={(e) => setNewSvcDeps(e.target.value)}
                placeholder="e.g., nexora-payment, nexora-db"
                className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 font-mono text-sentinel-text"
              />
            </div>
            <button
              type="submit"
              disabled={registerServiceMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 font-medium text-violet-200 hover:bg-violet-500/25"
            >
              <Server className="h-3.5 w-3.5" />
              Register Service & Topology
            </button>
          </form>
        </SectionCard>
      </div>
    </div>
  );
};
