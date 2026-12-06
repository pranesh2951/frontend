import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Play, RefreshCw, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, executeApiRequest } from '@/api/client';
import { AuthGateNotice } from '@/components/common/AuthGateNotice';
import { LoadingPanel, SectionCard, EmptyState } from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useIncidentsQuery } from '@/hooks/useSentinelData';

interface ActiveInvItem {
  incident_id: string;
  incident_title: string;
  affected_service: string;
  incident_status: string;
  investigation_id: string;
  validation_status: string;
  symbolic_validation_passed: boolean;
  hypotheses_count: number;
  ai_conclusion: string;
  validated_at: string;
}

interface ReasoningDetail {
  incident_id: string;
  correlation_id?: string;
  title: string;
  status: string;
  model_id?: string;
  fallback_used?: boolean;
  reasoning_summary?: string;
  uncertainty_notes?: string;
  verification_gaps?: string[];
  propagation_chain?: string[];
  ai_confidence?: number;
  evidence_package?: {
    id: string;
    freshness_status: string;
    source_reliability: string;
    missing_evidence: string[];
    conflicting_evidence: string[];
    dependency_graph: Record<string, unknown>;
    records: Array<{
      id: string;
      observation_type: string;
      source: string;
      data_classification: string;
      provenance: string;
      observed_at: string;
      summary: string;
    }>;
  } | null;
  hypotheses: Array<{
    id: string;
    rank: number;
    statement: string;
    category: string;
    status: string;
    confidence: number;
    supporting_evidence_ids: string[];
    required_additional_evidence: string[];
    validation_procedure: string;
    validation_result: string;
    provider_model: string;
  }>;
  recommended_diagnostics?: string[];
  separation_of_facts?: {
    observations?: string[];
    symptoms?: string[];
    hypotheses?: string[];
    proposed_conclusion?: string;
    verified_facts?: string[];
  };
  pipeline_stages?: Array<{ stage: string; layer: string; status: string; artifact_id?: string | null }>;
  decision_support?: {
    eligible: boolean;
    recommended_action?: string | null;
    selection_basis?: string;
    candidates?: Array<{
      action_key: string;
      score: number;
      policy_allowed: boolean;
      selected: boolean;
      risk_classification: string;
      rollback_available: boolean;
      rejection_reason?: string;
    }>;
  };
  validation?: {
    id: string;
    validation_status: string;
    symbolic_validation_passed: boolean;
    freshness_validation_passed: boolean;
    symbolic_findings: unknown[];
    missing_evidence: string[];
    ai_conclusion: string;
    disposition_reason: string;
    validated_at: string;
  } | null;
}

