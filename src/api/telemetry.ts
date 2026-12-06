import { apiClient, executeApiRequest } from '@/api/client';
import { LogEntry, MetricPoint, OverviewSummary, Trace } from '@/types/sentinel';

/**
 * Fetches high-level Command Centre overview metrics from `/telemetry/overview`.
 */
export function fetchOverviewSummary(): Promise<OverviewSummary> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<OverviewSummary>('/telemetry/overview');
    return res.data;
  });
}

/**
 * Fetches aggregated time-series metrics from `/telemetry/metrics`.
 */
export function fetchTelemetryMetrics(service?: string): Promise<MetricPoint[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<MetricPoint[]>('/telemetry/metrics', {
      params: service ? { service } : undefined,
    });
    return res.data;
  });
}

/**
 * Fetches OpenTelemetry structured logs from `/telemetry/logs`.
 */
export function fetchTelemetryLogs(service?: string): Promise<LogEntry[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<LogEntry[]>('/telemetry/logs', {
      params: service ? { service } : undefined,
    });
    return res.data;
  });
}

/**
 * Fetches distributed OpenTelemetry trace summaries from `/telemetry/traces`.
 */
export function fetchTelemetryTraces(service?: string): Promise<Trace[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Trace[]>('/telemetry/traces', {
      params: service ? { service } : undefined,
    });
    return res.data;
  });
}
