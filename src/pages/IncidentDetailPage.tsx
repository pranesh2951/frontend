import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowLeft,
  Bot,
  CheckCircle2,
  GitBranch,
  ShieldAlert,
} from 'lucide-react';
import { ErrorRateChart, LatencyTrendChart } from '@/components/charts/TelemetryCharts';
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
import {
  useIncidentDetailQuery,
  useLogsQuery,
  useMonitoringEvidenceQuery,
  useTracesQuery,
} from '@/hooks/useSentinelData';
import { formatDateTime, formatIsoTime, formatLatency } from '@/utils/formatters';

export const IncidentDetailPage: React.FC = () => {
  const { incidentId } = useParams<{ incidentId: string }>();

  const incidentQuery = useIncidentDetailQuery(incidentId);
  const evidenceQuery = useMonitoringEvidenceQuery(incidentId);
  const logsQuery = useLogsQuery();
  const tracesQuery = useTracesQuery();

  if (incidentQuery.isLoading) {
    return <LoadingPanel label="Loading incident dossier..." />;
  }

  if (incidentQuery.isError) {
    return (
      <BackendErrorState
        title="Incident Detail Unavailable"
        error={incidentQuery.error}
        onRetry={() => void incidentQuery.refetch()}
      />
    );
  }

  const incident = incidentQuery.data;
  if (!incident) {
    return (
      <EmptyState
        title="Incident not found"
        description={`Incident "${incidentId}" was not found on the backend.`}
        action={
          <Link
            to="/incidents"
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200"
          >
            Back to Incidents
          </Link>
        }
      />
    );
  }

  const relatedLogs = (logsQuery.data ?? []).filter((l) =>
    incident.relatedLogIds.includes(l.id)
  );
  const relatedTraces = (tracesQuery.data ?? []).filter((t) =>
    incident.relatedTraceIds.includes(t.traceId)
  );

  return (
    <div className="space-y-5">
      <div className="sentinel-panel flex flex-col justify-between gap-4 p-4 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/incidents"
              className="inline-flex items-center gap-1 rounded border border-sentinel-border bg-sentinel-elevated px-2.5 py-1 text-xs text-sentinel-muted hover:text-sentinel-text"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Incidents
            </Link>
            <span className="font-mono text-xs font-semibold text-cyan-300">{incident.id}</span>
            <StatusBadge variant={severityToVariant(incident.severity)}>
              {incident.severity}
            </StatusBadge>
            <StatusBadge variant={incidentStatusToVariant(incident.status)}>
              {incident.status}
            </StatusBadge>
            <span className="rounded border border-sentinel-border bg-sentinel-elevated px-2 py-0.5 font-mono text-[11px] text-sentinel-text">
              Priority {incident.assignedPriority}
            </span>
          </div>
          <h2 className="text-lg font-semibold text-sentinel-text">{incident.title}</h2>
          <p className="text-xs text-sentinel-muted">{incident.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/investigation"
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
          >
            <Bot className="h-3.5 w-3.5" />
            AI Investigation
          </Link>
          <Link
            to="/recovery"
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/25"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Recovery Console
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="Incident Overview">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-sentinel-muted">Primary Affected Service</dt>
              <dd className="font-mono font-semibold text-cyan-300">{incident.affectedService}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-sentinel-muted">Detection Time</dt>
              <dd className="sentinel-mono-num text-sentinel-text">
                {formatDateTime(incident.detectionTime)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-sentinel-muted">Root-Cause Status</dt>
              <dd className="font-mono uppercase text-violet-300">{incident.rootCauseStatus}</dd>
            </div>
            <div>
              <dt className="mb-1 text-sentinel-muted">Impacted Services & Dependencies</dt>
              <dd className="flex flex-wrap gap-1.5">
                {incident.impactedServices.map((svc) => (
                  <Link
                    key={svc}
                    to={`/services/${svc}`}
                    className="rounded border border-sentinel-border bg-sentinel-bg/70 px-2 py-0.5 font-mono text-[11px] text-sentinel-text hover:border-cyan-500/40"
                  >
                    {svc}
                  </Link>
                ))}
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          title="Detection Evidence"
          subtitle="OpenTelemetry anomaly triggers"
          className="lg:col-span-2"
        >
          <ul className="space-y-2 text-xs">
            {incident.detectionEvidence.map((ev, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-2.5"
              >
                <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span className="font-mono text-[11px] text-sentinel-text">{ev}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      {/* Packaged Evidence Package (Observed vs Calculated vs Statistical vs Inferred vs Missing) */}
      {evidenceQuery.data && (
        <SectionCard
          title="Packaged Monitoring Evidence (Neural Engine 2 Contract)"
          subtitle={`Package ${evidenceQuery.data.package_id} • Freshness: ${evidenceQuery.data.data_freshness_seconds}s • Size: ${evidenceQuery.data.estimated_char_count} chars`}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Observed Telemetry Facts
              </p>
              {evidenceQuery.data.observed_facts.map((item) => (
                <div key={item.evidence_id} className="rounded border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-1.5 font-mono text-[11px] text-sentinel-text">
                  [{item.evidence_id}] {item.summary}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                Statistical & Rule Detections
              </p>
              {evidenceQuery.data.statistical_detections.map((item) => (
                <div key={item.evidence_id} className="rounded border border-amber-500/25 bg-amber-500/5 px-2.5 py-1.5 font-mono text-[11px] text-sentinel-text">
                  [{item.evidence_id}] {item.summary}
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                Inferred Relationships (Not Verified by Spans)
              </p>
              {evidenceQuery.data.inferred_relationships.length === 0 ? (
                <p className="text-xs text-sentinel-subtle">None — all recorded links were span-observed or absent.</p>
              ) : (
                evidenceQuery.data.inferred_relationships.map((item) => (
                  <div key={item.evidence_id} className="rounded border border-violet-500/25 bg-violet-500/5 px-2.5 py-1.5 font-mono text-[11px] text-sentinel-text">
                    [{item.evidence_id}] {item.summary}
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-red-300">
                Missing Evidence & Uncertainty Caveats
              </p>
              {evidenceQuery.data.missing_information.map((m, idx) => (
                <div key={idx} className="rounded border border-red-500/25 bg-red-500/5 px-2.5 py-1.5 text-[11px] text-red-200">
                  • {m}
                </div>
              ))}
              {evidenceQuery.data.uncertainty_notes.map((u, idx) => (
                <div key={`u-${idx}`} className="rounded border border-sentinel-border bg-sentinel-bg/60 px-2.5 py-1.5 text-[11px] text-sentinel-muted">
                  Caveat: {u}
                </div>
              ))}
            </div>
          </div>
        </SectionCard>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Metrics Timeline — Request Latency">
          <LatencyTrendChart data={incident.metricsTimeline} height={200} />
        </SectionCard>
        <SectionCard title="Metrics Timeline — Error Rate">
          <ErrorRateChart data={incident.metricsTimeline} height={200} />
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard
          title="Root-Cause Analysis"
          subtitle="Synthesized explanation of failure mechanism"
        >
          <p className="rounded-lg border border-cyan-500/25 bg-cyan-500/5 p-3.5 text-sm leading-relaxed text-sentinel-text">
            {incident.rootCauseAnalysis}
          </p>

          <div className="mt-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-sentinel-muted">
              <GitBranch className="h-3.5 w-3.5 text-violet-400" />
              Affected Downstream / Upstream Dependencies
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {incident.affectedDependencies.length === 0 ? (
                <span className="text-xs text-sentinel-subtle">No downstream propagation</span>
              ) : (
                incident.affectedDependencies.map((dep) => (
                  <Link
                    key={dep}
                    to={`/services/${dep}`}
                    className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-200"
                  >
                    {dep}
                  </Link>
                ))
              )}
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Alternative Hypotheses"
          subtitle="Ranked diagnostic candidates evaluated by Gemma"
        >
          {incident.alternativeHypotheses.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No competing hypotheses recorded.</p>
          ) : (
            <div className="space-y-2.5">
              {incident.alternativeHypotheses.map((hyp) => (
                <div
                  key={hyp.id}
                  className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sentinel-text">{hyp.title}</span>
                    <span className="sentinel-mono-num rounded bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-300">
                      {hyp.confidencePercent}% confidence
                    </span>
                  </div>
                  <p className="mt-1 text-sentinel-muted">{hyp.description}</p>
                  {hyp.ruledOutReason && (
                    <p className="mt-1.5 font-mono text-[11px] text-amber-300/90">
                      Ruled out: {hyp.ruledOutReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="Relevant Logs">
          {relatedLogs.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No attached logs.</p>
          ) : (
            <div className="space-y-2">
              {relatedLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded border border-sentinel-border bg-sentinel-bg/70 p-2.5 font-mono text-[11px]"
                >
                  <div className="flex justify-between text-[10px] text-sentinel-subtle">
                    <span className="text-red-300">
                      [{log.level}] {log.service}
                    </span>
                    <span>{formatIsoTime(log.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-sentinel-text">{log.message}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Related Distributed Traces">
          {relatedTraces.length === 0 ? (
            <p className="text-xs text-sentinel-muted">No attached traces.</p>
          ) : (
            <div className="space-y-2.5">
              {relatedTraces.map((tr) => (
                <div
                  key={tr.traceId}
                  className="rounded border border-sentinel-border bg-sentinel-bg/70 p-2.5 text-xs"
                >
                  <div className="flex justify-between">
                    <span className="font-mono text-[11px] text-cyan-300">{tr.operation}</span>
                    <span className="sentinel-mono-num text-[11px] text-sentinel-text">
                      {formatLatency(tr.durationMs)}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1">
                    {tr.spans.map((sp) => (
                      <div key={sp.spanId} className="flex justify-between font-mono text-[10px]">
                        <span className={sp.status === 'error' ? 'text-red-300' : 'text-sentinel-muted'}>
                          {sp.serviceName} ({sp.operation})
                        </span>
                        <span className="text-sentinel-text">{sp.durationMs}ms</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Recovery History">
          {incident.recoveryHistory.length === 0 ? (
            <p className="text-xs text-sentinel-muted">
              No recovery actions executed yet for this incident.
            </p>
          ) : (
            <div className="space-y-2.5">
              {incident.recoveryHistory.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded border border-sentinel-border bg-sentinel-bg/70 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-violet-300">{rec.actionKey}</span>
                    <StatusBadge
                      variant={
                        rec.status === 'succeeded'
                          ? 'healthy'
                          : rec.status === 'failed'
                            ? 'critical'
                            : 'info'
                      }
                    >
                      {rec.status}
                    </StatusBadge>
                  </div>
                  <p className="mt-1 font-medium text-sentinel-text">{rec.label}</p>
                  <p className="mt-1 text-[11px] text-sentinel-muted">
                    Actor: {rec.actor} • {formatDateTime(rec.timestamp)}
                  </p>
                  {rec.verificationSummary && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-emerald-300">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      {rec.verificationSummary}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
