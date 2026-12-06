import React from 'react';
import {
  HealthStatus,
  IncidentSeverity,
  IncidentStatus,
  RecoveryExecutionStatus,
  RiskLevel,
} from '@/types/sentinel';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'healthy' | 'degraded' | 'critical' | 'info' | 'violet' | 'neutral';
  className?: string;
}

const VARIANT_STYLES: Record<NonNullable<BadgeProps['variant']>, string> = {
  healthy: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  degraded: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  critical: 'border-red-500/40 bg-red-500/15 text-red-300',
  info: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  violet: 'border-violet-500/35 bg-violet-500/12 text-violet-300',
  neutral: 'border-sentinel-borderStrong bg-sentinel-elevated/80 text-sentinel-muted',
};

export const StatusBadge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${VARIANT_STYLES[variant]} ${className}`}
  >
    {children}
  </span>
);

export function healthToVariant(health: HealthStatus): NonNullable<BadgeProps['variant']> {
  switch (health) {
    case 'healthy':
      return 'healthy';
    case 'degraded':
      return 'degraded';
    case 'critical':
      return 'critical';
    default:
      return 'neutral';
  }
}

export function severityToVariant(severity: IncidentSeverity): NonNullable<BadgeProps['variant']> {
  switch (severity) {
    case 'critical':
      return 'critical';
    case 'high':
      return 'degraded';
    case 'medium':
      return 'info';
    default:
      return 'neutral';
  }
}

export function incidentStatusToVariant(
  status: IncidentStatus
): NonNullable<BadgeProps['variant']> {
  switch (status) {
    case 'resolved':
      return 'healthy';
    case 'recovering':
    case 'identified':
      return 'violet';
    case 'investigating':
      return 'info';
    default:
      return 'critical';
  }
}

export function recoveryStatusToVariant(
  status: RecoveryExecutionStatus
): NonNullable<BadgeProps['variant']> {
  switch (status) {
    case 'succeeded':
      return 'healthy';
    case 'executing':
    case 'approved':
      return 'info';
    case 'recommended':
      return 'violet';
    case 'rejected':
      return 'neutral';
    case 'failed':
      return 'critical';
  }
}

export function riskToVariant(risk: RiskLevel): NonNullable<BadgeProps['variant']> {
  switch (risk) {
    case 'low':
      return 'healthy';
    case 'medium':
      return 'degraded';
    case 'high':
    case 'critical':
      return 'critical';
  }
}
