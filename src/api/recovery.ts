import { apiClient, executeApiRequest } from '@/api/client';
import { RecoveryAction } from '@/types/sentinel';

/**
 * Fetches staged and historical recovery actions from `/recovery/actions`.
 */
export function fetchRecoveryActions(): Promise<RecoveryAction[]> {
  return executeApiRequest(async () => {
    const res = await apiClient.get<RecoveryAction[]>('/recovery/actions');
    return res.data;
  });
}

/**
 * Approves an allowlisted recovery action via `/recovery/actions/:id/approve`.
 * Never executes arbitrary shell commands — only sends predefined action key and operator comment.
 */
export function approveRecoveryAction(
  action: RecoveryAction,
  operatorComment: string
): Promise<RecoveryAction> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<RecoveryAction>(
      `/recovery/actions/${encodeURIComponent(action.id)}/approve`,
      {
        action_key: action.actionKey,
        comment: operatorComment,
      }
    );
    return res.data;
  });
}

/**
 * Rejects a recommended recovery action via `/recovery/actions/:id/reject`.
 */
export function rejectRecoveryAction(
  action: RecoveryAction,
  reason: string
): Promise<RecoveryAction> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<RecoveryAction>(
      `/recovery/actions/${encodeURIComponent(action.id)}/reject`,
      {
        action_key: action.actionKey,
        reason,
      }
    );
    return res.data;
  });
}

/**
 * Executes an already-authorized allowlisted recovery action via `/recovery/actions/:id/execute`.
 */
export function executeAuthorizedRecovery(action: RecoveryAction): Promise<RecoveryAction> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<RecoveryAction>(
      `/recovery/actions/${encodeURIComponent(action.id)}/execute`,
      {
        action_key: action.actionKey,
      }
    );
    return res.data;
  });
}

/**
 * Re-evaluates deterministic post-recovery telemetry verification on `/recovery/actions/:id/verify`.
 */
export function verifyRecoveryWithLatestTelemetry(action: RecoveryAction): Promise<RecoveryAction> {
  return executeApiRequest(async () => {
    const res = await apiClient.post<RecoveryAction>(
      `/recovery/actions/${encodeURIComponent(action.id)}/verify`,
      {
        snapshots: [],
      }
    );
    return res.data;
  });
}
