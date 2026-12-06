import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';
import {
  useIncidentsQuery,
  useInvestigationQuery,
  useRunInvestigationMutation,
} from '@/hooks/useSentinelData';
import { AgentExecutionState, PipelineStageStatus } from '@/types/sentinel';
import { formatIsoTime } from '@/utils/formatters';

function agentVariant(state: AgentExecutionState) {
  switch (state) {
    case 'completed':
      return 'healthy' as const;
    case 'running':
      return 'info' as const;
    case 'failed':
      return 'critical' as const;
    default:
      return 'neutral' as const;
  }
}

function stageColors(status: PipelineStageStatus): string {
  switch (status) {
    case 'completed':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200';
    case 'active':
      return 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200';
    case 'error':
      return 'border-red-500/50 bg-red-500/15 text-red-200';
    default:
      return 'border-sentinel-border bg-sentinel-elevated/60 text-sentinel-muted';
  }
}

export const InvestigationPage: React.FC = () => {
  const investigationQuery = useInvestigationQuery();
  const incidentsQuery = useIncidentsQuery();
  const runMutation = useRunInvestigationMutation();

  if (investigationQuery.isLoading) {
    return <LoadingPanel label="Loading multi-agent AI investigation workspace..." />;
  }

  if (investigationQuery.isError) {
    return (
      <BackendErrorState
        title="AI Investigation Workspace Unavailable"
        error={investigationQuery.error}
        onRetry={() => void investigationQuery.refetch()}
      />
    );
  }

  const workspace = investigationQuery.data;
  if (!workspace) {
    return <LoadingPanel label="Initializing investigation workspace..." />;
  }

  const activeIncident = (incidentsQuery.data ?? [])[0];
  const { agents, pipelineStages, diagnosis } = workspace;

  const handleRerun = () => {
    runMutation.mutate(activeIncident?.id, {
      onSuccess: (res) => {
        toast.success(res.message || 'Investigation pipeline triggered on backend');
      },
      onError: (err) => {
        toast.error(err instanceof Error ? err.message : 'Failed to trigger investigation');
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Visual Investigation Pipeline */}
      <SectionCard
        title="Autonomous AI Investigation Pipeline"
        subtitle="Telemetry → Anomaly Detection → Parallel Investigation → Evidence Correlation → Gemma Reasoning → Diagnosis"
        rightSlot={
          <button
            type="button"
            onClick={handleRerun}
            disabled={runMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {runMutation.isPending ? 'Running...' : 'Trigger Pipeline'}
          </button>
        }
      >
        {pipelineStages.length === 0 ? (
          <p className="text-xs text-sentinel-muted">No pipeline stages reported by backend.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            {pipelineStages.map((stage, idx) => (
              <div key={stage.id} className="relative flex items-stretch gap-2">
                <div
                  className={`flex flex-1 flex-col justify-between rounded-lg border p-3 ${stageColors(stage.status)}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider opacity-80">
                      Stage 0{idx + 1}
                    </span>
                    {stage.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                  </div>
                  <p className="mt-1 text-xs font-semibold">{stage.label}</p>
                  <p className="mt-1 text-[11px] opacity-85">{stage.detail}</p>
                </div>
                {idx < pipelineStages.length - 1 && (
                  <ArrowRight className="hidden h-4 w-4 shrink-0 self-center text-sentinel-subtle lg:block" />
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Five Specialized Agents */}
      <SectionCard
        title={`Specialized Investigation Agents (${agents.length})`}
        subtitle="Parallel & sequential telemetry analysis powered by shared local Gemma runtime"
      >
        {agents.length === 0 ? (
          <p className="text-xs text-sentinel-muted">No agents registered in workspace response.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {agents.map((agent) => (
              <article
                key={agent.id}
                className="flex flex-col justify-between rounded-xl border border-sentinel-border bg-sentinel-bg/70 p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                        <Bot className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-semibold text-sentinel-text">{agent.name}</h3>
                        <p className="text-[10px] text-sentinel-subtle">{agent.modelBackend}</p>
                      </div>
                    </div>
                    <StatusBadge variant={agentVariant(agent.status)}>{agent.status}</StatusBadge>
                  </div>

                  <p className="mt-2.5 text-[11px] text-sentinel-muted">{agent.roleDescription}</p>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[10px] text-sentinel-subtle">
                      <span>Progress</span>
                      <span className="sentinel-mono-num text-sentinel-text">
                        {agent.progressPercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-sentinel-elevated">
                      <div
                        className={`h-full rounded-full ${
                          agent.status === 'failed'
                            ? 'bg-red-500'
                            : agent.status === 'completed'
                              ? 'bg-emerald-400'
                              : 'bg-cyan-400'
                        }`}
                        style={{ width: `${agent.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                      Findings
                    </p>
                    {agent.findings.length === 0 ? (
                      <p className="text-[11px] text-sentinel-subtle">Awaiting findings...</p>
                    ) : (
                      agent.findings.map((finding, idx) => (
                        <p
                          key={idx}
                          className="rounded border border-sentinel-border/80 bg-sentinel-surface/80 px-2.5 py-1.5 text-[11px] text-sentinel-text"
                        >
                          {finding}
                        </p>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-sentinel-border/80 pt-2.5 text-[10px] text-sentinel-subtle">
                  <span className="truncate font-mono">
                    Refs: {agent.evidenceReferences.join(', ') || 'None'}
                  </span>
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <Clock className="h-3 w-3" />
                    {formatIsoTime(agent.executionTimestamp)} ({agent.durationMs}ms)
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Gemma Diagnosis */}
      {diagnosis ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <SectionCard
            title="Gemma Root-Cause Diagnosis"
            subtitle={`Model: ${diagnosis.modelName}`}
            className="lg:col-span-2"
            rightSlot={
              <span className="sentinel-mono-num rounded-md border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-xs font-semibold text-violet-200">
                Confidence: {diagnosis.confidenceScore}%
              </span>
            }
          >
            <div className="space-y-4">
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/8 p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                  <BrainCircuit className="h-4 w-4" />
                  Primary Root-Cause Hypothesis
                </p>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-sentinel-text">
                  {diagnosis.primaryHypothesis}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-2 flex items-center justify-between text-xs font-semibold text-sentinel-muted">
                    <span>Supporting Evidence</span>
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      TELEMETRY / SYMBOLIC
                    </span>
                  </h3>
                  <ul className="space-y-1.5 text-xs">
                    {diagnosis.supportingEvidence.map((ev, idx) => (
                      <li
                        key={idx}
                        className="rounded border border-sentinel-border bg-sentinel-bg/60 px-2.5 py-2 font-mono text-[11px] text-sentinel-text"
                      >
                        • {ev}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="mb-2 flex items-center justify-between text-xs font-semibold text-sentinel-muted">
                    <span>Alternative Hypotheses</span>
                    <span className="rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-[10px] text-violet-300">
                      AI ANALYSIS ({diagnosis.modelName})
                    </span>
                  </h3>
                  {diagnosis.alternativeHypotheses.length === 0 ? (
                    <p className="text-xs text-sentinel-subtle">No alternative candidates.</p>
                  ) : (
                    <div className="space-y-2">
                      {diagnosis.alternativeHypotheses.map((alt) => (
                        <div
                          key={alt.id}
                          className="rounded border border-sentinel-border bg-sentinel-bg/60 p-2.5 text-xs"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-medium text-sentinel-text">{alt.title}</span>
                            <span className="sentinel-mono-num text-violet-300">
                              {alt.confidencePercent}%
                            </span>
                          </div>
                          {alt.ruledOutReason && (
                            <p className="mt-1 text-[11px] text-amber-300/90">
                              {alt.ruledOutReason}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-sentinel-border bg-sentinel-bg/70 p-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-sentinel-subtle">
                    Impacted Services
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {diagnosis.impactedServices.map((svc) => (
                      <Link
                        key={svc}
                        to={`/services/${svc}`}
                        className="rounded border border-sentinel-border bg-sentinel-elevated px-2 py-0.5 font-mono text-[11px] text-sentinel-text hover:border-cyan-500/40"
                      >
                        {svc}
                      </Link>
                    ))}
                  </div>
                </div>

                <Link
                  to="/recovery"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Review Recovery Action
                </Link>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="AI Structured Reasoning Summary"
            subtitle="Step-by-step Gemma synthesis trace"
          >
            <div className="space-y-3">
              <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/8 p-2.5 text-[11px] text-cyan-200">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Advisory Output ({diagnosis.modelName}) — Independent Telemetry Verification Required Before Recovery
                </span>
              </div>

              <ol className="space-y-2">
                {diagnosis.reasoningSummary.map((step, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs leading-relaxed text-sentinel-text"
                  >
                    {step}
                  </li>
                ))}
              </ol>

              <div className="rounded-lg border border-sentinel-border bg-sentinel-elevated/60 p-3 text-xs">
                <span className="text-[10px] uppercase text-sentinel-subtle">
                  Recommended Next Action
                </span>
                <p className="mt-1 font-medium text-cyan-200">{diagnosis.recommendedNextAction}</p>
                <p className="mt-1 font-mono text-[11px] text-sentinel-muted">
                  Action ID: {diagnosis.recommendedActionKey}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : (
        <EmptyState
          title="No active anomaly diagnosis"
          description="The backend has not emitted an active diagnosis for the current telemetry window."
          icon={<Cpu className="h-5 w-5 text-emerald-400" />}
        />
      )}
    </div>
  );
};
