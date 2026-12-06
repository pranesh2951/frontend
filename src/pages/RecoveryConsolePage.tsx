import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  BackendErrorState,
  EmptyState,
  LoadingPanel,
  SectionCard,
} from '@/components/common/SectionCard';
import {
  recoveryStatusToVariant,
  riskToVariant,
  StatusBadge,
} from '@/components/common/StatusBadge';
import {
  useRecoveryActionsQuery,
  useRecoveryMutations,
} from '@/hooks/useSentinelData';
import { RecoveryAction } from '@/types/sentinel';
import { formatDateTime } from '@/utils/formatters';

type PendingDialog =
  | { kind: 'approve'; action: RecoveryAction }
  | { kind: 'reject'; action: RecoveryAction }
  | { kind: 'execute'; action: RecoveryAction }
  | null;

export const RecoveryConsolePage: React.FC = () => {
  const recoveryQuery = useRecoveryActionsQuery();
  const { approveMutation, rejectMutation, executeMutation, verifyMutation } = useRecoveryMutations();

  const [dialog, setDialog] = useState<PendingDialog>(null);
  const [operatorNote, setOperatorNote] = useState('');
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);

  if (recoveryQuery.isLoading) {
    return <LoadingPanel label="Loading controlled recovery queue..." />;
  }

  if (recoveryQuery.isError) {
    return (
      <BackendErrorState
        title="Recovery Console Unavailable"
        error={recoveryQuery.error}
        onRetry={() => void recoveryQuery.refetch()}
      />
    );
  }

  const actions = recoveryQuery.data ?? [];
  const activeAction =
    actions.find((a) => a.id === selectedActionId) ?? actions[0] ?? null;

  const handleConfirm = () => {
    if (!dialog) return;

    if (dialog.kind === 'approve') {
      approveMutation.mutate(
        { action: dialog.action, comment: operatorNote },
        {
          onSuccess: () => {
            toast.success(`Authorized ${dialog.action.actionKey} on backend.`);
            setDialog(null);
            setOperatorNote('');
          },
          onError: (err) => toast.error(err instanceof Error ? err.message : 'Approval failed'),
        }
      );
    } else if (dialog.kind === 'reject') {
      rejectMutation.mutate(
        { action: dialog.action, reason: operatorNote },
        {
          onSuccess: () => {
            toast.info(`Rejected recovery action ${dialog.action.actionKey}`);
            setDialog(null);
            setOperatorNote('');
          },
          onError: (err) => toast.error(err instanceof Error ? err.message : 'Rejection failed'),
        }
      );
    } else if (dialog.kind === 'execute') {
      executeMutation.mutate(
        { action: dialog.action },
        {
          onSuccess: () => {
            toast.success(`Backend executed allowlisted action ${dialog.action.actionKey}`);
            setDialog(null);
          },
          onError: (err) => toast.error(err instanceof Error ? err.message : 'Execution failed'),
        }
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="sentinel-panel flex flex-col gap-3 border-cyan-500/30 bg-cyan-500/5 p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-cyan-300" />
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-cyan-200">
              Controlled Recovery Safety Gate
            </h2>
            <p className="mt-0.5 text-xs text-sentinel-muted">
              Sentinel never executes arbitrary AI-generated shell commands or raw Docker sockets.
              Actions map strictly to allowlisted backend action identifiers with risk scoring,
              human authorization, and post-recovery OpenTelemetry verification.
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
          BACKEND AUTH REQUIRED
        </span>
      </div>

      {actions.length === 0 ? (
        <EmptyState
          title="No recovery actions staged"
          description="No remediation actions are currently queued by the backend."
          icon={<ShieldCheck className="h-5 w-5 text-emerald-400" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <SectionCard
            title="Staged & Executed Recovery Actions"
            subtitle="Allowlisted remediation actions tied to active diagnosis"
            className="xl:col-span-2"
          >
            <div className="space-y-3.5">
              {actions.map((act) => {
                const isSelected = activeAction?.id === act.id;
                const canReview = act.executionStatus === 'recommended';
                const canExecute =
                  act.executionStatus === 'approved' &&
                  act.authorizationStatus === 'authorized';

                return (
                  <div
                    key={act.id}
                    onClick={() => setSelectedActionId(act.id)}
                    className={`cursor-pointer rounded-xl border p-4 transition ${
                      isSelected
                        ? 'border-cyan-500/50 bg-sentinel-elevated/80'
                        : 'border-sentinel-border bg-sentinel-bg/70 hover:border-sentinel-borderStrong'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-cyan-300">
                            {act.actionKey}
                          </span>
                          <StatusBadge variant={riskToVariant(act.riskClassification)}>
                            Risk: {act.riskClassification}
                          </StatusBadge>
                          <StatusBadge variant={recoveryStatusToVariant(act.executionStatus)}>
                            {act.executionStatus}
                          </StatusBadge>
                          <StatusBadge
                            variant={
                              act.authorizationStatus === 'authorized'
                                ? 'healthy'
                                : act.authorizationStatus === 'rejected'
                                  ? 'critical'
                                  : 'degraded'
                            }
                          >
                            Auth: {act.authorizationStatus.replace('_', ' ')}
                          </StatusBadge>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-sentinel-text">
                          {act.title}
                        </h3>
                        <p className="mt-1 text-xs text-sentinel-muted">{act.description}</p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg border border-sentinel-border/80 bg-sentinel-surface/70 p-2.5 text-[11px] sm:grid-cols-3">
                      <div>
                        <span className="text-sentinel-subtle">Affected Services</span>
                        <p className="font-mono text-sentinel-text">
                          {act.affectedServices.join(', ')}
                        </p>
                      </div>
                      <div>
                        <span className="text-sentinel-subtle">Target Container</span>
                        <p className="font-mono text-sentinel-text">
                          {act.targetContainer ?? 'Service policy'}
                        </p>
                      </div>
                      <div>
                        <span className="text-sentinel-subtle">Human Approval</span>
                        <p className="font-semibold text-amber-300">
                          {act.requiresHumanApproval ? 'Required before execution' : 'Auto-eligible'}
                        </p>
                      </div>
                    </div>

                    <div
                      className="mt-3.5 flex flex-wrap items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canReview && (
                        <>
                          <button
                            type="button"
                            onClick={() => setDialog({ kind: 'approve', action: act })}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve Action
                          </button>
                          <button
                            type="button"
                            onClick={() => setDialog({ kind: 'reject', action: act })}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/25"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject Action
                          </button>
                        </>
                      )}

                      {canExecute && (
                        <button
                          type="button"
                          onClick={() => setDialog({ kind: 'execute', action: act })}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Execute Authorized Action
                        </button>
                      )}

                      {act.executionStatus === 'succeeded' && (
                        <button
                          type="button"
                          disabled={verifyMutation.isPending}
                          onClick={() =>
                            verifyMutation.mutate(
                              { action: act },
                              {
                                onSuccess: (updated) => {
                                  const outcome =
                                    updated.verificationResult?.canonicalStatus ??
                                    updated.verificationResult?.status.toUpperCase() ??
                                    'UPDATED';
                                  toast.info(`Verification evaluated: ${outcome}`);
                                },
                                onError: (err) =>
                                  toast.error(err instanceof Error ? err.message : 'Verification check failed'),
                              }
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 disabled:opacity-50"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {verifyMutation.isPending ? 'Verifying...' : 'Verify with Latest Telemetry'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedActionId(act.id)}
                        className="ml-auto inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200"
                      >
                        <ClipboardList className="h-3.5 w-3.5" />
                        Audit & Verification
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Execution Record & Audit Trail"
            subtitle={activeAction ? `${activeAction.id} (${activeAction.actionKey})` : undefined}
          >
            {activeAction ? (
              <div className="space-y-4">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                    Allowlisted Parameters
                  </p>
                  <pre className="overflow-x-auto rounded-lg border border-sentinel-border bg-sentinel-bg/80 p-2.5 font-mono text-[11px] text-cyan-200">
                    {JSON.stringify(activeAction.parameters, null, 2)}
                  </pre>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                    Verification Evidence
                  </p>
                  {activeAction.verificationResult ? (
                    <div
                      className={`rounded-lg border p-3 text-xs ${
                        activeAction.verificationResult.status === 'passed'
                          ? 'border-emerald-500/35 bg-emerald-500/10'
                          : 'border-red-500/40 bg-red-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sentinel-text">
                          Verification:{' '}
                          {(
                            activeAction.verificationResult.canonicalStatus ??
                            activeAction.verificationResult.status
                          ).toUpperCase()}
                        </span>
                        <span className="font-mono text-[10px] text-sentinel-muted">
                          {activeAction.verificationResult.confirmedByBackend
                            ? 'Backend Confirmed'
                            : 'Pending Confirmation'}
                        </span>
                      </div>
                      {activeAction.approvalExpiresAt && (
                        <p className="mt-1 font-mono text-[10px] text-sentinel-muted">
                          Approval expires: {formatDateTime(activeAction.approvalExpiresAt)} · Attempts:{' '}
                          {activeAction.executionAttemptCount ?? 0}
                        </p>
                      )}
                      <p className="mt-1.5 text-[11px] text-sentinel-text">
                        {activeAction.verificationResult.summary}
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/10 pt-2 font-mono text-[11px]">
                        <div>
                          <span className="text-[10px] text-sentinel-muted">Latency Delta</span>
                          <p>
                            {activeAction.verificationResult.latencyBeforeMs}ms →{' '}
                            {activeAction.verificationResult.latencyAfterMs}ms
                          </p>
                        </div>
                        <div>
                          <span className="text-[10px] text-sentinel-muted">Error Delta</span>
                          <p>
                            {activeAction.verificationResult.errorRateBeforePercent}% →{' '}
                            {activeAction.verificationResult.errorRateAfterPercent}%
                          </p>
                        </div>
                      </div>
                      {activeAction.verificationResult.evidenceNotes &&
                        activeAction.verificationResult.evidenceNotes.length > 0 && (
                          <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-[11px] text-sentinel-muted">
                            {activeAction.verificationResult.evidenceNotes.map((note, idx) => (
                              <li key={idx}>• {note}</li>
                            ))}
                          </ul>
                        )}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-sentinel-border bg-sentinel-bg/60 p-3 text-xs text-sentinel-muted">
                      Verification runs automatically on the backend after execution completes.
                    </p>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-sentinel-subtle">
                    Immutable Audit History ({activeAction.auditTrail.length})
                  </p>
                  <div className="space-y-2">
                    {activeAction.auditTrail.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-lg border border-sentinel-border bg-sentinel-bg/70 p-2.5 text-[11px]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-cyan-300">
                            {entry.event}
                          </span>
                          <span className="text-[10px] text-sentinel-subtle">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1 text-sentinel-text">{entry.detail}</p>
                        <p className="mt-0.5 text-[10px] text-sentinel-muted">
                          Actor: {entry.actor}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-sentinel-muted">Select an action to inspect audit history.</p>
            )}
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(dialog)}
        title={
          dialog?.kind === 'approve'
            ? `Approve Allowlisted Recovery: ${dialog.action.actionKey}`
            : dialog?.kind === 'reject'
              ? `Reject Recovery Action: ${dialog.action.actionKey}`
              : `Confirm Execution: ${dialog?.action.actionKey ?? ''}`
        }
        description={
          dialog?.kind === 'approve'
            ? 'Human authorization is required before this recovery action can be executed.'
            : dialog?.kind === 'reject'
              ? 'Provide an audit reason for rejecting this recommended remediation.'
              : 'Send authorized execution request to the Sentinel FastAPI backend.'
        }
        confirmLabel={
          dialog?.kind === 'approve'
            ? 'Confirm Approval'
            : dialog?.kind === 'reject'
              ? 'Confirm Rejection'
              : 'Execute Action'
        }
        confirmVariant={dialog?.kind === 'reject' ? 'danger' : 'primary'}
        onCancel={() => {
          setDialog(null);
          setOperatorNote('');
        }}
        onConfirm={handleConfirm}
        busy={
          approveMutation.isPending || rejectMutation.isPending || executeMutation.isPending
        }
      >
        {dialog && dialog.kind !== 'execute' && (
          <div className="space-y-3">
            {dialog.kind === 'approve' && (
              <div className="space-y-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/5 p-3 text-[11px] text-sentinel-text">
                <p>
                  <span className="text-sentinel-muted">Action & Risk:</span>{' '}
                  <strong className="font-mono text-cyan-300">{dialog.action.actionKey}</strong>{' '}
                  ({dialog.action.riskClassification.toUpperCase()} risk)
                </p>
                <p>
                  <span className="text-sentinel-muted">Target:</span>{' '}
                  <span className="font-mono">
                    {dialog.action.targetContainer ?? dialog.action.affectedServices.join(', ')}
                  </span>
                </p>
                <p>
                  <span className="text-sentinel-muted">Reason:</span> {dialog.action.description || dialog.action.title}
                </p>
                <p>
                  <span className="text-sentinel-muted">Parameters:</span>{' '}
                  <code className="font-mono text-cyan-200">{JSON.stringify(dialog.action.parameters)}</code>
                </p>
                <p>
                  <span className="text-sentinel-muted">Verification Plan:</span>{' '}
                  Deterministic post-action telemetry stability evaluation (symbolic RecoveryVerifier).
                </p>
              </div>
            )}
            <label
              htmlFor="operator-audit-note"
              className="block text-xs font-medium text-sentinel-muted"
            >
              Operator Audit Comment (optional)
            </label>
            <input
              id="operator-audit-note"
              type="text"
              value={operatorNote}
              onChange={(e) => setOperatorNote(e.target.value)}
              placeholder="Enter operator authorization or rejection note"
              className="w-full rounded-lg border border-sentinel-border bg-sentinel-bg px-3 py-2 text-xs text-sentinel-text focus:border-cyan-500/60 focus:outline-none"
            />
          </div>
        )}
        {dialog && dialog.kind === 'execute' && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Target:{' '}
              <strong className="font-mono">{dialog.action.targetContainer ?? 'N/A'}</strong> —
              Action: <strong className="font-mono">{dialog.action.actionKey}</strong>
            </span>
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
};
