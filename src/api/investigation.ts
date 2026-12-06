import { apiClient, executeApiRequest } from '@/api/client';
import { AgentStatus, Diagnosis, PipelineStage } from '@/types/sentinel';

export interface InvestigationWorkspacePayload {
  agents: AgentStatus[];
  pipelineStages: PipelineStage[];
  diagnosis: Diagnosis | null;
}

/**
 * Fetches multi-agent investigation progress, pipeline stages, and Gemma diagnosis from `/investigation/workspace`.
 */
export function fetchInvestigationWorkspace(): Promise<InvestigationWorkspacePayload> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<InvestigationWorkspacePayload>('/investigation/workspace');
    return res.data;
  });
}

/**
 * Requests a backend investigation run for a given incident ID via `/investigation/run`.
 */
export function triggerInvestigationRun(
  incidentId?: string
): Promise<{ accepted: boolean; message: string }> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<{ accepted: boolean; message: string }>(
      '/investigation/run',
      incidentId ? { incident_id: incidentId } : {},
      { timeout: 120_000 }
    );
    return res.data;
  });
}
