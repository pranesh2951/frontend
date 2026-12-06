import { apiClient, executeApiRequest } from '@/api/client';
import {
  MonitoringConfigPayload,
  MonitoringDetectionRecord,
  MonitoringEvidencePackage,
  MonitoringSummaryPayload,
  MonitoringTopologySnapshot,
} from '@/types/sentinel';

export function fetchMonitoringSummary(): Promise<MonitoringSummaryPayload> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<MonitoringSummaryPayload>('/monitoring/summary');
    return res.data;
  });
}

export function fetchMonitoringDetections(limit = 30): Promise<MonitoringDetectionRecord[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<MonitoringDetectionRecord[]>('/monitoring/detections', {
      params: { limit },
    });
    return res.data;
  });
}

export function fetchMonitoringDependencies(): Promise<MonitoringTopologySnapshot> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<MonitoringTopologySnapshot>('/monitoring/dependencies');
    return res.data;
  });
}

export function fetchMonitoringEvidence(incidentId: string): Promise<MonitoringEvidencePackage | null> {
  return executeApiRequest(async () => {
    try {
      const res = await apiClient.get<MonitoringEvidencePackage>(`/monitoring/evidence/${incidentId}`);
      return res.data;
    } catch {
      return null;
    }
  });
}

export function fetchMonitoringConfig(): Promise<MonitoringConfigPayload> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<MonitoringConfigPayload>('/monitoring/config');
    return res.data;
  });
}

export function updateMonitoringConfig(
  updates: Partial<MonitoringConfigPayload>,
  apiKey?: string
): Promise<MonitoringConfigPayload> {
  return executeApiRequest(async () => {
    const res = await apiClient.put<MonitoringConfigPayload>('/monitoring/config', updates, {
      headers: apiKey ? { 'X-Monitoring-Api-Key': apiKey } : undefined,
    });
    return res.data;
  });
}

export function registerMonitoringService(
  payload: { service_name: string; dependencies: string[]; environment: string },
  apiKey?: string
): Promise<{ registered: string }> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<{ registered: string }>('/monitoring/services/register', payload, {
      headers: apiKey ? { 'X-Monitoring-Api-Key': apiKey } : undefined,
    });
    return res.data;
  });
}
