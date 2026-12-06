import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, History, Search, XCircle } from 'lucide-react';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import { severityToVariant, StatusBadge } from '@/components/common/StatusBadge';
import { useHistoryQuery, useOperationalMemoryQuery } from '@/hooks/useSentinelData';
import { formatDateTime } from '@/utils/formatters';

export const IncidentHistoryPage: React.FC = () => {
  const historyQuery = useHistoryQuery();
  const memoryQuery = useOperationalMemoryQuery();
  const [query, setQuery] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<string>('all');

  const records = historyQuery.data ?? [];
  const memoryOutcomes = memoryQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((rec) => {
      if (outcomeFilter !== 'all' && rec.finalOutcome !== outcomeFilter) return false;
      if (
        q &&
        !rec.incidentId.toLowerCase().includes(q) &&
        !rec.title.toLowerCase().includes(q) &&
        !rec.rootCauseSummary.toLowerCase().includes(q) &&
        !rec.affectedServices.some((s) => s.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [records, query, outcomeFilter]);

  if (historyQuery.isLoading) {
    return <LoadingPanel label="Loading historical incident archive..." />;
  }

  if (historyQuery.isError) {
    return (
      <BackendErrorState
        title="Incident History Unavailable"
        error={historyQuery.error}
        onRetry={() => void historyQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
    <SectionCard
      title="Historical Incident & Recovery Timeline"
      subtitle="Post-incident records, root causes, recovery outcomes, and verification evidence"
      rightSlot={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sentinel-subtle" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search history, root cause, service..."
              aria-label="Search incident history"
              className="rounded-lg border border-sentinel-border bg-sentinel-bg/80 py-1 pl-8 pr-3 text-xs text-sentinel-text placeholder:text-sentinel-subtle focus:border-cyan-500/60 focus:outline-none"
            />
          </div>
          <select
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            aria-label="Filter by outcome"
            className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-text"
          >
            <option value="all">All Outcomes</option>
            <option value="resolved">Resolved</option>
            <option value="mitigated">Mitigated</option>
            <option value="recovery_failed">Recovery Failed</option>
          </select>
        </div>
      }
    >
      {filtered.length === 0 ? (
        <EmptyState
          title="No historical records found"
          description="No archived incident records matched your filters or none exist yet on the backend."
          icon={<History className="h-5 w-5" />}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-sentinel-border bg-sentinel-bg/70 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-cyan-300">
                      {item.incidentId}
                    </span>
                    <StatusBadge variant={severityToVariant(item.severity)}>
                      {item.severity}
                    </StatusBadge>
                    <StatusBadge
                      variant={
                        item.finalOutcome === 'resolved'
                          ? 'healthy'
                          : item.finalOutcome === 'mitigated'
                            ? 'info'
                            : 'critical'
                      }
                    >
                      {item.finalOutcome.replace('_', ' ')}
                    </StatusBadge>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-sentinel-text">{item.title}</h3>
                </div>

                <div className="text-right text-[11px] text-sentinel-muted">
                  <p className="flex items-center justify-end gap-1 font-mono text-sentinel-text">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    Resolved in {item.resolutionDurationMinutes}m
                  </p>
                  <p className="mt-0.5">
                    {formatDateTime(item.detectedAt)} → {formatDateTime(item.resolvedAt)}
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="space-y-2.5 lg:col-span-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                      Identified Root Cause
                    </p>
                    <p className="mt-1 text-xs text-sentinel-text">{item.rootCauseSummary}</p>
                  </div>

                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                      Historical Evidence
                    </p>
                    <ul className="mt-1 space-y-1 font-mono text-[11px] text-sentinel-muted">
                      {item.evidenceSummary.map((ev, idx) => (
                        <li key={idx}>• {ev}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {item.affectedServices.map((svc) => (
                      <span
                        key={svc}
                        className="rounded border border-sentinel-border bg-sentinel-elevated px-2 py-0.5 font-mono text-[10px] text-sentinel-muted"
                      >
                        {svc}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                    Recovery Attempts ({item.recoveryAttempts.length})
                  </p>
                  <div className="space-y-2">
                    {item.recoveryAttempts.map((attempt, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-sentinel-border bg-sentinel-surface/80 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-violet-300">
                            {attempt.actionKey}
                          </span>
                          {attempt.outcome === 'succeeded' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Succeeded
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-red-300">
                              <XCircle className="h-3 w-3" /> {attempt.outcome}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-sentinel-text">{attempt.label}</p>
                        <p className="mt-0.5 text-[10px] text-sentinel-subtle">
                          {formatDateTime(attempt.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </SectionCard>

    <SectionCard
      title="Operational Memory (Verified Remediation Outcomes)"
      subtitle="Grounded historical outcomes retrieved by Neural Engine 2 (only verified RECOVERED outcomes marked effective)"
    >
      {memoryOutcomes.length === 0 ? (
        <EmptyState
          title="No verified operational memory entries yet"
          description="Operational memory records outcomes once recovery verification completes."
          icon={<History className="h-5 w-5" />}
        />
      ) : (
        <div className="space-y-3">
          {memoryOutcomes.map((mem, idx) => (
            <div
              key={`${mem.incident_id}-${idx}`}
              className="rounded-xl border border-sentinel-border bg-sentinel-bg/70 p-3.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-cyan-300">{mem.service_name}</span>
                  <span className="font-mono text-violet-300">{mem.action_key}</span>
                  <StatusBadge variant={mem.effective ? 'healthy' : 'critical'}>
                    {mem.effective ? `EFFECTIVE (${mem.verification_status})` : `INEFFECTIVE (${mem.verification_status})`}
                  </StatusBadge>
                </div>
                <span className="font-mono text-[11px] text-sentinel-muted">
                  Health {mem.pre_health_score} → {mem.post_health_score} · {formatDateTime(mem.recorded_at)}
                </span>
              </div>
              <p className="mt-1.5 text-sentinel-text">{mem.primary_root_cause}</p>
              {mem.lessons_learned && (
                <p className="mt-1 text-[11px] text-sentinel-muted">{mem.lessons_learned}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
    </div>
  );
};
