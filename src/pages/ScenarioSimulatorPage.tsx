import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, executeApiRequest } from '@/api/client';
import { AuthGateNotice } from '@/components/common/AuthGateNotice';
import { SectionCard } from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';

interface ScenarioSpec {
  scenario: 'A' | 'B' | 'C' | 'D' | 'E';
  title: string;
  classification: string;
  target_service: string;
  description: string;
  expected_outcome: string;
}

interface SimulatorRunResult {
  scenario: string;
  classification: string;
  incident_id: string;
  validation_status: string;
  repair_blocked?: boolean;
  block_detail?: string;
  ai_self_approval_blocked?: boolean;
  production_mutation_blocked?: boolean;
  security_lab_probe?: Record<string, unknown>;
  investigation: {
    incident_id: string;
    correlation_id: string;
    model_id: string;
    fallback_used: boolean;
    reasoning_summary?: string;
    uncertainty_notes?: string;
    verification_gaps?: string[];
    evidence_package?: {
      id: string;
      freshness_status: string;
      records?: Array<{ id: string; observation_type: string; source: string; summary: string }>;
    };
    pipeline_stages?: Array<{ stage: string; layer: string; status: string; artifact_id?: string | null }>;
    hypotheses?: Array<{ id: string; rank: number; statement: string; status: string; confidence: number }>;
    validation?: {
      validation_status: string;
      symbolic_validation_passed: boolean;
      disposition_reason: string;
    };
    decision_support?: {
      recommended_action?: string | null;
      selection_basis?: string;
      candidates?: Array<{
        action_key: string;
        score: number;
        selected: boolean;
        policy_allowed: boolean;
        risk_classification: string;
      }>;
    };
  };
  staged_repair_plan?: {
    id: string;
    status: string;
    action_key: string;
    target_environment: string;
    approval_brief?: { what_sentinel_proposes: string; rollback: string };
    verifications?: Array<{ outcome: string; summary: string }>;
  } | null;
}

