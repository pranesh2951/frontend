import React from 'react';
import { Link } from 'react-router-dom';
import { Database, RefreshCw, Settings, WifiOff } from 'lucide-react';
import { useSentinelStore } from '@/stores/sentinelStore';

interface SectionCardProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  rightSlot,
  className = '',
  children,
}) => (
  <section className={`sentinel-panel flex flex-col ${className}`}>
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-sentinel-border/80 px-4 py-3">
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold tracking-tight text-sentinel-text">
          {title}
        </h2>
        {subtitle && <p className="mt-0.5 truncate text-xs text-sentinel-muted">{subtitle}</p>}
      </div>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </header>
    <div className="flex-1 p-4">{children}</div>
  </section>
);

interface KpiCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
  accent?: 'blue' | 'cyan' | 'violet' | 'healthy' | 'warning' | 'critical';
}

const ACCENT_MAP = {
  blue: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
  cyan: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
  healthy: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  warning: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
  critical: 'text-red-400 bg-red-500/10 border-red-500/25',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  hint,
  icon,
  accent = 'cyan',
}) => (
  <div className="sentinel-panel flex items-start justify-between gap-3 p-4 transition-colors hover:border-sentinel-borderStrong">
    <div className="min-w-0">
      <p className="text-xs font-medium text-sentinel-muted">{label}</p>
      <p className="sentinel-mono-num mt-1.5 text-2xl font-semibold tracking-tight text-sentinel-text">
        {value}
      </p>
      {hint && <p className="mt-1 truncate text-[11px] text-sentinel-subtle">{hint}</p>}
    </div>
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${ACCENT_MAP[accent]}`}
    >
      {icon}
    </div>
  </div>
);

export const LoadingPanel: React.FC<{ label?: string }> = ({
  label = 'Loading live telemetry from Sentinel backend...',
}) => (
  <div className="sentinel-panel flex min-h-[200px] flex-col items-center justify-center gap-3 p-6 text-center">
    <RefreshCw className="h-5 w-5 animate-spin text-cyan-400" />
    <p className="text-xs text-sentinel-muted">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <div className="sentinel-panel flex flex-col items-center justify-center gap-2.5 p-8 text-center">
    <div className="flex h-10 w-10 items-center justify-center rounded-full border border-sentinel-border bg-sentinel-elevated text-sentinel-muted">
      {icon ?? <Database className="h-5 w-5" />}
    </div>
    <h3 className="text-sm font-semibold text-sentinel-text">{title}</h3>
    <p className="max-w-md text-xs text-sentinel-muted">{description}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const BackendErrorState: React.FC<{
  title?: string;
  error: unknown;
  onRetry?: () => void;
}> = ({ title = 'Unable to reach Sentinel FastAPI backend', error, onRetry }) => {
  const apiBaseUrl = useSentinelStore((s) => s.settings.apiBaseUrl);
  const triggerRefresh = useSentinelStore((s) => s.triggerRefresh);
  const message = error instanceof Error ? error.message : 'Backend connection failed';

  return (
    <div className="sentinel-panel flex flex-col items-center justify-center gap-3 border-red-500/30 bg-red-500/5 p-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-red-500/35 bg-red-500/10 text-red-300">
        <WifiOff className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-sentinel-text">{title}</h3>
      <p className="max-w-lg text-xs text-sentinel-muted">
        {message}. Ensure your FastAPI server is running at{' '}
        <span className="font-mono text-cyan-300">{apiBaseUrl}</span> with CORS enabled.
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => (onRetry ? onRetry() : triggerRefresh())}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Connection
        </button>
        <Link
          to="/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-sentinel-border bg-sentinel-elevated px-3.5 py-1.5 text-xs font-medium text-sentinel-text hover:border-sentinel-borderStrong"
        >
          <Settings className="h-3.5 w-3.5" />
          Configure Endpoint
        </Link>
      </div>
    </div>
  );
};
