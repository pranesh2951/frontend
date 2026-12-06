import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, ArrowUpRight, Search, ShieldCheck } from 'lucide-react';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import {
  incidentStatusToVariant,
  severityToVariant,
  StatusBadge,
} from '@/components/common/StatusBadge';
import { useIncidentsQuery } from '@/hooks/useSentinelData';
import { IncidentSeverity, IncidentStatus } from '@/types/sentinel';
import { formatDateTime } from '@/utils/formatters';

type SortField = 'detectionTime' | 'severity' | 'status' | 'id';

const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const IncidentsPage: React.FC = () => {
  const incidentsQuery = useIncidentsQuery();

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | IncidentSeverity>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | IncidentStatus>('all');
  const [sortField, setSortField] = useState<SortField>('detectionTime');
  const [sortAsc, setSortAsc] = useState(false);

  const incidents = incidentsQuery.data ?? [];

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = incidents.filter((inc) => {
      if (severityFilter !== 'all' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'all' && inc.status !== statusFilter) return false;
      if (
        q &&
        !inc.id.toLowerCase().includes(q) &&
        !inc.title.toLowerCase().includes(q) &&
        !inc.affectedService.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'detectionTime') {
        cmp = new Date(a.detectionTime).getTime() - new Date(b.detectionTime).getTime();
      } else if (sortField === 'severity') {
        cmp = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
      } else if (sortField === 'status') {
        cmp = a.status.localeCompare(b.status);
      } else {
        cmp = a.id.localeCompare(b.id);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [incidents, search, severityFilter, statusFilter, sortField, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  if (incidentsQuery.isLoading) {
    return <LoadingPanel label="Loading incidents from backend..." />;
  }

  if (incidentsQuery.isError) {
    return (
      <BackendErrorState
        title="Incident Feed Unavailable"
        error={incidentsQuery.error}
        onRetry={() => void incidentsQuery.refetch()}
      />
    );
  }

  return (
    <SectionCard
      title="Incident Management"
      subtitle="Active and triaged OpenTelemetry infrastructure incidents"
      rightSlot={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sentinel-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, title, service..."
              aria-label="Search incidents"
              className="rounded-lg border border-sentinel-border bg-sentinel-bg/80 py-1 pl-8 pr-3 text-xs text-sentinel-text placeholder:text-sentinel-subtle focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'all' | IncidentSeverity)}
            aria-label="Filter by severity"
            className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-text"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | IncidentStatus)}
            aria-label="Filter by status"
            className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-text"
          >
            <option value="all">All Statuses</option>
            <option value="detected">Detected</option>
            <option value="investigating">Investigating</option>
            <option value="identified">Identified</option>
            <option value="recovering">Recovering</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      }
    >
      {filteredAndSorted.length === 0 ? (
        <EmptyState
          title="No incidents in current view"
          description="No active incidents reported by the Sentinel backend or matching current filters."
          icon={<ShieldCheck className="h-5 w-5 text-emerald-400" />}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sentinel-border text-[11px] uppercase tracking-wider text-sentinel-subtle">
                <th className="pb-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-sentinel-text"
                  >
                    Incident ID <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-2.5 pr-3">Title</th>
                <th className="pb-2.5 pr-3">Affected Service</th>
                <th className="pb-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('severity')}
                    className="inline-flex items-center gap-1 hover:text-sentinel-text"
                  >
                    Severity <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-sentinel-text"
                  >
                    Status <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-2.5 pr-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('detectionTime')}
                    className="inline-flex items-center gap-1 hover:text-sentinel-text"
                  >
                    Detected <ArrowDownUp className="h-3 w-3" />
                  </button>
                </th>
                <th className="pb-2.5 pr-3">Priority</th>
                <th className="pb-2.5 pr-3">Root-Cause</th>
                <th className="pb-2.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-border/60">
              {filteredAndSorted.map((inc) => (
                <tr key={inc.id} className="hover:bg-sentinel-elevated/40">
                  <td className="py-3 pr-3 font-mono font-semibold text-cyan-300">
                    <Link to={`/incidents/${inc.id}`} className="hover:underline">
                      {inc.id}
                    </Link>
                  </td>
                  <td className="py-3 pr-3 font-medium text-sentinel-text">{inc.title}</td>
                  <td className="py-3 pr-3 font-mono text-sentinel-muted">
                    {inc.affectedService}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge variant={severityToVariant(inc.severity)}>
                      {inc.severity}
                    </StatusBadge>
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge variant={incidentStatusToVariant(inc.status)}>
                      {inc.status}
                    </StatusBadge>
                  </td>
                  <td className="sentinel-mono-num py-3 pr-3 text-sentinel-muted">
                    {formatDateTime(inc.detectionTime)}
                  </td>
                  <td className="py-3 pr-3 font-mono font-semibold text-sentinel-text">
                    {inc.assignedPriority}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge
                      variant={
                        inc.rootCauseStatus === 'confirmed'
                          ? 'healthy'
                          : inc.rootCauseStatus === 'hypothesized'
                            ? 'violet'
                            : 'neutral'
                      }
                    >
                      {inc.rootCauseStatus}
                    </StatusBadge>
                  </td>
                  <td className="py-3 text-right">
                    <Link
                      to={`/incidents/${inc.id}`}
                      className="inline-flex items-center gap-1 rounded border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/40"
                    >
                      Detail <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
};