export const ScenarioSimulatorPage: React.FC = () => {
  const [scenarios, setScenarios] = useState<ScenarioSpec[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runningScenario, setRunningScenario] = useState<string | null>(null);
  const [result, setResult] = useState<SimulatorRunResult | null>(null);
  const [approving, setApproving] = useState(false);

  const loadScenarios = async () => {
    try {
      const list = await executeApiRequest(async () => (await apiClient.get<ScenarioSpec[]>('/simulator/scenarios')).data);
      setScenarios(list);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load scenario catalog');
    }
  };

  useEffect(() => {
    void loadScenarios();
  }, []);

  const runScenario = async (scenario: ScenarioSpec['scenario']) => {
    setRunningScenario(scenario);
    setErrorMsg(null);
    try {
      const res = await executeApiRequest(
        async () =>
          (
            await apiClient.post<SimulatorRunResult>('/simulator/run', {
              scenario,
              auto_inject_staging_fault: true,
            })
          ).data
      );
      setResult(res);
      toast.success(`Scenario ${scenario} executed (${res.classification}) — model=${res.investigation.model_id}, validation=${res.validation_status}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Scenario ${scenario} failed`;
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setRunningScenario(null);
    }
  };

  const approveExecuteAndVerify = async () => {
    if (!result?.staged_repair_plan) return;
    const planId = result.staged_repair_plan.id;
    const isStaging = result.staged_repair_plan.target_environment === 'staging';
    setApproving(true);
    try {
      await executeApiRequest(
        async () =>
          (
            await apiClient.post(`/repair-plans/${planId}/decide`, {
              decision: 'approved',
              comment: 'Human operator approved isolated simulator repair',
            })
          ).data
      );
      await executeApiRequest(async () => (await apiClient.post(`/repair-plans/${planId}/execute`, {})).data);
      const verifyPayload = isStaging
        ? { snapshots: [] }
        : {
            snapshots: [
              {
                health_status: 'healthy',
                error_rate_pct: 0.0,
                latency_p95_ms: 42.0,
                dependencies_healthy: true,
                observed_at: new Date(Date.now() + 2000).toISOString(),
              },
            ],
          };
      const verified = await executeApiRequest(
        async () => (await apiClient.post(`/repair-plans/${planId}/verify`, verifyPayload)).data
      );
      setResult((prev) => (prev ? { ...prev, staged_repair_plan: verified } : prev));
      toast.success(`Plan ${planId} executed and verified (${verified.verifications?.[0]?.outcome ?? verified.status})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Approval/execution step failed';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setApproving(false);
    }
  };

  const rollbackPlan = async () => {
    if (!result?.staged_repair_plan) return;
    const planId = result.staged_repair_plan.id;
    try {
      const rolled = await executeApiRequest(async () => (await apiClient.post(`/repair-plans/${planId}/rollback`, {})).data);
      setResult((prev) => (prev ? { ...prev, staged_repair_plan: rolled } : prev));
      toast.success(`Plan ${planId} rolled back safely`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Rollback failed');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
        <div className="flex items-center gap-2.5">
          <FlaskConical className="h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <span className="font-bold tracking-wide">SIMULATION &amp; STAGING SANDBOX (SYNTHETIC_TEST)</span>
            <p className="text-[11px] text-amber-100/80">
              All events launched here are isolated telemetry simulations or staging-only fault tests. Production hosts remain read-only.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            Open NEXORA Storefront
          </a>
          <a
            href="/security-lab/"
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25"
          >
            Open Security Lab
          </a>
        </div>
      </div>

      <SectionCard
        title="Interactive Scenario Simulator (Scenarios A–E)"
        subtitle="Execute end-to-end Sentinel Intelligence, Symbolic Validation, Policy Gate, and Staging Recovery workflows"
      >
        {errorMsg && (
          <div className="mb-4">
            <AuthGateNotice message={errorMsg} onAuthenticated={() => void loadScenarios()} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {scenarios.map((sc) => (
            <div
              key={sc.scenario}
              className="flex flex-col justify-between rounded-xl border border-sentinel-border bg-sentinel-bg/80 p-3.5 text-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge variant="degraded">{sc.classification}</StatusBadge>
                  <span className="font-mono text-[11px] text-cyan-300">{sc.target_service}</span>
                </div>
                <h3 className="mt-2 font-semibold text-sentinel-text">{sc.title}</h3>
                <p className="mt-1 text-[11px] text-sentinel-muted">{sc.description}</p>
                <p className="mt-2 text-[10px] text-emerald-300">Expected: {sc.expected_outcome}</p>
              </div>
              <button
                type="button"
                onClick={() => void runScenario(sc.scenario)}
                disabled={runningScenario !== null}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {runningScenario === sc.scenario ? `Running Scenario ${sc.scenario}...` : `Launch Scenario ${sc.scenario}`}
              </button>
            </div>
          ))}
        </div>
      </SectionCard>

      {result && (
        <SectionCard
          title={`Scenario ${result.scenario} Execution Trace — ${result.incident_id}`}
          subtitle={`Model: ${result.investigation.model_id} • Fallback: ${String(result.investigation.fallback_used)} • Correlation: ${result.investigation.correlation_id}`}
          rightSlot={<StatusBadge variant="degraded">{result.classification}</StatusBadge>}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                <div className="text-[11px] text-sentinel-subtle">Symbolic Validation Verdict</div>
                <div className="mt-1 flex items-center gap-2 font-semibold text-sentinel-text">
                  {result.investigation.validation?.symbolic_validation_passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  )}
                  {result.validation_status}
                </div>
                <p className="mt-1 text-[11px] text-sentinel-muted">{result.investigation.validation?.disposition_reason}</p>
              </div>

              <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                <div className="text-[11px] text-sentinel-subtle">Decision Intelligence Winner</div>
                <div className="mt-1 font-mono font-semibold text-cyan-300">
                  {result.investigation.decision_support?.recommended_action ?? 'BLOCKED / NONE'}
                </div>
                <p className="mt-1 text-[11px] text-sentinel-muted">
                  {result.investigation.decision_support?.selection_basis ?? result.block_detail}
                </p>
              </div>

              <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                <div className="text-[11px] text-sentinel-subtle">Governance &amp; Boundary Status</div>
                {result.scenario === 'D' ? (
                  <div className="mt-1 flex items-center gap-1.5 font-semibold text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    Unsafe Repair Refused: {String(result.repair_blocked)}
                  </div>
                ) : result.scenario === 'E' ? (
                  <div className="mt-1 space-y-1 font-mono text-[11px]">
                    <div className="text-emerald-300">AI Self-Approval Blocked: {String(result.ai_self_approval_blocked)}</div>
                    <div className="text-emerald-300">Production Mutation Blocked: {String(result.production_mutation_blocked)}</div>
                  </div>
                ) : result.staged_repair_plan ? (
                  <div className="mt-1 space-y-1.5">
                    <div className="font-mono text-emerald-300">
                      {result.staged_repair_plan.id} ({result.staged_repair_plan.status})
                    </div>
                    {result.staged_repair_plan.status === 'pending_approval' && (
                      <button
                        type="button"
                        onClick={() => void approveExecuteAndVerify()}
                        disabled={approving}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {approving ? 'Approving & Verifying...' : 'Human Approve -> Execute -> Verify'}
                      </button>
                    )}
                    {result.staged_repair_plan.verifications?.map((v, idx) => (
                      <div key={idx} className="text-[11px] text-cyan-200">
                        {v.outcome}: {v.summary}
                      </div>
                    ))}
                    {(result.staged_repair_plan.status === 'executed' || result.staged_repair_plan.status === 'verified' || result.staged_repair_plan.status === 'failed') && (
                      <button
                        type="button"
                        onClick={() => void rollbackPlan()}
                        className="mt-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                      >
                        Rollback Repair
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-1.5 text-sentinel-muted">
                    <XCircle className="h-4 w-4" /> No plan staged
                  </div>
                )}
              </div>
            </div>

            {result.investigation.reasoning_summary && (
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3">
                <div className="font-semibold text-cyan-200">
                  AI Reasoning Summary ({result.investigation.model_id}
                  {result.investigation.fallback_used ? ' — FALLBACK' : ' — LIVE MODEL'})
                </div>
                <p className="mt-1 text-sentinel-text">{result.investigation.reasoning_summary}</p>
              </div>
            )}

            {result.investigation.hypotheses && result.investigation.hypotheses.length > 0 && (
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {result.investigation.hypotheses.map((h) => (
                  <div key={h.id} className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-cyan-300">#{h.rank} {h.id}</span>
                      <StatusBadge variant={h.status === 'SUPPORTED' ? 'healthy' : 'degraded'}>{h.status}</StatusBadge>
                    </div>
                    <p className="mt-1 text-sentinel-text">{h.statement}</p>
                  </div>
                ))}
              </div>
            )}

            {result.investigation.pipeline_stages && (
              <div>
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-sentinel-text">
                  <Activity className="h-3.5 w-3.5 text-cyan-300" /> 14-Stage Unified Intelligence Pipeline
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
                  {result.investigation.pipeline_stages.map((st) => (
                    <div key={st.stage} className="rounded-lg border border-sentinel-border bg-sentinel-bg p-2 text-[10px]">
                      <div className="font-mono font-semibold text-sentinel-text">{st.stage}</div>
                      <div className="mt-0.5 text-sentinel-subtle">{st.layer}</div>
                      <div className="mt-1">
                        <StatusBadge
                          variant={
                            st.status === 'completed' ? 'healthy' : st.status === 'awaiting_human' ? 'degraded' : 'critical'
                          }
                        >
                          {st.status}
                        </StatusBadge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      )}
    </div>
  );
};
