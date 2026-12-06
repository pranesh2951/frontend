import { apiClient, executeApiRequest } from '@/api/client';
import { IncidentHistoryRecord, OperationalMemoryOutcome } from '@/types/sentinel';

/**
 * Fetches historical resolved and failed-recovery incident records from `/history/incidents`.
 */
export function fetchIncidentHistory(): Promise<IncidentHistoryRecord[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<IncidentHistoryRecord[]>('/history/incidents');
    return res.data;
  });
}

/**
 * Fetches operational memory outcomes recorded from verified recoveries via `/memory/outcomes`.
 */
export function fetchOperationalMemory(): Promise<OperationalMemoryOutcome[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<OperationalMemoryOutcome[]>('/memory/outcomes');
    return res.data;
  });
}
