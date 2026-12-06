import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiClient, executeApiRequest } from '@/api/client';
import { AuthGateNotice } from '@/components/common/AuthGateNotice';
import { LoadingPanel, SectionCard } from '@/components/common/SectionCard';
import { StatusBadge } from '@/components/common/StatusBadge';

interface MemoryRow {
  id: string;
  incident_id: string;
  service_id: string;
  environment: string;
  validation_status: string;
  diagnosis_summary: string;
  approval_actor: string | null;
  verification_outcome: string | null;
  effective: boolean;
  recorded_at: string;
}

interface AuditRow {
  id: string;
  correlation_id: string | null;
  incident_id: string | null;
  entity_type: string;
  entity_id: string;
  event_type: string;
  actor: string;
  actor_role: string;
  detail: string;
  created_at: string;
}

export const AuditCentrePage: React.FC = () => {
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [m, a] = await Promise.all([
        executeApiRequest(async () => (await apiClient.get<MemoryRow[]>('/memory/relational')).data),
        executeApiRequest(async () => (await apiClient.get<AuditRow[]>('/audit/events')).data),
      ]);
      setMemories(m);
      setAudits(a);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load operational memory & audit events');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading && memories.length === 0 && audits.length === 0) {
    return <LoadingPanel label="Loading Operational Memory & Immutable Audit Ledger..." />;
  }

  return (
    <div className="space-y-5">
      {errorMsg && <AuthGateNotice message={errorMsg} onAuthenticated={() => void loadData()} />}
      <SectionCard
        title="Relational Operational Memory"
        subtitle="Incident -> Validation -> Repair Plan -> Approval -> Execution -> Verification Outcome"
        rightSlot={
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 rounded-lg border border-sentinel-border bg-sentinel-elevated px-2.5 py-1.5 text-xs text-sentinel-text"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sentinel-border text-[11px] text-sentinel-subtle">
              <tr>
                <th className="py-2 pr-3">Incident</th>
                <th className="py-2 pr-3">Service</th>
                <th className="py-2 pr-3">Validation</th>
                <th className="py-2 pr-3">Approver</th>
                <th className="py-2 pr-3">Outcome</th>
                <th className="py-2 pr-3">Diagnosis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-border/60">
              {memories.map((m) => (
                <tr key={m.id}>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{m.incident_id}</td>
                  <td className="py-2 pr-3">{m.service_id}</td>
                  <td className="py-2 pr-3">{m.validation_status}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{m.approval_actor || '-'}</td>
                  <td className="py-2 pr-3">
                    <StatusBadge variant={m.effective ? 'healthy' : 'critical'}>{m.verification_outcome || 'UNKNOWN'}</StatusBadge>
                  </td>
                  <td className="py-2 pr-3 text-sentinel-muted">{m.diagnosis_summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Immutable Audit Ledger" subtitle="Append-only record of operator decisions, validations, and security assessments">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sentinel-border text-[11px] text-sentinel-subtle">
              <tr>
                <th className="py-2 pr-3">Time</th>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-border/60">
              {audits.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-sentinel-subtle">{a.created_at}</td>
                  <td className="py-2 pr-3 font-mono text-cyan-300">{a.event_type}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{a.entity_type}:{a.entity_id}</td>
                  <td className="py-2 pr-3 font-mono text-[11px]">{a.actor} ({a.actor_role})</td>
                  <td className="py-2 pr-3 text-sentinel-text">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
