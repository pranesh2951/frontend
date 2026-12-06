import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, GitBranch, Layers, Terminal } from 'lucide-react';
import {
  ErrorRateChart,
  LatencyTrendChart,
  UtilizationAreaChart,
} from '@/components/charts/TelemetryCharts';
import {
  BackendErrorState,
  EmptyState,
  KpiCard,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import { healthToVariant, StatusBadge } from '@/components/common/StatusBadge';
import {
  useLogsQuery,
  useMetricsQuery,
  useServiceDetailQuery,
  useTracesQuery,
} from '@/hooks/useSentinelData';
import { formatIsoTime, formatLatency, formatPercent } from '@/utils/formatters';

export const ServiceDetailPage: React.FC = () => {
  const { serviceId } = useParams<{ serviceId: string }>();

  const serviceQuery = useServiceDetailQuery(serviceId);
  const metricsQuery = useMetricsQuery(serviceId);
  const logsQuery = useLogsQuery(serviceId);
  const tracesQuery = useTracesQuery(serviceId);

  if (serviceQuery.isLoading) {
    return <LoadingPanel label="Loading service telemetry..." />;
  }

  if (serviceQuery.isError) {
    return (
      <BackendErrorState
        title="Service Detail Unavailable"
        error={serviceQuery.error}
        onRetry={() => void serviceQuery.refetch()}
      />
    );
  }

  const service = serviceQuery.data;
  if (!service) {
    return (
      <EmptyState
        title="Service not found"
        description={`No service found matching "${serviceId}".`}
        action={
          <Link
            to="/services"
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200"
          >
            Back to Services
          </Link>
        }
      />
    );
  }

  const serviceMetrics = metricsQuery.data ?? [];
  const logs = logsQuery.data ?? [];
  const traces = tracesQuery.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 rounded-lg border border-sentinel-border bg-sentinel-elevated px-3 py-1.5 text-xs text-sentinel-muted hover:text-sentinel-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Services
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-sentinel-text">{service.name}</h2>
              <span className="rounded border border-sentinel-border bg-sentinel-elevated px-2 py-0.5 font-mono text-xs text-sentinel-muted">
                {service.version}
              </span>
              <StatusBadge variant={healthToVariant(service.health)}>{service.health}</StatusBadge>
            </div>
            <p className="text-xs text-sentinel-subtle">
              Environment: {service.environment} • Containers: {service.containerIds.join(', ')}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Availability"
          value={formatPercent(service.availabilityPercent, 2)}
          hint={`${service.requestRateRps} req/s`}
          icon={<Layers className="h-4 w-4" />}
          accent={service.availabilityPercent < 99 ? 'critical' : 'healthy'}
        />
        <KpiCard
          label="Latency (p50 / p95 / p99)"
          value={formatLatency(service.latencyP95Ms)}
          hint={`p50: ${formatLatency(service.latencyP50Ms)} • p99: ${formatLatency(service.latencyP99Ms)}`}
          icon={<GitBranch className="h-4 w-4" />}
          accent="cyan"
        />
        <KpiCard
          label="Error Rate"
          value={formatPercent(service.errorRatePercent, 2)}
          hint="OpenTelemetry HTTP/RPC spans"
          icon={<Terminal className="h-4 w-4" />}
          accent={service.errorRatePercent > 2 ? 'critical' : 'blue'}
        />
        <KpiCard
          label="CPU / Memory"
          value={`${formatPercent(service.cpuPercent, 0)} / ${formatPercent(service.memoryPercent, 0)}`}
          hint="Container utilization"
          icon={<Layers className="h-4 w-4" />}
          accent="violet"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="CPU Utilisation">
          <UtilizationAreaChart
            data={serviceMetrics}
            dataKey="cpuPercent"
            label="CPU"
            color="#3b82f6"
            height={190}
          />
        </SectionCard>
        <SectionCard title="Latency Trend (p95)">
          <LatencyTrendChart data={serviceMetrics} height={190} />
        </SectionCard>
        <SectionCard title="Error Rate Trend">
          <ErrorRateChart data={serviceMetrics} height={190} />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Instrumented Endpoints">
          {service.endpoints.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No endpoints reported.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-sentinel-border text-[11px] uppercase text-sentinel-subtle">
                  <th className="pb-2">Endpoint</th>
                  <th className="pb-2">Avg Latency</th>
                  <th className="pb-2">Error Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-border/60">
                {service.endpoints.map((ep) => (
                  <tr key={`${ep.method}-${ep.path}`}>
                    <td className="py-2.5 font-mono text-sentinel-text">
                      <span className="mr-2 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] text-cyan-300">
                        {ep.method}
                      </span>
                      {ep.path}
                    </td>
                    <td className="sentinel-mono-num py-2.5 text-sentinel-muted">
                      {formatLatency(ep.avgLatencyMs)}
                    </td>
                    <td className="sentinel-mono-num py-2.5 text-sentinel-muted">
                      {formatPercent(ep.errorRatePercent, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </SectionCard>

        <SectionCard title="Dependency Topology">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold text-sentinel-muted">
                Upstream Callers ({service.dependents.length})
              </p>
              <div className="space-y-1.5">
                {service.dependents.length === 0 ? (
                  <p className="text-xs text-sentinel-subtle">No upstream callers</p>
                ) : (
                  service.dependents.map((dep) => (
                    <Link
                      key={dep}
                      to={`/services/${dep}`}
                      className="block rounded border border-sentinel-border bg-sentinel-bg/60 px-2.5 py-1.5 font-mono text-xs text-sentinel-text hover:border-cyan-500/40"
                    >
                      {dep} →
                    </Link>
                  ))
                )}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-sentinel-muted">
                Downstream Dependencies ({service.dependencies.length})
              </p>
              <div className="space-y-1.5">
                {service.dependencies.length === 0 ? (
                  <p className="text-xs text-sentinel-subtle">No downstream dependencies</p>
                ) : (
                  service.dependencies.map((dep) => (
                    <Link
                      key={dep}
                      to={`/services/${dep}`}
                      className="block rounded border border-sentinel-border bg-sentinel-bg/60 px-2.5 py-1.5 font-mono text-xs text-sentinel-text hover:border-cyan-500/40"
                    >
                      → {dep}
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Recent OpenTelemetry Logs">
          {logs.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No recent logs captured for this service.</p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-sentinel-border bg-sentinel-bg/80 p-2.5 font-mono text-[11px]"
                >
                  <div className="flex items-center justify-between text-[10px] text-sentinel-subtle">
                    <span
                      className={
                        log.level === 'FATAL' || log.level === 'ERROR'
                          ? 'font-bold text-red-400'
                          : log.level === 'WARN'
                            ? 'font-bold text-amber-300'
                            : 'text-cyan-300'
                      }
                    >
                      [{log.level}] {log.containerName}
                    </span>
                    <span>{formatIsoTime(log.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-sentinel-text">{log.message}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Distributed Trace Summaries">
          {traces.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No trace summaries in active window.</p>
          ) : (
            <div className="space-y-3">
              {traces.map((tr) => (
                <div
                  key={tr.traceId}
                  className="rounded-lg border border-sentinel-border bg-sentinel-bg/70 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">{tr.operation}</span>
                    <span className="sentinel-mono-num text-[11px] font-semibold text-sentinel-text">
                      {formatLatency(tr.durationMs)} ({tr.spanCount} spans)
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-sentinel-subtle">
                    trace_id: {tr.traceId}
                  </p>
                  <div className="mt-2.5 space-y-1.5">
                    {tr.spans.map((sp) => (
                      <div key={sp.spanId} className="flex items-center gap-2 text-[11px]">
                        <span className="w-28 truncate font-mono text-sentinel-muted">
                          {sp.serviceName}
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded bg-sentinel-elevated">
                          <div
                            className={`h-full rounded ${
                              sp.status === 'error'
                                ? 'bg-red-500'
                                : sp.status === 'slow'
                                  ? 'bg-amber-400'
                                  : 'bg-cyan-400'
                            }`}
                            style={{
                              width: `${Math.max(8, Math.min(100, (sp.durationMs / Math.max(1, tr.durationMs)) * 100))}%`,
                            }}
                          />
                        </div>
                        <span className="sentinel-mono-num w-14 text-right text-[10px] text-sentinel-text">
                          {sp.durationMs}ms
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
