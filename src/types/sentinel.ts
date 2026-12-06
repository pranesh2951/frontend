/**
 * Core domain types for Project Sentinel frontend and FastAPI backend integration.
 */

export type HealthStatus = 'healthy' | 'degraded' | 'critical' | 'unknown';

export type DataClassification = 'LIVE' | 'SYNTHETIC_TEST' | 'STALE' | 'UNAVAILABLE' | 'UNKNOWN';

export type BackendConnectionState = 'connected' | 'connecting' | 'disconnected';

export type OperationalStage =
  | 'OBSERVE'
  | 'DETECT'
  | 'INVESTIGATE'
  | 'UNDERSTAND'
  | 'RECOVER'
  | 'VERIFY';

/**
 * Monitored application microservice reported via OpenTelemetry.
 */
export interface Service {
  id: string;
  name: string;
  version: string;
  environment: string;
  health: HealthStatus;
  availabilityPercent: number;
  requestRateRps: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  latencyP99Ms: number;
  errorRatePercent: number;
  cpuPercent: number;
  memoryPercent: number;
  dependencies: string[];
  dependents: string[];
  containerIds: string[];
  endpoints: Array<{
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    path: string;
    avgLatencyMs: number;
    errorRatePercent: number;
  }>;
  lastHeartbeat: string;
  dataClassification?: DataClassification;
  telemetryOrigin?: string;
  lastObservedAt?: string | null;
}

export interface HostHealth {
  hostname: string;
  os_system: string;
  os_release: string;
  cpu_count: number;
  load_1m: number | null;
  cpu_percent: number | null;
  memory_total_mb: number | null;
  memory_used_mb: number | null;
  memory_percent: number | null;
  disk_total_gb: number | null;
  disk_used_gb: number | null;
  disk_free_gb: number | null;
  disk_percent: number | null;
  database_healthy: boolean | null;
  docker_socket_mounted: boolean;
  data_classification: DataClassification;
  telemetry_origin: string;
  observed_at: string;
}

/**
 * Docker container runtime resource telemetry.
 */
export interface Container {
  id: string;
  shortId: string;
  name: string;
  image: string;
  serviceId: string;
  serviceName: string;
  status: 'running' | 'restarting' | 'degraded' | 'exited';
  health: HealthStatus;
  cpuPercent: number;
  memoryUsageMb: number;
  memoryLimitMb: number;
  networkRxMbps: number;
  networkTxMbps: number;
  restartCount: number;
  uptimeSeconds: number;
  hostNode: string;
  ports: string[];
  startedAt: string;
  metricHistory: MetricPoint[];
  dataClassification?: DataClassification;
  telemetryOrigin?: string;
}

/**
 * Time-series metric sample used across Overview, Infrastructure, and Services charts.
 */
export interface MetricPoint {
  timestamp: string;
  label: string;
  cpuPercent: number;
  memoryPercent: number;
  latencyMs: number;
  errorRatePercent: number;
  requestRateRps: number;
  incidentCount: number;
}

export interface Metric {
  metricName: string;
  unit: string;
  serviceId?: string;
  points: MetricPoint[];
}

/**
 * Structured OpenTelemetry log entry.
 */
export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL';
  service: string;
  containerName: string;
  traceId?: string;
  spanId?: string;
  message: string;
  attributes: Record<string, string | number | boolean>;
}

export interface TraceSpan {
  spanId: string;
  parentSpanId?: string;
  serviceName: string;
  operation: string;
  durationMs: number;
  startOffsetMs: number;
  status: 'ok' | 'error' | 'slow';
  attributes?: Record<string, string>;
}

/**
 * Distributed OpenTelemetry trace summary with child spans.
 */
export interface Trace {
  traceId: string;
  rootService: string;
  operation: string;
  durationMs: number;
  status: 'ok' | 'error' | 'degraded';
  spanCount: number;
  timestamp: string;
  spans: TraceSpan[];
}

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'detected' | 'investigating' | 'identified' | 'recovering' | 'resolved';
export type RootCauseStatus = 'pending' | 'analyzing' | 'hypothesized' | 'confirmed';

export interface Hypothesis {
  id: string;
  title: string;
  description: string;
  confidencePercent: number;
  supportingSignals: string[];
  ruledOutReason?: string;
}

export interface RecoveryRecord {
  id: string;
  actionKey: string;
  label: string;
  status: 'recommended' | 'approved' | 'rejected' | 'executing' | 'succeeded' | 'failed';
  timestamp: string;
  actor: string;
  verificationSummary?: string;
}

/**
 * Core operational incident entity.
 */
