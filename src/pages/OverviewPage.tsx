import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  Gauge,
  MemoryStick,
  Server,
  ShieldCheck,
} from 'lucide-react';
import {
  ErrorRateChart,
  IncidentFrequencyChart,
  LatencyTrendChart,
  UtilizationAreaChart,
} from '@/components/charts/TelemetryCharts';
import {
  BackendErrorState,
  KpiCard,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import {
  healthToVariant,
  incidentStatusToVariant,
  recoveryStatusToVariant,
  severityToVariant,
  StatusBadge,
} from '@/components/common/StatusBadge';
import { OperationalCycleStrip } from '@/components/dashboard/OperationalCycleStrip';
import {
  useIncidentsQuery,
  useLogsQuery,
  useMetricsQuery,
  useMonitoringSummaryQuery,
  useOverviewQuery,
  useRecoveryActionsQuery,
  useServicesQuery,
} from '@/hooks/useSentinelData';
import { formatLatency, formatPercent, formatRelativeTime } from '@/utils/formatters';

export const OverviewPage: React.FC = () => {
  const overviewQuery = useOverviewQuery();
  const monitoringQuery = useMonitoringSummaryQuery();
  const metricsQuery = useMetricsQuery();
  const servicesQuery = useServicesQuery();
  const incidentsQuery = useIncidentsQuery();
  const logsQuery = useLogsQuery();
  const recoveryQuery = useRecoveryActionsQuery();

  if (overviewQuery.isLoading || metricsQuery.isLoading) {
    return <LoadingPanel label="Loading Sentinel Command Centre..." />;
  }

  if (overviewQuery.isError) {
    return (
      <BackendErrorState
        title="Command Centre Telemetry Unavailable"
        error={overviewQuery.error}
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  const overview = overviewQuery.data;
  if (!overview) {
    return <LoadingPanel label="Awaiting telemetry snapshot..." />;
  }

  const metrics = metricsQuery.data ?? [];
  const services = servicesQuery.data ?? [];
  const incidents = incidentsQuery.data ?? [];
  const alerts = (logsQuery.data ?? []).filter(
    (l) => l.level === 'ERROR' || l.level === 'FATAL' || l.level === 'WARN'
  );
  const recoveryActions = recoveryQuery.data ?? [];
  const monSummary = monitoringQuery.data;
  const hasSimulatedServices = services.some(
    (s) => s.environment === 'simulation-lab' || s.id.startsWith('demo-') || s.id.startsWith('sim-')
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-5"
    >
      {/* Operational Cycle Strip */}
      <div className="sentinel-panel flex flex-col justify-between gap-3 px-4 py-3 xl:flex-row xl:items-center">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-wider text-sentinel-subtle">
            Autonomous Operational Loop
          </p>
          <OperationalCycleStrip activeStage={overview.cycleStage} />
        </div>
        <span className="font-mono text-[11px] text-emerald-300">
          {hasSimulatedServices ? 'LIVE TELEMETRY + SIMULATED TARGETS' : 'LIVE TELEMETRY STREAM'}
        </span>
      </div>

      {/* Custom Monitoring Engine Live Overview */}
      {monSummary && (
        <SectionCard
          title="Custom Monitoring Engine"
          subtitle="Real-time windowing, availability, hybrid anomaly detections, and ingestion resilience"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge variant={monSummary.storage_db_available ? 'healthy' : 'degraded'}>
                {monSummary.storage_db_available ? 'STORAGE HEALTHY' : `BUFFERED (${monSummary.buffered_outage_events})`}
              </StatusBadge>
              <StatusBadge
                variant={
                  monSummary.overall_health === 'healthy'
                    ? 'healthy'
                    : monSummary.overall_health === 'degraded'
                      ? 'degraded'
                      : 'critical'
                }
              >
                SYSTEM: {monSummary.overall_health.toUpperCase()}
              </StatusBadge>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-6">
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-2.5">
              <span className="text-[10px] uppercase text-sentinel-subtle">Monitored</span>
              <p className="sentinel-mono-num text-base font-semibold text-sentinel-text">{monSummary.total_services}</p>
            </div>
            <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-2.5">
              <span className="text-[10px] uppercase text-emerald-300">Healthy</span>
              <p className="sentinel-mono-num text-base font-semibold text-emerald-200">{monSummary.healthy_services}</p>
            </div>
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5">
              <span className="text-[10px] uppercase text-amber-300">Degraded</span>
              <p className="sentinel-mono-num text-base font-semibold text-amber-200">{monSummary.degraded_services}</p>
            </div>
            <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-2.5">
              <span className="text-[10px] uppercase text-red-300">Unavailable / Crit</span>
              <p className="sentinel-mono-num text-base font-semibold text-red-200">
                {monSummary.unavailable_services + monSummary.critical_services}
              </p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-2.5">
              <span className="text-[10px] uppercase text-sentinel-subtle">Active / Critical</span>
              <p className="sentinel-mono-num text-base font-semibold text-sentinel-text">
                {monSummary.active_incidents} / {monSummary.critical_incidents}
              </p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-2.5">
              <span className="text-[10px] uppercase text-sentinel-subtle">Ingestion Errors</span>
              <p className="sentinel-mono-num text-base font-semibold text-sentinel-text">
                {monSummary.ingestion_errors_count}
              </p>
            </div>
          </div>

          {monSummary.recent_detections.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                Recent Hybrid Detections (Heuristic, Non-Probabilistic Scores)
              </p>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {monSummary.recent_detections.slice(-4).reverse().map((det) => (
                  <div
                    key={det.detection_id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-sentinel-border bg-sentinel-bg/60 px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-cyan-300">{det.service_name}</span>{' '}
                      <span className="text-sentinel-muted">({det.detection_type})</span>
                      <p className="truncate text-sentinel-text">{det.explanation}</p>
                    </div>
                    <StatusBadge
                      variant={
                        det.classification === 'confirmed_incident' || det.severity === 'critical'
                          ? 'critical'
                          : 'degraded'
                      }
                    >
                      {det.classification}
                    </StatusBadge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </SectionCard>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        <KpiCard
          label="Monitored Services"
          value={overview.totalServices}
          hint={`${overview.healthyServices} healthy • ${overview.degradedServices} degraded • ${overview.criticalServices} critical`}
          icon={<Server className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Service Health Breakdown"
          value={`${overview.healthyServices}/${overview.totalServices}`}
          hint={`${overview.criticalServices} critical • ${overview.degradedServices} degraded`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent={
            overview.criticalServices > 0
              ? 'critical'
              : overview.degradedServices > 0
                ? 'warning'
                : 'healthy'
          }
        />
        <KpiCard
          label="Active Incidents"
          value={overview.activeIncidents}
          hint={overview.activeIncidents > 0 ? 'Investigation active' : 'Zero open incidents'}
          icon={<AlertOctagon className="h-4 w-4" />}
          accent={overview.activeIncidents > 0 ? 'critical' : 'healthy'}
        />
        <KpiCard
          label="Avg API Latency (p95)"
          value={formatLatency(overview.avgApiLatencyMs)}
          hint={`Mean Error Rate: ${formatPercent(overview.errorRatePercent, 2)}`}
          icon={<Gauge className="h-4 w-4" />}
          accent={overview.avgApiLatencyMs > 500 ? 'warning' : 'cyan'}
        />
        <KpiCard
          label="Infra CPU / Memory"
          value={`${formatPercent(overview.infraCpuPercent, 0)} / ${formatPercent(overview.infraMemoryPercent, 0)}`}
          hint="Docker fleet aggregate"
          icon={<Cpu className="h-4 w-4" />}
          accent={overview.infraCpuPercent > 75 ? 'warning' : 'violet'}
        />
      </div>

      {/* AI Operational Summary */}
      <SectionCard
        title="AI-Generated Operational Summary"
        subtitle="Synthesized by Sentinel multi-agent reasoning layer"
        rightSlot={
          <Link
            to="/investigation"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <Bot className="h-3.5 w-3.5" />
            Open AI Workspace
          </Link>
        }
      >
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p className="text-sm leading-relaxed text-sentinel-text">
            {overview.aiOperationalSummary}
          </p>
          <div className="flex shrink-0 items-center gap-4 border-t border-sentinel-border pt-2 text-xs text-sentinel-muted md:border-l md:border-t-0 md:pl-4 md:pt-0">
            <div>
              <span className="block text-[10px] uppercase text-sentinel-subtle">Error Rate</span>
              <span className="sentinel-mono-num text-sm font-semibold text-sentinel-text">
                {formatPercent(overview.errorRatePercent, 2)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] uppercase text-sentinel-subtle">Memory</span>
              <span className="sentinel-mono-num flex items-center gap-1 text-sm font-semibold text-sentinel-text">
                <MemoryStick className="h-3.5 w-3.5 text-violet-400" />
                {formatPercent(overview.infraMemoryPercent)}
              </span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Telemetry Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="CPU Utilisation Over Time" subtitle="Fleet OpenTelemetry CPU percentage">
          <UtilizationAreaChart
            data={metrics}
            dataKey="cpuPercent"
            label="CPU Usage"
            color="#3b82f6"
          />
        </SectionCard>

        <SectionCard title="Memory Utilisation Over Time" subtitle="Container RSS memory pressure">
          <UtilizationAreaChart
            data={metrics}
            dataKey="memoryPercent"
            label="Memory Usage"
            color="#8b5cf6"
          />
        </SectionCard>

        <SectionCard title="Request Latency (p95)" subtitle="Distributed span latency in ms">
          <LatencyTrendChart data={metrics} />
        </SectionCard>

        <SectionCard title="Error-Rate Trends" subtitle="HTTP 5xx & RPC exception percentage">
          <ErrorRateChart data={metrics} />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard title="Incident Frequency" subtitle="Anomalous detection windows">
          <IncidentFrequencyChart data={metrics} height={220} />
        </SectionCard>

        <SectionCard
          title="Service Health Overview"
          subtitle="Live OpenTelemetry status per service"
          className="xl:col-span-2"
          rightSlot={
            <Link
              to="/services"
              className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
            >
              All services <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {services.length === 0 ? (
            <p className="py-8 text-center text-xs text-sentinel-muted">
              No services reported by backend yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((svc) => (
                <Link
                  key={svc.id}
                  to={`/services/${svc.id}`}
                  className="flex flex-col justify-between rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 transition hover:border-cyan-500/40 hover:bg-sentinel-elevated/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-sentinel-text">
                      {svc.name}
                    </span>
                    <StatusBadge variant={healthToVariant(svc.health)}>{svc.health}</StatusBadge>
                  </div>
                  <div className="mt-2.5 grid grid-cols-3 gap-1 text-[11px] text-sentinel-muted">
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">p95</span>
                      <span className="sentinel-mono-num text-sentinel-text">
                        {formatLatency(svc.latencyP95Ms)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">Err</span>
                      <span className="sentinel-mono-num text-sentinel-text">
                        {formatPercent(svc.errorRatePercent, 1)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">CPU</span>
                      <span className="sentinel-mono-num text-sentinel-text">
                        {formatPercent(svc.cpuPercent, 0)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard
          title="Recent Incidents"
          subtitle="Active & recently resolved anomalies"
          rightSlot={
            <Link to="/incidents" className="text-xs text-cyan-300 hover:text-cyan-200">
              Manage
            </Link>
          }
        >
          {incidents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <ShieldCheck className="h-7 w-7 text-emerald-400" />
              <p className="mt-2 text-xs font-medium text-sentinel-text">No active incidents</p>
              <p className="mt-0.5 text-[11px] text-sentinel-muted">
                All SLO monitors are nominal.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {incidents.map((inc) => (
                <Link
                  key={inc.id}
                  to={`/incidents/${inc.id}`}
                  className="block rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 transition hover:border-sentinel-borderStrong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">{inc.id}</span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge variant={severityToVariant(inc.severity)}>
                        {inc.severity}
                      </StatusBadge>
                      <StatusBadge variant={incidentStatusToVariant(inc.status)}>
                        {inc.status}
                      </StatusBadge>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-sentinel-text">{inc.title}</p>
                  <p className="mt-1 text-[11px] text-sentinel-muted">
                    Service: <span className="font-mono">{inc.affectedService}</span> •{' '}
                    {formatRelativeTime(inc.detectionTime)}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Latest Alerts & Signals" subtitle="High-severity OpenTelemetry log events">
          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Activity className="h-6 w-6 text-emerald-400" />
              <p className="mt-2 text-xs text-sentinel-muted">
                No warning or error alerts in current window.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {alerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-sentinel-text">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 ${
                          alert.level === 'FATAL' || alert.level === 'ERROR'
                            ? 'text-red-400'
                            : 'text-amber-400'
                        }`}
                      />
                      {alert.service}
                    </span>
                    <span className="font-mono text-[10px] text-sentinel-subtle">
                      {formatRelativeTime(alert.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] leading-relaxed text-sentinel-muted">
                    {alert.message}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Recent Recovery Operations"
          subtitle="Controlled & allowlisted remediation queue"
          rightSlot={
            <Link to="/recovery" className="text-xs text-cyan-300 hover:text-cyan-200">
              Console
            </Link>
          }
        >
          {recoveryActions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <ShieldCheck className="h-6 w-6 text-cyan-400" />
              <p className="mt-2 text-xs text-sentinel-muted">
                No recovery actions queued.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recoveryActions.map((act) => (
                <Link
                  key={act.id}
                  to="/recovery"
                  className="block rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 transition hover:border-sentinel-borderStrong"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-violet-300">{act.actionKey}</span>
                    <StatusBadge variant={recoveryStatusToVariant(act.executionStatus)}>
                      {act.executionStatus}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 text-xs font-medium text-sentinel-text">{act.title}</p>
                  <p className="mt-1 text-[11px] text-sentinel-muted">
                    Target: {act.targetContainer ?? act.affectedServices.join(', ')}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </motion.div>
  );
};
