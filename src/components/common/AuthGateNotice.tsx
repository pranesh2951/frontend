import React, { useState } from 'react';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { loginOperatorToken } from '@/api/client';
import { useSentinelStore } from '@/stores/sentinelStore';

interface AuthGateNoticeProps {
  message: string;
  onAuthenticated?: () => void;
}

/**
 * Surfaces HTTP 401/403 authorization errors transparently and lets operators sign in inline.
 */
export const AuthGateNotice: React.FC<AuthGateNoticeProps> = ({ message, onAuthenticated }) => {
  const setOperatorToken = useSentinelStore((s) => s.setOperatorToken);
  const triggerRefresh = useSentinelStore((s) => s.triggerRefresh);
  const [token, setToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isAuthError =
    message.toLowerCase().includes('authorization') ||
    message.includes('401') ||
    message.includes('403') ||
    message.toLowerCase().includes('token');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = token.trim();
    if (!cleaned) return;
    setSubmitting(true);
    try {
      const res = await loginOperatorToken(cleaned, 'operator@sentinel');
      setOperatorToken(cleaned);
      toast.success(`Authenticated as ${res.role ?? 'operator'}`);
      setToken('');
      triggerRefresh();
      onAuthenticated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid operator token');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-100">
      <div className="flex items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="font-semibold text-amber-200">
            {isAuthError ? 'Operator Authorization Required (Fail-Closed RBAC)' : 'Backend Request Error'}
          </div>
          <p className="text-[11px] text-amber-100/85">{message}</p>
          {isAuthError && (
            <form onSubmit={(e) => void handleLogin(e)} className="flex flex-wrap items-center gap-2 pt-1">
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-sentinel-bg px-2.5 py-1.5">
                <KeyRound className="h-3.5 w-3.5 text-amber-300" />
                <input
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Enter SENTINEL_OPERATOR_TOKEN..."
                  aria-label="Operator Token"
                  className="w-60 bg-transparent font-mono text-xs text-sentinel-text focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting || !token.trim()}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {submitting ? 'Verifying...' : 'Sign In & Reload'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