export const ReasoningExplorerPage: React.FC = () => {
  const incidentsQuery = useIncidentsQuery();
  const [activeList, setActiveList] = useState<ActiveInvItem[]>([]);
  const [selectedIncId, setSelectedIncId] = useState<string>('');
  const [detail, setDetail] = useState<ReasoningDetail | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const loadActive = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const items = await executeApiRequest(async () => (await apiClient.get<ActiveInvItem[]>('/intelligence/active')).data);
      setActiveList(items);
      const targetId = selectedIncId || items[0]?.incident_id || incidentsQuery.data?.[0]?.id || '';
      if (targetId) {
        setSelectedIncId(targetId);
        const det = await executeApiRequest(async () => (await apiClient.get<ReasoningDetail>(`/intelligence/incidents/${targetId}`)).data);
        setDetail(det);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch intelligence state');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadActive();
  }, [incidentsQuery.data?.length]);

  const handleInvestigate = async () => {
    if (!selectedIncId) return;
    setRunning(true);
    try {
      await executeApiRequest(async () => (await apiClient.post(`/intelligence/investigate/${selectedIncId}`)).data);
      toast.success(`Explainable investigation completed for ${selectedIncId}`);
      await loadActive();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Investigation failed');
    } finally {
      setRunning(false);
    }
  };

  const handleStageRepair = async () => {
    if (!selectedIncId) return;
    try {
      const res = await executeApiRequest(
        async () =>
          (
            await apiClient.post<{ id: string }>('/repair-plans', {
              incident_id: selectedIncId,
              target_environment: 'staging',
            })
          ).data
      );
      toast.success(`Repair plan ${res.id} staged for human review.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to stage repair plan');
    }
  };

  if (loading && !detail) {
    return <LoadingPanel label="Loading Sentinel Live Intelligence & Reasoning Explorer..." />;
  }

  const allIncidents = incidentsQuery.data ?? [];

  return (
    <div className="space-y-5">
      <SectionCard
        title="Live Intelligence & Reasoning Explorer"
        subtitle="Explainable separation of Observation != Hypothesis != Conclusion != Verified Fact"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedIncId}
              onChange={(e) => {
                setSelectedIncId(e.target.value);
                void executeApiRequest(async () => (await apiClient.get<ReasoningDetail>(`/intelligence/incidents/${e.target.value}`)).data)
                  .then(setDetail)
                  .catch(() => undefined);
              }}
              aria-label="Select incident for reasoning"
              className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1.5 font-mono text-xs text-sentinel-text"
            >
              {allIncidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.id} — {inc.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleInvestigate()}
              disabled={running || !selectedIncId}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Investigating...' : 'Run Explainable Investigation'}
            </button>
            <button
              type="button"
              onClick={() => void loadActive()}
              className="inline-flex items-center gap-1 rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1.5 text-xs text-sentinel-text"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      >
        {errorMsg && (
          <div className="mb-4">
            <AuthGateNotice message={errorMsg} onAuthenticated={() => void loadActive()} />
          </div>
        )}
        {activeList.length === 0 ? (
          <EmptyState
            title="No Explainable Investigations Persisted Yet"
            description="Select an incident above and trigger 'Run Explainable Investigation' to build evidence, competing hypotheses, and independent validation."
            icon={<Bot className="h-5 w-5" />}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {activeList.map((item) => (
              <button
                key={item.investigation_id}
                type="button"
                onClick={() => {
                  setSelectedIncId(item.incident_id);
                  void executeApiRequest(async () => (await apiClient.get<ReasoningDetail>(`/intelligence/incidents/${item.incident_id}`)).data)
                    .then(setDetail)
                    .catch(() => undefined);
                }}
                className="rounded-xl border border-sentinel-border bg-sentinel-bg/80 p-3 text-left transition hover:border-cyan-500/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-cyan-300">{item.incident_id}</span>
                  <StatusBadge variant={item.validation_status === 'VALIDATED' ? 'healthy' : 'degraded'}>
                    {item.validation_status}
                  </StatusBadge>
                </div>
                <p className="mt-1 text-xs font-semibold text-sentinel-text">{item.incident_title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-sentinel-muted">{item.ai_conclusion}</p>
              </button>
            ))}
          </div>
        )}
      </SectionCard>

      {detail && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <SectionCard
            title="Independent Validation Report"
            subtitle={detail.validation ? `Validation ID: ${detail.validation.id}` : 'Pending validation'}
            rightSlot={
              detail.validation && (
                <div className="flex items-center gap-2">
                  <StatusBadge variant={detail.validation.validation_status === 'VALIDATED' ? 'healthy' : 'critical'}>
                    {detail.validation.validation_status}
                  </StatusBadge>
                  {(detail.validation.validation_status === 'VALIDATED' || detail.validation.validation_status === 'PARTIALLY_VALIDATED') && (
                    <button
                      type="button"
                      onClick={() => void handleStageRepair()}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Stage Repair Plan
                    </button>
                  )}
                </div>
              )
            }
          >
            {detail.validation ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sentinel-text">Proposed Conclusion</span>
                    {detail.model_id && (
                      <StatusBadge variant={detail.fallback_used ? 'degraded' : 'healthy'}>
                        {detail.model_id} {detail.fallback_used ? '(FALLBACK)' : '(LIVE)'}
                      </StatusBadge>
                    )}
                  </div>
                  <p className="mt-1 text-sentinel-muted">{detail.validation.ai_conclusion}</p>
                  {detail.reasoning_summary && (
                    <p className="mt-2 rounded bg-sentinel-elevated/60 p-2 text-[11px] text-sentinel-text">
                      <strong>Reasoning Summary:</strong> {detail.reasoning_summary}
                    </p>
                  )}
                  {detail.uncertainty_notes && (
                    <p className="mt-1.5 text-[11px] text-amber-200">
                      <strong>Uncertainty:</strong> {detail.uncertainty_notes}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-cyan-300">{detail.validation.disposition_reason}</p>
                </div>
                {detail.separation_of_facts && (
                  <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2.5 text-[11px] space-y-1">
                    <div className="font-semibold text-cyan-300">Epistemic Separation of Facts</div>
                    <div>Observations: {detail.separation_of_facts.observations?.length ?? 0} | Verified Rules: {detail.separation_of_facts.verified_facts?.length ?? 0}</div>
                    {detail.verification_gaps && detail.verification_gaps.length > 0 && (
                      <div className="text-amber-200">Verification Gaps: {detail.verification_gaps.join('; ')}</div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2.5">
                    <span className="text-[11px] text-sentinel-subtle">Symbolic Rules Check</span>
                    <div className="mt-1 flex items-center gap-1.5 font-semibold">
                      {detail.validation.symbolic_validation_passed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="h-4 w-4 text-amber-400" />
                      )}
                      {detail.validation.symbolic_validation_passed ? 'PASSED' : 'UNCONFIRMED'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2.5">
                    <span className="text-[11px] text-sentinel-subtle">Telemetry Freshness</span>
                    <div className="mt-1 font-semibold text-sentinel-text">
                      {detail.validation.freshness_validation_passed ? 'FRESH WINDOW' : 'STALE / UNAVAILABLE'}
                    </div>
                  </div>
                </div>
                {detail.validation.missing_evidence.length > 0 && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                    <strong>Missing Evidence Gaps:</strong> {detail.validation.missing_evidence.join('; ')}
                  </div>
                )}
                {detail.recommended_diagnostics && detail.recommended_diagnostics.length > 0 && (
                  <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2.5 text-[11px] text-cyan-200">
                    <strong>Recommended Diagnostics:</strong>
                    <ul className="mt-1 list-disc pl-4">
                      {detail.recommended_diagnostics.map((d, idx) => (
                        <li key={idx}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-sentinel-muted">Run Explainable Investigation above to generate validation evidence.</p>
            )}
          </SectionCard>

          {detail.pipeline_stages && detail.pipeline_stages.length > 0 && (
            <SectionCard
              title="14-Stage Unified Intelligence Pipeline"
              subtitle="Perception -> Context -> Neural -> Symbolic -> Decision -> Action -> Verification -> Memory"
              className="xl:col-span-2"
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {detail.pipeline_stages.map((st) => (
                  <div key={st.stage} className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2 text-[10px]">
                    <div className="font-mono font-semibold text-sentinel-text">{st.stage}</div>
                    <div className="text-sentinel-subtle">{st.layer}</div>
                    <div className="mt-1">
                      <StatusBadge
                        variant={st.status === 'completed' ? 'healthy' : st.status === 'awaiting_human' ? 'degraded' : 'critical'}
                      >
                        {st.status}
                      </StatusBadge>
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {detail.decision_support?.candidates && detail.decision_support.candidates.length > 0 && (
            <SectionCard
              title="Layer 5 — Decision Intelligence & Candidate Comparison"
              subtitle={detail.decision_support.selection_basis}
              className="xl:col-span-2"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-sentinel-border text-[11px] text-sentinel-subtle">
                    <tr>
                      <th className="py-2 pr-3">Candidate Action</th>
                      <th className="py-2 pr-3">Score</th>
                      <th className="py-2 pr-3">Risk</th>
                      <th className="py-2 pr-3">Policy</th>
                      <th className="py-2 pr-3">Decision Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-border/60">
                    {detail.decision_support.candidates.map((c) => (
                      <tr key={c.action_key}>
                        <td className="py-2 pr-3 font-mono text-cyan-300">{c.action_key}</td>
                        <td className="py-2 pr-3 font-mono">{c.score}</td>
                        <td className="py-2 pr-3 uppercase">{c.risk_classification}</td>
                        <td className="py-2 pr-3">{c.policy_allowed ? 'ALLOWED' : 'BLOCKED'}</td>
                        <td className="py-2 pr-3">
                          {c.selected ? (
                            <StatusBadge variant="healthy">SELECTED WINNER</StatusBadge>
                          ) : (
                            <span className="text-sentinel-muted">{c.rejection_reason}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}

          <SectionCard title="Competing Hypotheses Lifecycle" subtitle="PROPOSED -> INVESTIGATING -> SUPPORTED / REJECTED / INCONCLUSIVE">
            <div className="space-y-2.5 text-xs">
              {detail.hypotheses.map((h) => (
                <div key={h.id} className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-cyan-300">
                      #{h.rank} {h.id} ({h.category})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-sentinel-muted">conf={(h.confidence * 100).toFixed(0)}%</span>
                      <StatusBadge variant={h.status === 'SUPPORTED' ? 'healthy' : h.status === 'REJECTED' ? 'critical' : 'degraded'}>
                        {h.status}
                      </StatusBadge>
                    </div>
                  </div>
                  <p className="mt-1 font-semibold text-sentinel-text">{h.statement}</p>
                  <p className="mt-1 text-[11px] text-sentinel-muted">{h.validation_result}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {h.supporting_evidence_ids.map((eid) => (
                      <span key={eid} className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                        +{eid}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          {detail.evidence_package && (
            <SectionCard
              title="Evidence Records & Provenance"
              subtitle={`Package ${detail.evidence_package.id} • Reliability: ${detail.evidence_package.source_reliability}`}
              className="xl:col-span-2"
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-sentinel-border text-[11px] text-sentinel-subtle">
                    <tr>
                      <th className="py-2 pr-3">ID</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Classification</th>
                      <th className="py-2 pr-3">Provenance</th>
                      <th className="py-2 pr-3">Observed Observation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-border/60">
                    {detail.evidence_package.records.map((rec) => (
                      <tr key={rec.id}>
                        <td className="py-2 pr-3 font-mono text-cyan-300">{rec.id}</td>
                        <td className="py-2 pr-3">{rec.observation_type}</td>
                        <td className="py-2 pr-3">
                          <StatusBadge variant={rec.data_classification === 'LIVE' ? 'healthy' : 'degraded'}>
                            {rec.data_classification}
                          </StatusBadge>
                        </td>
                        <td className="py-2 pr-3 font-mono text-[11px] text-sentinel-muted">{rec.provenance}</td>
                        <td className="py-2 pr-3 text-sentinel-text">{rec.summary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          )}
        </div>
      )}
    </div>
  );
};
