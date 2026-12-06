import React from 'react';
import { OperationalStage } from '@/types/sentinel';

const STAGES: OperationalStage[] = [
  'OBSERVE',
  'DETECT',
  'INVESTIGATE',
  'UNDERSTAND',
  'RECOVER',
  'VERIFY',
];

export const OperationalCycleStrip: React.FC<{ activeStage: OperationalStage }> = ({
  activeStage,
}) => {
  const activeIdx = STAGES.indexOf(activeStage);

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Sentinel operational cycle">
      {STAGES.map((stage, idx) => {
        const isCurrent = stage === activeStage;
        const isPast = idx < activeIdx;
        return (
          <React.Fragment key={stage}>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider transition-colors ${
                isCurrent
                  ? 'border border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : isPast
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border border-sentinel-border bg-sentinel-elevated/60 text-sentinel-subtle'
              }`}
            >
              {stage}
            </span>
            {idx < STAGES.length - 1 && (
              <span className="text-[10px] text-sentinel-subtle" aria-hidden="true">
                →
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
