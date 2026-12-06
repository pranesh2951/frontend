import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  confirmVariant?: 'primary' | 'danger' | 'warning';
  children?: React.ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  confirmVariant = 'primary',
  children,
  onCancel,
  onConfirm,
  busy = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  const confirmStyle =
    confirmVariant === 'danger'
      ? 'bg-red-600 hover:bg-red-500 text-white border-red-400/40'
      : confirmVariant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-400/40'
        : 'bg-cyan-600 hover:bg-cyan-500 text-white border-cyan-400/40';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sentinel-dialog-title"
    >
      <div className="sentinel-panel-elevated w-full max-w-lg overflow-hidden">
        <div className="flex items-start justify-between gap-4 border-b border-sentinel-border px-5 py-4">
          <div>
            <h3
              id="sentinel-dialog-title"
              className="text-base font-semibold text-sentinel-text"
            >
              {title}
            </h3>
            <p className="mt-1 text-xs text-sentinel-muted">{description}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="rounded-md p-1 text-sentinel-muted transition hover:bg-sentinel-elevated hover:text-sentinel-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="px-5 py-4">{children}</div>}

        <div className="flex items-center justify-end gap-2.5 border-t border-sentinel-border bg-sentinel-bg/40 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-sentinel-border bg-sentinel-elevated px-3.5 py-1.5 text-xs font-medium text-sentinel-text transition hover:border-sentinel-borderStrong disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${confirmStyle}`}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
