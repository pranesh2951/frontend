import { apiClient, executeApiRequest } from '@/api/client';
import { Incident } from '@/types/sentinel';

/**
 * Fetches active and recent incidents from `/incidents`.
 */
export function fetchIncidents(): Promise<Incident[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Incident[]>('/incidents');
    return res.data;
  });
}

/**
 * Fetches a single incident record by ID from `/incidents/:incidentId`.
 */
export function fetchIncidentById(incidentId: string): Promise<Incident> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<Incident>(`/incidents/${encodeURIComponent(incidentId)}`);
    return res.data;
  });
}
