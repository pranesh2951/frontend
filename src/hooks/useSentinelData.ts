import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchIncidentHistory, fetchOperationalMemory } from '@/api/history';
import {
  fetchMonitoringConfig,
  fetchMonitoringDependencies,
  fetchMonitoringEvidence,
  fetchMonitoringSummary,
  registerMonitoringService,
  updateMonitoringConfig,
} from '@/api/monitoring';
import { fetchIncidentById, fetchIncidents } from '@/api/incidents';
import { fetchInvestigationWorkspace, triggerInvestigationRun } from '@/api/investigation';
import {
  approveRecoveryAction,
  executeAuthorizedRecovery,
  fetchRecoveryActions,
  rejectRecoveryAction,
  verifyRecoveryWithLatestTelemetry,
} from '@/api/recovery';
import { fetchContainers, fetchHostHealth, fetchServiceById, fetchServices } from '@/api/services';
import {
  fetchOverviewSummary,
  fetchTelemetryLogs,
  fetchTelemetryMetrics,
  fetchTelemetryTraces,
} from '@/api/telemetry';
import { useSentinelStore } from '@/stores/sentinelStore';
import { RecoveryAction } from '@/types/sentinel';

function useQueryScope() {
  const lastRefreshedAt = useSentinelStore((s) => s.lastRefreshedAt);
  const pollingIntervalMs = useSentinelStore((s) => s.settings.pollingIntervalMs);
  const apiBaseUrl = useSentinelStore((s) => s.settings.apiBaseUrl);
  return { lastRefreshedAt, pollingIntervalMs, apiBaseUrl };
}

export function useOverviewQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['overview', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchOverviewSummary,
    refetchInterval: pollingIntervalMs,
  });
}

export function useMetricsQuery(service?: string) {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['metrics', service ?? 'all', apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchTelemetryMetrics(service),
    refetchInterval: pollingIntervalMs,
  });
}

export function useServicesQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['services', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchServices,
    refetchInterval: pollingIntervalMs,
  });
}

export function useHostHealthQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['hostHealth', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchHostHealth,
    refetchInterval: pollingIntervalMs,
  });
}

export function useServiceDetailQuery(serviceId: string | undefined) {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['service', serviceId, apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchServiceById(serviceId ?? ''),
    enabled: Boolean(serviceId),
    refetchInterval: pollingIntervalMs,
  });
}

export function useContainersQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['containers', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchContainers,
    refetchInterval: pollingIntervalMs,
  });
}

export function useLogsQuery(service?: string) {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['logs', service ?? 'all', apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchTelemetryLogs(service),
    refetchInterval: pollingIntervalMs,
  });
}

export function useTracesQuery(service?: string) {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['traces', service ?? 'all', apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchTelemetryTraces(service),
    refetchInterval: pollingIntervalMs,
  });
}

export function useIncidentsQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['incidents', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchIncidents,
    refetchInterval: pollingIntervalMs,
  });
}

export function useIncidentDetailQuery(incidentId: string | undefined) {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['incident', incidentId, apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchIncidentById(incidentId ?? ''),
    enabled: Boolean(incidentId),
    refetchInterval: pollingIntervalMs,
  });
}

export function useInvestigationQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['investigation', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchInvestigationWorkspace,
    refetchInterval: pollingIntervalMs,
  });
}

export function useRunInvestigationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (incidentId?: string) => triggerInvestigationRun(incidentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['investigation'] });
    },
  });
}

export function useRecoveryActionsQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['recovery', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchRecoveryActions,
    refetchInterval: pollingIntervalMs,
  });
}

export function useRecoveryMutations() {
  const queryClient = useQueryClient();

  const approveMutation = useMutation({
    mutationFn: ({ action, comment }: { action: RecoveryAction; comment: string }) =>
      approveRecoveryAction(action, comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ action, reason }: { action: RecoveryAction; reason: string }) =>
      rejectRecoveryAction(action, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
    },
  });

  const executeMutation = useMutation({
    mutationFn: ({ action }: { action: RecoveryAction }) =>
      executeAuthorizedRecovery(action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: ({ action }: { action: RecoveryAction }) =>
      verifyRecoveryWithLatestTelemetry(action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['recovery'] });
      void queryClient.invalidateQueries({ queryKey: ['incidents'] });
      void queryClient.invalidateQueries({ queryKey: ['history'] });
      void queryClient.invalidateQueries({ queryKey: ['memory'] });
    },
  });

  return { approveMutation, rejectMutation, executeMutation, verifyMutation };
}

export function useHistoryQuery() {
  const { lastRefreshedAt, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['history', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchIncidentHistory,
  });
}

export function useOperationalMemoryQuery() {
  const { lastRefreshedAt, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['memory', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchOperationalMemory,
  });
}

export function useMonitoringSummaryQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['monitoring', 'summary', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchMonitoringSummary,
    refetchInterval: pollingIntervalMs,
  });
}

export function useMonitoringDependenciesQuery() {
  const { lastRefreshedAt, pollingIntervalMs, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['monitoring', 'dependencies', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchMonitoringDependencies,
    refetchInterval: pollingIntervalMs,
  });
}

export function useMonitoringEvidenceQuery(incidentId: string | undefined) {
  const { lastRefreshedAt, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['monitoring', 'evidence', incidentId, apiBaseUrl, lastRefreshedAt],
    queryFn: () => fetchMonitoringEvidence(incidentId ?? ''),
    enabled: Boolean(incidentId),
  });
}

export function useMonitoringConfigQuery() {
  const { lastRefreshedAt, apiBaseUrl } = useQueryScope();
  return useQuery({
    queryKey: ['monitoring', 'config', apiBaseUrl, lastRefreshedAt],
    queryFn: fetchMonitoringConfig,
  });
}

export function useMonitoringConfigMutations() {
  const queryClient = useQueryClient();
  const updateConfigMutation = useMutation({
    mutationFn: ({ updates, apiKey }: { updates: Record<string, unknown>; apiKey?: string }) =>
      updateMonitoringConfig(updates, apiKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['monitoring', 'config'] });
    },
  });
  const registerServiceMutation = useMutation({
    mutationFn: ({
      payload,
      apiKey,
    }: {
      payload: { service_name: string; dependencies: string[]; environment: string };
      apiKey?: string;
    }) => registerMonitoringService(payload, apiKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['monitoring'] });
      void queryClient.invalidateQueries({ queryKey: ['services'] });
    },
  });
  return { updateConfigMutation, registerServiceMutation };
}
