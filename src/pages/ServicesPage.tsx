import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search, Server } from 'lucide-react';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import { healthToVariant, StatusBadge } from '@/components/common/StatusBadge';
import { useServicesQuery } from '@/hooks/useSentinelData';
import { HealthStatus } from '@/types/sentinel';
import { formatLatency, formatPercent } from '@/utils/formatters';

export const ServicesPage: React.FC = () => {
  const servicesQuery = useServicesQuery();
  const [query, setQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<'all' | HealthStatus>('all');

  const services = servicesQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((svc) => {
      if (healthFilter !== 'all' && svc.health !== healthFilter) return false;
      if (q && !svc.name.toLowerCase().includes(q) && !svc.version.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [services, query, healthFilter]);

  if (servicesQuery.isLoading) {
    return <LoadingPanel label="Loading monitored microservices..." />;
  }

  if (servicesQuery.isError) {
    return (
      <BackendErrorState
        title="Monitored Services Unavailable"
        error={servicesQuery.error}
        onRetry={() => void servicesQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="Monitored Application Services"
        subtitle="OpenTelemetry-instrumented Docker microservices and datastores"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sentinel-subtle" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter services..."
                aria-label="Filter services"
                className="rounded-lg border border-sentinel-border bg-sentinel-bg/80 py-1 pl-8 pr-3 text-xs text-sentinel-text placeholder:text-sentinel-subtle focus:border-cyan-500/60 focus:outline-none"
              />
            </div>
            <select
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value as 'all' | HealthStatus)}
              aria-label="Filter by service health"
              className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-text"
            >
              <option value="all">All Health</option>
              <option value="healthy">Healthy</option>
              <option value="degraded">Degraded</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            title="No monitored services found"
            description="No services matched your filter or none are registered on /services yet."
            icon={<Server className="h-5 w-5" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((svc) => (
              <div
                key={svc.id}
                className="flex flex-col justify-between rounded-xl border border-sentinel-border bg-sentinel-bg/70 p-4 transition hover:border-cyan-500/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-sentinel-text">{svc.name}</h3>
                        <span className="rounded border border-sentinel-border bg-sentinel-elevated px-1.5 py-0.5 font-mono text-[10px] text-sentinel-muted">
                          {svc.version}
                        </span>
                        <StatusBadge
                          variant={
                            svc.dataClassification === 'SYNTHETIC_TEST' ||
                            svc.environment === 'simulation-lab' ||
                            svc.id.startsWith('demo-') ||
                            svc.id.startsWith('sim-')
                              ? 'degraded'
                              : svc.dataClassification === 'STALE'
                                ? 'neutral'
                                : svc.dataClassification === 'UNAVAILABLE'
                                  ? 'critical'
                                  : 'info'
                          }
                        >
                          {svc.dataClassification && svc.dataClassification !== 'UNKNOWN'
                            ? svc.dataClassification
                            : svc.environment === 'simulation-lab' || svc.id.startsWith('demo-') || svc.id.startsWith('sim-')
                              ? 'SYNTHETIC_TEST'
                              : 'LIVE'}
                        </StatusBadge>
                      </div>
                      <p className="mt-0.5 text-[11px] text-sentinel-subtle">{svc.environment}</p>
                    </div>
                    <StatusBadge variant={healthToVariant(svc.health)}>{svc.health}</StatusBadge>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-lg border border-sentinel-border/80 bg-sentinel-surface/70 p-2.5 text-xs">
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">Availability</span>
                      <span className="sentinel-mono-num font-semibold text-sentinel-text">
                        {formatPercent(svc.availabilityPercent, 2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">Req Rate</span>
                      <span className="sentinel-mono-num font-semibold text-sentinel-text">
                        {svc.requestRateRps} rps
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">p95 Latency</span>
                      <span className="sentinel-mono-num font-semibold text-cyan-300">
                        {formatLatency(svc.latencyP95Ms)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">Error Rate</span>
                      <span
                        className={`sentinel-mono-num font-semibold ${
                          svc.errorRatePercent > 2 ? 'text-red-300' : 'text-sentinel-text'
                        }`}
                      >
                        {formatPercent(svc.errorRatePercent, 2)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">CPU</span>
                      <span className="sentinel-mono-num font-semibold text-sentinel-text">
                        {formatPercent(svc.cpuPercent)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-sentinel-subtle">Memory</span>
                      <span className="sentinel-mono-num font-semibold text-sentinel-text">
                        {formatPercent(svc.memoryPercent)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3">
                    <p className="text-[10px] uppercase tracking-wider text-sentinel-subtle">
                      Dependencies ({svc.dependencies.length})
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {svc.dependencies.length === 0 ? (
                        <span className="text-[11px] text-sentinel-subtle">None</span>
                      ) : (
                        svc.dependencies.map((dep) => (
                          <Link
                            key={dep}
                            to={`/services/${dep}`}
                            className="rounded border border-sentinel-border bg-sentinel-elevated/80 px-2 py-0.5 font-mono text-[10px] text-sentinel-muted hover:border-cyan-500/40 hover:text-cyan-200"
                          >
                            {dep}
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-sentinel-border/80 pt-3">
                  <span className="text-[11px] text-sentinel-subtle">
                    {svc.endpoints.length} instrumented endpoints
                  </span>
                  <Link
                    to={`/services/${svc.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                  >
                    Inspect service <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
};
