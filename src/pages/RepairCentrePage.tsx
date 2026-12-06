import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, RefreshCw, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient, executeApiRequest } from '@/api/client';
import { AuthGateNotice } from '@/components/common/AuthGateNotice';
import { EmptyState, LoadingPanel, SectionCard } from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';

interface RepairPlanRecord {
  id: string;
  incident_id: string;
  validation_id: string;
  action_key: string;
  target_service: string;
  target_environment: string;
  current_version: number;
  status: string;
  created_at: string;
  approval_brief: {
    what_happened: string;
    why_it_happened: string;
    evidence_references: string[];
    what_sentinel_proposes: string;
    why_this_solution: string;
    what_will_change: Record<string, unknown>;
    risk_and_consequences: { risk: string; side_effects: string[] };
    how_success_will_be_verified: string[];
    rollback: string;
  };
  specification: {
    version_number: number;
    spec_hash: string;
    validation_status: string;
  };
  executions: Array<{
    id: string;
    status: string;
    execution_mode: string;
    executor_output: string;
    completed_at: string;
  }>;
  verifications: Array<{
    id: string;
    outcome: string;
    summary: string;
    fresh_telemetry_count: number;
    verified_at: string;
  }>;
}

export const RepairCentrePage: React.FC = () => {
  const [plans, setPlans] = useState<RepairPlanRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [comment, setComment] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadPlans = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await executeApiRequest(async () => (await apiClient.get<RepairPlanRecord[]>('/repair-plans')).data);
      setPlans(data);
      const first = data[0];
      if (first && !selectedId) {
        setSelectedId(first.id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load repair plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPlans();
  }, []);

  const active = plans.find((p) => p.id === selectedId) ?? plans[0] ?? null;

  const decide = async (decision: 'approved' | 'rejected' | 'request_investigation') => {
    if (!active) return;
    try {
      await executeApiRequest(
        async () => (await apiClient.post(`/repair-plans/${active.id}/decide`, { decision, comment })).data
      );
      toast.success(`Recorded human decision '${decision}' on ${active.id}`);
      setComment('');
      await loadPlans();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Decision failed');
    }
  };

  const executePlan = async () => {
    if (!active) return;
    try {
      await executeApiRequest(
        async () => (await apiClient.post(`/repair-plans/${active.id}/execute`, {})).data
      );
      toast.success(`Executed authorized repair ${active.id}`);
      await loadPlans();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Execution blocked or failed');
    }
  };

  const verifyPlan = async () => {
    if (!active) return;
    try {
      await executeApiRequest(
        async () => (await apiClient.post(`/repair-plans/${active.id}/verify`, { snapshots: [] })).data
      );
      toast.success(`Independent verification completed for ${active.id}`);
      await loadPlans();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Verification failed');
    }
  };

  if (loading && plans.length === 0) {
    return <LoadingPanel label="Loading Validated Repair Centre & Approval Briefs..." />;
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="Controlled Repair & Human Approval Centre"
        subtitle="SHA-256 bound repair plans derived strictly from validated diagnostics (never self-authorized by AI)"
        rightSlot={
          <button
            type="button"
            onClick={() => void loadPlans()}
            className="inline-flex items-center gap-1 rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1.5 text-xs text-sentinel-text"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      >
        {errorMsg && (
          <div className="mb-4">
            <AuthGateNotice message={errorMsg} onAuthenticated={() => void loadPlans()} />
          </div>
        )}
        {plans.length === 0 ? (
          <EmptyState
            title="No Repair Plans Staged"
            description="Validate an incident diagnosis inside Reasoning Explorer first, then stage a reversible repair plan."
            icon={<ShieldAlert className="h-5 w-5" />}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`rounded-lg border px-3 py-2 text-left text-xs ${
                  active?.id === p.id ? 'border-cyan-500 bg-cyan-500/15' : 'border-sentinel-border bg-sentinel-bg'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-cyan-300">{p.id}</span>
                  <StatusBadge variant={p.status === 'verified' ? 'healthy' : p.status === 'failed' ? 'critical' : 'degraded'}>
                    {p.status}
                  </StatusBadge>
                </div>
                <div className="mt-1 text-[11px] text-sentinel-muted">
                  {p.action_key} • {p.target_service} ({p.target_environment})
                </div>
              </button>
            ))}
          </div>
        )}
      </SectionCard>

      {active && (
        <SectionCard
          title={`Human Approval Brief — ${active.id} (v${active.current_version})`}
          subtitle={`Spec SHA-256: ${active.specification.spec_hash.slice(0, 16)}... • Validation: ${active.specification.validation_status}`}
          rightSlot={<StatusBadge variant="info">{active.target_environment.toUpperCase()}</StatusBadge>}
        >
          <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">WHAT HAPPENED</div>
              <p className="mt-1 text-sentinel-text">{active.approval_brief.what_happened}</p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">WHY IT HAPPENED</div>
              <p className="mt-1 text-sentinel-text">{active.approval_brief.why_it_happened}</p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">WHAT SENTINEL PROPOSES</div>
              <p className="mt-1 text-sentinel-text">{active.approval_brief.what_sentinel_proposes}</p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">WHY THIS SOLUTION</div>
              <p className="mt-1 text-sentinel-text">{active.approval_brief.why_this_solution}</p>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">WHAT WILL CHANGE</div>
              <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-emerald-300">
                {JSON.stringify(active.approval_brief.what_will_change, null, 2)}
              </pre>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-amber-300">RISK AND POSSIBLE CONSEQUENCES</div>
              <p className="mt-1 font-semibold uppercase text-amber-200">{active.approval_brief.risk_and_consequences.risk}</p>
              <ul className="mt-1 list-disc pl-4 text-sentinel-muted">
                {active.approval_brief.risk_and_consequences.side_effects.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">HOW SUCCESS WILL BE VERIFIED</div>
              <ul className="mt-1 list-disc pl-4 text-sentinel-muted">
                {active.approval_brief.how_success_will_be_verified.map((v, idx) => (
                  <li key={idx}>{v}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
              <div className="font-bold text-cyan-300">ROLLBACK</div>
              <p className="mt-1 text-sentinel-text">{active.approval_brief.rollback}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-sentinel-border pt-4">
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Operator decision rationale..."
              className="min-w-[220px] flex-1 rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-1.5 text-xs text-sentinel-text"
            />
            <button
              type="button"
              onClick={() => void decide('approved')}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
            </button>
            <button
              type="button"
              onClick={() => void decide('rejected')}
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200"
            >
              <XCircle className="h-3.5 w-3.5" /> Reject
            </button>
            <button
              type="button"
              onClick={() => void decide('request_investigation')}
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200"
            >
              Request Investigation
            </button>
            <button
              type="button"
              onClick={() => void executePlan()}
              disabled={active.status !== 'approved'}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" /> Execute
            </button>
            <button
              type="button"
              onClick={() => void verifyPlan()}
              disabled={active.executions.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 disabled:opacity-40"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Verify Fresh State
            </button>
          </div>

          {active.verifications.length > 0 && (
            <div className="mt-4 space-y-2 text-xs">
              {active.verifications.map((v) => (
                <div key={v.id} className="rounded-lg border border-sentinel-border bg-sentinel-bg p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-cyan-300">{v.id}</span>
                    <StatusBadge variant={v.outcome === 'VERIFIED_RECOVERED' ? 'healthy' : 'critical'}>{v.outcome}</StatusBadge>
                  </div>
                  <p className="mt-1 text-sentinel-text">{v.summary}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      )}
    </div>
  );
};