export interface Incident {
  id: string;
  title: string;
  summary: string;
  affectedService: string;
  impactedServices: string[];
  severity: IncidentSeverity;
  status: IncidentStatus;
  detectionTime: string;
  resolvedTime?: string;
  assignedPriority: 'P1' | 'P2' | 'P3' | 'P4';
  rootCauseStatus: RootCauseStatus;
  detectionEvidence: string[];
  metricsTimeline: MetricPoint[];
  relatedLogIds: string[];
  relatedTraceIds: string[];
  affectedDependencies: string[];
  rootCauseAnalysis: string;
  alternativeHypotheses: Hypothesis[];
  recoveryHistory: RecoveryRecord[];
}

export type AgentExecutionState = 'idle' | 'queued' | 'running' | 'completed' | 'failed';

/**
 * Specialized investigation agent state within the Sentinel multi-agent pipeline.
 */
export interface AgentStatus {
  id:
    | 'anomaly_interpretation'
    | 'log_investigation'
    | 'dependency_investigation'
    | 'root_cause_reasoning'
    | 'recovery_planning';
  name: string;
  roleDescription: string;
  status: AgentExecutionState;
  progressPercent: number;
  findings: string[];
  evidenceReferences: string[];
  executionTimestamp: string;
  durationMs: number;
  modelBackend: string;
}

export type PipelineStageStatus = 'pending' | 'active' | 'completed' | 'error';

export interface PipelineStage {
  id: string;
  label: string;
  status: PipelineStageStatus;
  detail: string;
}

/**
 * Gemma-backed structured diagnosis generated after evidence correlation.
 */
export interface Diagnosis {
  id: string;
  incidentId: string;
  primaryHypothesis: string;
  supportingEvidence: string[];
  alternativeHypotheses: Hypothesis[];
  confidenceScore: number;
  impactedServices: string[];
  recommendedNextAction: string;
  recommendedActionKey: string;
  reasoningSummary: string[];
  generatedAt: string;
  modelName: string;
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type AuthorizationStatus =
  | 'pending_review'
  | 'authorized'
  | 'rejected'
  | 'not_required'
  | 'expired'
  | 'invalidated';
export type RecoveryExecutionStatus =
  | 'recommended'
  | 'approved'
  | 'rejected'
  | 'executing'
  | 'succeeded'
  | 'failed';

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  event: string;
  detail: string;
}

/**
 * Controlled, allowlisted recovery action (never arbitrary shell commands).
 */
export interface RecoveryAction {
  id: string;
  incidentId: string;
  /** Predefined allowlisted backend action identifier, e.g. "restart_container" */
  actionKey: string;
  title: string;
  description: string;
  affectedServices: string[];
  targetContainer?: string;
  riskClassification: RiskLevel;
  authorizationStatus: AuthorizationStatus;
  requiresHumanApproval: boolean;
  executionStatus: RecoveryExecutionStatus;
  verificationResult?: RecoveryVerification;
  parameters: Record<string, string | number | boolean>;
  createdAt: string;
  executedAt?: string;
  approvalExpiresAt?: string;
  executionAttemptCount?: number;
  auditTrail: AuditEntry[];
}

/**
 * Post-recovery telemetry verification check.
 */
export interface RecoveryVerification {
  id: string;
  recoveryActionId: string;
  status: 'pending' | 'verifying' | 'passed' | 'failed' | 'inconclusive';
  canonicalStatus?: 'PENDING' | 'VERIFYING' | 'RECOVERED' | 'FAILED' | 'INCONCLUSIVE';
  checkedAt: string;
  latencyBeforeMs: number;
  latencyAfterMs: number;
  errorRateBeforePercent: number;
  errorRateAfterPercent: number;
  healthChecksPassed: boolean;
  summary: string;
  evidenceNotes: string[];
  confirmedByBackend: boolean;
}

/**
 * Historical resolved or failed-recovery incident record.
 */
export interface IncidentHistoryRecord {
  id: string;
  incidentId: string;
  title: string;
  affectedServices: string[];
  severity: IncidentSeverity;
  detectedAt: string;
  resolvedAt: string;
  resolutionDurationMinutes: number;
  rootCauseSummary: string;
  recoveryAttempts: Array<{
    actionKey: string;
    label: string;
    outcome: 'succeeded' | 'failed' | 'rolled_back';
    timestamp: string;
  }>;
  finalOutcome: 'resolved' | 'mitigated' | 'recovery_failed';
  evidenceSummary: string[];
}

export type SentinelWebSocketEventType =
  | 'incident.created'
  | 'incident.updated'
  | 'telemetry.updated'
  | 'agent.progress'
  | 'investigation.started'
  | 'investigation.completed'
  | 'root_cause.completed'
  | 'remediation.proposed'
  | 'remediation.rejected'
  | 'recovery.awaiting_approval'
  | 'recovery.started'
  | 'recovery.completed'
  | 'recovery.failed'
  | 'verification.completed'
  | 'neural_engine.unavailable'
  | 'anomaly.detected'
  | 'monitoring.config_updated';

