import React, { useMemo, useState } from 'react';
import {
  Activity,
  Container as ContainerIcon,
  Cpu,
  HardDrive,
  Network,
  RotateCw,
  X,
} from 'lucide-react';
import {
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
import { useContainersQuery, useHostHealthQuery } from '@/hooks/useSentinelData';
import { Container } from '@/types/sentinel';
import { formatPercent, formatUptime } from '@/utils/formatters';

export const InfrastructurePage: React.FC = () => {
  const containersQuery = useContainersQuery();
  const hostQuery = useHostHealthQuery();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const containers = containersQuery.data ?? [];
  const host = hostQuery.data;

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return containers;
    return containers.filter((c) => c.health === statusFilter);
  }, [containers, statusFilter]);

  const selectedContainer: Container | null = useMemo(
    () => containers.find((c) => c.id === selectedId) ?? containers[0] ?? null,
    [containers, selectedId]
  );

  if (containersQuery.isLoading) {
    return <LoadingPanel label="Loading Docker container telemetry..." />;
  }

  if (containersQuery.isError) {
    return (
      <BackendErrorState
        title="Docker Infrastructure Telemetry Unavailable"
        error={containersQuery.error}
        onRetry={() => void containersQuery.refetch()}
      />
    );
  }

  if (containers.length === 0) {
    return (
      <div className="space-y-5">
        {host && (
          <SectionCard
            title="Live Host & Database Capacity"
            subtitle={`Origin: ${host.telemetry_origin} • Observed ${host.observed_at}`}
            rightSlot={
              <StatusBadge variant={host.data_classification === 'LIVE' ? 'healthy' : 'degraded'}>
                {host.data_classification}
              </StatusBadge>
            }
          >
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label="Host CPU & Load"
                value={host.cpu_percent !== null ? formatPercent(host.cpu_percent) : 'UNAVAILABLE'}
                hint={`Load 1m: ${host.load_1m ?? 'N/A'} across ${host.cpu_count} vCPUs`}
                icon={<Cpu className="h-4 w-4" />}
                accent={host.cpu_percent !== null && host.cpu_percent > 80 ? 'warning' : 'cyan'}
              />
              <KpiCard
                label="Host Memory"
                value={host.memory_percent !== null ? formatPercent(host.memory_percent) : 'UNAVAILABLE'}
                hint={
                  host.memory_used_mb !== null && host.memory_total_mb !== null
                    ? `${Math.round(host.memory_used_mb)} / ${Math.round(host.memory_total_mb)} MB`
                    : 'Linux /proc/meminfo unavailable on this OS'
                }
                icon={<HardDrive className="h-4 w-4" />}
                accent="violet"
              />
              <KpiCard
                label="Disk Utilization"
                value={host.disk_percent !== null ? formatPercent(host.disk_percent) : 'UNAVAILABLE'}
                hint={
                  host.disk_free_gb !== null && host.disk_total_gb !== null
                    ? `${host.disk_free_gb} GB free of ${host.disk_total_gb} GB`
                    : 'Disk telemetry unavailable'
                }
                icon={<HardDrive className="h-4 w-4" />}
                accent={host.disk_percent !== null && host.disk_percent > 85 ? 'critical' : 'blue'}
              />
              <KpiCard
                label="Database Readiness"
                value={host.database_healthy === true ? 'CONNECTED' : host.database_healthy === false ? 'DEGRADED' : 'UNKNOWN'}
                hint={`Docker socket mounted: ${host.docker_socket_mounted ? 'Yes' : 'No (Zero-Socket Policy)'}`}
                icon={<Activity className="h-4 w-4" />}
                accent={host.database_healthy ? 'healthy' : 'critical'}
              />
            </div>
          </SectionCard>
        )}
        <EmptyState
          title="Container-Level Telemetry Not Active (UNAVAILABLE)"
          description="No container runtime metrics have been ingested yet, and Docker socket mounting is disabled by security policy. Push explicit container attributes via OTLP/telemetry or inspect live host metrics above."
          icon={<ContainerIcon className="h-5 w-5" />}
        />
      </div>
    );
  }

  const avgCpu = containers.reduce((sum, c) => sum + c.cpuPercent, 0) / containers.length;
  const totalMemUsed = containers.reduce((sum, c) => sum + c.memoryUsageMb, 0);
  const totalMemLimit = containers.reduce((sum, c) => sum + c.memoryLimitMb, 0);
  const totalRestarts = containers.reduce((sum, c) => sum + c.restartCount, 0);
  const totalNetMbps = containers.reduce((sum, c) => sum + c.networkRxMbps + c.networkTxMbps, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Docker Containers"
          value={containers.length}
          hint={`${containers.filter((c) => c.health === 'healthy').length} healthy • ${containers.filter((c) => c.health !== 'healthy').length} attention`}
          icon={<ContainerIcon className="h-4 w-4" />}
          accent="blue"
        />
        <KpiCard
          label="Mean Container CPU"
          value={formatPercent(avgCpu)}
          hint="CFS quota monitored"
          icon={<Cpu className="h-4 w-4" />}
          accent={avgCpu > 75 ? 'warning' : 'cyan'}
        />
        <KpiCard
          label="Allocated Memory"
          value={`${(totalMemUsed / 1024).toFixed(1)} GB`}
          hint={`of ${(totalMemLimit / 1024).toFixed(1)} GB cluster limit`}
          icon={<HardDrive className="h-4 w-4" />}
          accent="violet"
        />
        <KpiCard
          label="Network I/O & Restarts"
          value={`${totalNetMbps.toFixed(1)} Mbps`}
          hint={`${totalRestarts} total container restarts`}
          icon={<Network className="h-4 w-4" />}
          accent={totalRestarts > 2 ? 'critical' : 'healthy'}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          title="Docker Container Fleet"
          subtitle="Click any container to inspect resource charts and runtime metadata"
          className="xl:col-span-2"
          rightSlot={
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter containers by health"
              className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-text"
            >
              <option value="all">All Health States</option>
              <option value="healthy">Healthy</option>
              <option value="degraded">Degraded</option>
              <option value="critical">Critical</option>
            </select>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-sentinel-border text-[11px] uppercase tracking-wider text-sentinel-subtle">
                  <th className="pb-2.5 pr-3">Container</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 pr-3">CPU</th>
                  <th className="pb-2.5 pr-3">Memory</th>
                  <th className="pb-2.5 pr-3">Net RX / TX</th>
                  <th className="pb-2.5 pr-3">Restarts</th>
                  <th className="pb-2.5">Uptime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-border/60">
                {filtered.map((c) => {
                  const active = selectedContainer?.id === c.id;
                  const memPct = c.memoryLimitMb > 0 ? (c.memoryUsageMb / c.memoryLimitMb) * 100 : 0;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer transition ${
                        active ? 'bg-cyan-500/10' : 'hover:bg-sentinel-elevated/50'
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-sentinel-text">{c.name}</p>
                        <p className="font-mono text-[10px] text-sentinel-subtle">{c.image}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge variant={healthToVariant(c.health)}>{c.status}</StatusBadge>
                      </td>
                      <td className="sentinel-mono-num py-3 pr-3">
                        <span
                          className={
                            c.cpuPercent > 85
                              ? 'font-semibold text-red-300'
                              : c.cpuPercent > 65
                                ? 'text-amber-300'
                                : 'text-sentinel-text'
                          }
                        >
                          {formatPercent(c.cpuPercent)}
                        </span>
                      </td>
                      <td className="sentinel-mono-num py-3 pr-3 text-sentinel-text">
                        {c.memoryUsageMb} / {c.memoryLimitMb} MB
                        <span className="block text-[10px] text-sentinel-subtle">
                          ({memPct.toFixed(0)}%)
                        </span>
                      </td>
                      <td className="sentinel-mono-num py-3 pr-3 text-sentinel-muted">
                        {c.networkRxMbps} / {c.networkTxMbps} Mbps
                      </td>
                      <td className="sentinel-mono-num py-3 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            c.restartCount > 0 ? 'text-amber-300' : 'text-sentinel-muted'
                          }`}
                        >
                          <RotateCw className="h-3 w-3" />
                          {c.restartCount}
                        </span>
                      </td>
                      <td className="sentinel-mono-num py-3 text-sentinel-muted">
                        {formatUptime(c.uptimeSeconds)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title={selectedContainer ? selectedContainer.name : 'Container Inspector'}
          subtitle={
            selectedContainer
              ? `ID: ${selectedContainer.shortId} • Host: ${selectedContainer.hostNode}`
              : undefined
          }
          rightSlot={
            selectedId ? (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Reset container selection"
                className="rounded p-1 text-sentinel-muted hover:bg-sentinel-elevated hover:text-sentinel-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null
          }
        >
          {selectedContainer ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase text-sentinel-subtle">Service</span>
                  <p className="font-medium text-cyan-300">{selectedContainer.serviceName}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-sentinel-subtle">Health</span>
                  <div className="mt-0.5">
                    <StatusBadge variant={healthToVariant(selectedContainer.health)}>
                      <Activity className="h-3 w-3" />
                      {selectedContainer.health}
                    </StatusBadge>
                  </div>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-sentinel-subtle">Ports</span>
                  <p className="font-mono text-[11px] text-sentinel-text">
                    {selectedContainer.ports.join(', ') || 'None'}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-sentinel-subtle">Uptime</span>
                  <p className="sentinel-mono-num text-sentinel-text">
                    {formatUptime(selectedContainer.uptimeSeconds)}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-sentinel-muted">
                  Container CPU History (%)
                </p>
                <UtilizationAreaChart
                  data={selectedContainer.metricHistory}
                  dataKey="cpuPercent"
                  label="Container CPU"
                  color="#06b6d4"
                  height={160}
                />
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium text-sentinel-muted">
                  Container Latency Trend (ms)
                </p>
                <LatencyTrendChart data={selectedContainer.metricHistory} height={150} />
              </div>
            </div>
          ) : (
            <p className="text-xs text-sentinel-muted">Select a container to inspect.</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
