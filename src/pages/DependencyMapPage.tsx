import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Network } from 'lucide-react';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import { healthToVariant, StatusBadge } from '@/components/common/StatusBadge';
import { useMonitoringDependenciesQuery, useServicesQuery } from '@/hooks/useSentinelData';
import { HealthStatus, Service } from '@/types/sentinel';
import { formatLatency, formatPercent } from '@/utils/formatters';

interface NodeCoord {
  x: number;
  y: number;
}

const HEALTH_STROKE: Record<HealthStatus, string> = {
  healthy: '#10b981',
  degraded: '#f59e0b',
  critical: '#ef4444',
  unknown: '#64748b',
};

/**
 * Computes deterministic left-to-right topological layout coordinates for any service graph.
 */
function computeGraphLayout(services: Service[]): {
  positions: Record<string, NodeCoord>;
  width: number;
  height: number;
} {
  const depthMap = new Map<string, number>();
  const serviceSet = new Set(services.map((s) => s.id));

  // Assign depth by caller hierarchy (edge nodes at 0, leaf dependencies further right)
  const getDepth = (id: string, visiting = new Set<string>()): number => {
    if (depthMap.has(id)) return depthMap.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const svc = services.find((s) => s.id === id);
    if (!svc || svc.dependents.length === 0) {
      depthMap.set(id, 0);
      return 0;
    }
    const validCallers = svc.dependents.filter((d) => serviceSet.has(d));
    const depth =
      validCallers.length === 0
        ? 0
        : 1 + Math.max(...validCallers.map((caller) => getDepth(caller, visiting)));
    depthMap.set(id, depth);
    return depth;
  };

  services.forEach((s) => getDepth(s.id));

  const columns = new Map<number, Service[]>();
  services.forEach((svc) => {
    const col = depthMap.get(svc.id) ?? 0;
    const list = columns.get(col) ?? [];
    list.push(svc);
    columns.set(col, list);
  });

  const sortedCols = Array.from(columns.keys()).sort((a, b) => a - b);
  const maxRows = Math.max(1, ...Array.from(columns.values()).map((c) => c.length));
  const width = Math.max(760, sortedCols.length * 220 + 60);
  const height = Math.max(380, maxRows * 96 + 60);

  const positions: Record<string, NodeCoord> = {};
  sortedCols.forEach((colKey, colIdx) => {
    const list = columns.get(colKey) ?? [];
    const x = 110 + colIdx * ((width - 220) / Math.max(1, sortedCols.length - 1 || 1));
    const stepY = height / (list.length + 1);
    list.forEach((svc, rowIdx) => {
      positions[svc.id] = { x, y: stepY * (rowIdx + 1) };
    });
  });

  return { positions, width, height };
}