export interface MonitoringDetectionRecord {
  detection_id: string;
  service_name: string;
  detection_type: string;
  metric_name: string;
  classification: 'normal' | 'warning' | 'anomaly' | 'confirmed_incident';
  severity: 'low' | 'medium' | 'high' | 'critical';
  observed_value: number;
  baseline_or_threshold: string;
  detection_timestamp: string;
  supporting_telemetry_refs: string[];
  explanation: string;
  heuristic_score: number;
  score_note: string;
}

export interface MonitoringSummaryPayload {
  overall_health: string;
  total_services: number;
  healthy_services: number;
  degraded_services: number;
  critical_services: number;
  unavailable_services: number;
  active_incidents: number;
  critical_incidents: number;
  buffered_outage_events: number;
  ingestion_errors_count: number;
  storage_db_available: boolean;
  recent_detections: MonitoringDetectionRecord[];
}

export interface MonitoringTopologyEdge {
  source: string;
  target: string;
  edge_type: 'service' | 'database' | 'external';
  relationship_kind: 'observed' | 'inferred';
  confidence: number;
  evidence_source: string;
  observed_calls: number;
  failure_events: number;
}

export interface MonitoringTopologyNode {
  id: string;
  node_type: 'service' | 'database' | 'external';
  health: string;
  failure_events: number;
}

export interface MonitoringTopologySnapshot {
  nodes: MonitoringTopologyNode[];
  edges: MonitoringTopologyEdge[];
}

export interface PackagedEvidenceItem {
  evidence_id: string;
  evidence_kind: 'observed_fact' | 'calculated_value' | 'statistical_detection' | 'inferred_relationship' | 'missing_information';
  source: string;
  signal: string;
  summary: string;
  severity: string;
}

export interface MonitoringEvidencePackage {
  package_id: string;
  incident_id: string;
  primary_service: string;
  affected_services: string[];
  severity: string;
  incident_summary: string;
  data_freshness_seconds: number;
  observed_facts: PackagedEvidenceItem[];
  calculated_values: PackagedEvidenceItem[];
  statistical_detections: PackagedEvidenceItem[];
  inferred_relationships: PackagedEvidenceItem[];
  missing_information: string[];
  uncertainty_notes: string[];
  estimated_char_count: number;
}

export interface MonitoringConfigPayload {
  collection_interval_seconds: number;
  window_seconds: number;
  correlation_window_seconds: number;
  sustained_anomaly_count: number;
  cpu_warning_pct: number;
  cpu_critical_pct: number;
  memory_warning_pct: number;
  memory_critical_pct: number;
  latency_warning_ms: number;
  latency_critical_ms: number;
  error_rate_warning_pct: number;
  error_rate_critical_pct: number;
  order_duration_warning_ms: number;
  order_duration_critical_ms: number;
  auth_protected: boolean;
}

export interface OperationalMemoryOutcome {
  incident_id: string;
  service_name: string;
  failure_domain: string;
  primary_root_cause: string;
  anomaly_signals: string[];
  action_key: string;
  verification_status: string;
  effective: boolean;
  pre_health_score: number;
  post_health_score: number;
  lessons_learned: string;
  recorded_at: string;
}

export interface SentinelWebSocketEvent<T = unknown> {
  type: SentinelWebSocketEventType;
  timestamp: string;
  payload: T;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  timestamp: string;
  read: boolean;
  route?: string;
}

export interface OverviewSummary {
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  criticalServices: number;
  activeIncidents: number;
  avgApiLatencyMs: number;
  errorRatePercent: number;
  infraCpuPercent: number;
  infraMemoryPercent: number;
  aiOperationalSummary: string;
  cycleStage: OperationalStage;
}

export interface SentinelSettings {
  apiBaseUrl: string;
  wsUrl: string;
  pollingIntervalMs: number;
  gemmaModelName: string;
  modelRuntimeEndpoint: string;
  notificationsEnabled: boolean;
  criticalAlertsOnly: boolean;
  autoConnectWebSocket: boolean;
  metricsRetentionDays: number;
  logsRetentionDays: number;
  tracesRetentionDays: number;
}

export interface ProviderStatusPayload {
  provider_name: string;
  configured: boolean;
  healthy: boolean;
  model_id: string;
  base_url: string;
  circuit_state: string;
  consecutive_failures: number;
  available_models: string[];
  gemma_models: string[];
  selected_model_accessible?: boolean | null;
  last_error?: string | null;
  checked_at: string;
  safety?: {
    recovery_global_disable: boolean;
    require_human_approval: boolean;
    simulation_mode: boolean;
  };
}