export const DependencyMapPage: React.FC = () => {
  const servicesQuery = useServicesQuery();
  const monTopoQuery = useMonitoringDependenciesQuery();
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [highlightImpactPath, setHighlightImpactPath] = useState(true);

  const services = servicesQuery.data ?? [];
  const monTopoEdges = monTopoQuery.data?.edges ?? [];
  const edgeKindLookup = useMemo(() => {
    const map = new Map<string, { kind: 'observed' | 'inferred'; edgeType: string; fails: number }>();
    monTopoEdges.forEach((e) => {
      map.set(`${e.source}->${e.target}`, {
        kind: e.relationship_kind,
        edgeType: e.edge_type,
        fails: e.failure_events,
      });
    });
    return map;
  }, [monTopoEdges]);

  const serviceMap = useMemo(() => {
    const map = new Map<string, Service>();
    services.forEach((s) => map.set(s.id, s));
    return map;
  }, [services]);

  const selectedService =
    serviceMap.get(selectedServiceId) ?? services[0] ?? null;

  const { positions, width, height } = useMemo(
    () => computeGraphLayout(services),
    [services]
  );

  const impactedUpstreamIds = useMemo(() => {
    if (!selectedService) return new Set<string>();
    const visited = new Set<string>();
    const queue = [selectedService.id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const svc = serviceMap.get(current);
      if (!svc) continue;
      for (const caller of svc.dependents) {
        if (!visited.has(caller)) {
          visited.add(caller);
          queue.push(caller);
        }
      }
    }
    return visited;
  }, [selectedService, serviceMap]);

  if (servicesQuery.isLoading) {
    return <LoadingPanel label="Rendering live service dependency graph..." />;
  }

  if (servicesQuery.isError) {
    return (
      <BackendErrorState
        title="Service Dependency Graph Unavailable"
        error={servicesQuery.error}
        onRetry={() => void servicesQuery.refetch()}
      />
    );
  }

  if (services.length === 0) {
    return (
      <EmptyState
        title="No dependency topology available"
        description="Once services report OpenTelemetry spans to the backend, their dependency graph renders here."
        icon={<Network className="h-5 w-5" />}
      />
    );
  }

  const edges: Array<{ from: string; to: string }> = [];
  services.forEach((svc) => {
    svc.dependencies.forEach((dep) => {
      if (positions[svc.id] && positions[dep]) {
        edges.push({ from: svc.id, to: dep });
      }
    });
  });

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <SectionCard
        title="Interactive Service Dependency Graph"
        subtitle="Select any node to inspect upstream callers, downstream dependencies, and blast radius"
        className="xl:col-span-2"
        rightSlot={
          <label className="flex cursor-pointer items-center gap-2 text-xs text-sentinel-muted">
            <input
              type="checkbox"
              checked={highlightImpactPath}
              onChange={(e) => setHighlightImpactPath(e.target.checked)}
              className="rounded border-sentinel-border bg-sentinel-bg accent-cyan-400"
            />
            Highlight Impact Paths
          </label>
        }
      >
        <div className="overflow-x-auto rounded-lg border border-sentinel-border bg-[#070b14] p-2">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-[420px] w-full min-w-[680px]"
            role="img"
            aria-label="Service dependency topology map"
          >
            <defs>
              <marker
                id="arrow-default"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
              <marker
                id="arrow-impact"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#06b6d4" />
              </marker>
              <marker
                id="arrow-critical"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const a = positions[edge.from]!;
              const b = positions[edge.to]!;
              const fromSvc = serviceMap.get(edge.from);
              const toSvc = serviceMap.get(edge.to);
              const isSelectedEdge =
                selectedService &&
                (edge.from === selectedService.id ||
                  edge.to === selectedService.id ||
                  (highlightImpactPath &&
                    (impactedUpstreamIds.has(edge.from) || edge.from === selectedService.id) &&
                    (impactedUpstreamIds.has(edge.to) || edge.to === selectedService.id)));

              const isCriticalFlow =
                fromSvc?.health === 'critical' || toSvc?.health === 'critical';

              const stroke = isCriticalFlow
                ? '#ef4444'
                : isSelectedEdge
                  ? '#06b6d4'
                  : '#334155';

              const markerId = isCriticalFlow
                ? 'url(#arrow-critical)'
                : isSelectedEdge
                  ? 'url(#arrow-impact)'
                  : 'url(#arrow-default)';

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy) || 1;
              const x1 = a.x + (dx / dist) * 66;
              const y1 = a.y + (dy / dist) * 66;
              const x2 = b.x - (dx / dist) * 68;
              const y2 = b.y - (dy / dist) * 68;

              const edgeMeta = edgeKindLookup.get(`${edge.from}->${edge.to}`);
              const isInferred = edgeMeta?.kind === 'inferred';

              return (
                <line
                  key={`${edge.from}->${edge.to}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isInferred ? '#f59e0b' : stroke}
                  strokeWidth={isSelectedEdge || isCriticalFlow ? 2.2 : 1.3}
                  strokeOpacity={isSelectedEdge || isCriticalFlow ? 0.92 : 0.6}
                  strokeDasharray={isCriticalFlow || isInferred ? '5 4' : undefined}
                  markerEnd={markerId}
                />
              );
            })}

            {services.map((svc) => {
              const pos = positions[svc.id];
              if (!pos) return null;
              const isSelected = selectedService?.id === svc.id;
              const isImpacted = highlightImpactPath && impactedUpstreamIds.has(svc.id);
              const strokeColor = HEALTH_STROKE[svc.health];

              return (
                <g
                  key={svc.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => setSelectedServiceId(svc.id)}
                  className="cursor-pointer"
                >
                  <rect
                    x={-68}
                    y={-28}
                    width={136}
                    height={56}
                    rx={10}
                    fill={isSelected ? '#162544' : '#0f172a'}
                    stroke={isSelected ? '#06b6d4' : isImpacted ? '#f59e0b' : strokeColor}
                    strokeWidth={isSelected ? 2.5 : 1.6}
                  />
                  <circle cx={-52} cy={-9} r={4.5} fill={strokeColor} />
                  <text
                    x={-42}
                    y={-5}
                    fill="#e6edf7"
                    fontSize="11"
                    fontWeight="600"
                    fontFamily="Inter, sans-serif"
                  >
                    {svc.name}
                  </text>
                  <text
                    x={-52}
                    y={14}
                    fill="#8ea0bc"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {svc.latencyP95Ms}ms • {svc.errorRatePercent.toFixed(1)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-sentinel-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Healthy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Degraded / Impact Path
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-cyan-400" /> Selected Dependency Edge
          </span>
        </div>
      </SectionCard>

      <SectionCard
        title={selectedService ? selectedService.name : 'Service Node Details'}
        subtitle={
          selectedService
            ? `${selectedService.version} • ${selectedService.environment}`
            : undefined
        }
      >
        {selectedService ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <StatusBadge variant={healthToVariant(selectedService.health)}>
                {selectedService.health}
              </StatusBadge>
              <Link
                to={`/services/${selectedService.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
              >
                Open Service Detail <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs">
              <div>
                <span className="text-[10px] uppercase text-sentinel-subtle">p95 Latency</span>
                <p className="sentinel-mono-num font-semibold text-sentinel-text">
                  {formatLatency(selectedService.latencyP95Ms)}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase text-sentinel-subtle">Error Rate</span>
                <p className="sentinel-mono-num font-semibold text-sentinel-text">
                  {formatPercent(selectedService.errorRatePercent, 2)}
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase text-sentinel-subtle">Throughput</span>
                <p className="sentinel-mono-num font-semibold text-sentinel-text">
                  {selectedService.requestRateRps} rps
                </p>
              </div>
              <div>
                <span className="text-[10px] uppercase text-sentinel-subtle">Availability</span>
                <p className="sentinel-mono-num font-semibold text-sentinel-text">
                  {formatPercent(selectedService.availabilityPercent, 2)}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-sentinel-text">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                Potential Upstream Impact Paths ({impactedUpstreamIds.size})
              </p>
              {impactedUpstreamIds.size === 0 ? (
                <p className="text-xs text-sentinel-subtle">
                  No upstream callers depend on this node.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(impactedUpstreamIds).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setSelectedServiceId(id)}
                      className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-200 hover:bg-amber-500/20"
                    >
                      {id}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-sentinel-border pt-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase text-sentinel-subtle">
                  Upstream Callers
                </p>
                <div className="space-y-1">
                  {selectedService.dependents.length === 0 ? (
                    <span className="text-xs text-sentinel-subtle">None</span>
                  ) : (
                    selectedService.dependents.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedServiceId(d)}
                        className="block w-full rounded border border-sentinel-border bg-sentinel-bg/60 px-2 py-1 text-left font-mono text-[11px] text-sentinel-text hover:border-cyan-500/40"
                      >
                        {d}
                      </button>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase text-sentinel-subtle">
                  Downstream Deps
                </p>
                <div className="space-y-1">
                  {selectedService.dependencies.length === 0 ? (
                    <span className="text-xs text-sentinel-subtle">None</span>
                  ) : (
                    selectedService.dependencies.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setSelectedServiceId(d)}
                        className="block w-full rounded border border-sentinel-border bg-sentinel-bg/60 px-2 py-1 text-left font-mono text-[11px] text-sentinel-text hover:border-cyan-500/40"
                      >
                        {d}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </SectionCard>

      {/* Observed vs Inferred Relationships Ledger */}
      {monTopoEdges.length > 0 && (
        <SectionCard
          title="Monitored Dependency Relationships (Observed vs Inferred)"
          subtitle="Runtime span calls are labeled OBSERVED; static/config links are labeled INFERRED"
          className="xl:col-span-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {monTopoEdges.map((edge) => (
              <div
                key={`${edge.source}->${edge.target}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-sentinel-border bg-sentinel-bg/60 px-3 py-2 text-xs"
              >
                <div className="min-w-0 font-mono text-[11px] text-sentinel-text">
                  <span>{edge.source}</span>
                  <span className="text-sentinel-subtle"> -&gt; </span>
                  <span className="text-cyan-300">{edge.target}</span>
                  <p className="text-[10px] text-sentinel-muted">
                    type={edge.edge_type} • calls={edge.observed_calls} • failures={edge.failure_events}
                  </p>
                </div>
                <StatusBadge variant={edge.relationship_kind === 'observed' ? 'healthy' : 'degraded'}>
                  {edge.relationship_kind.toUpperCase()}
                </StatusBadge>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
};
