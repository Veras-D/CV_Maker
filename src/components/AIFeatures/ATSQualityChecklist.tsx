import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, ChevronDown } from 'lucide-react';
import { ResumeQualityAudit, ResumeAuditCheck, AuditCheckStatus } from '../../utils/resumeQualityAuditor';

const STATUS_META: Record<AuditCheckStatus, { icon: React.ReactNode; badge: string }> = {
  pass: {
    icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />,
    badge: 'text-emerald-300 bg-emerald-950/60 border-emerald-800/60'
  },
  warn: {
    icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />,
    badge: 'text-amber-300 bg-amber-950/60 border-amber-800/60'
  },
  fail: {
    icon: <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />,
    badge: 'text-rose-300 bg-rose-950/60 border-rose-800/60'
  }
};

const CheckRow: React.FC<{ check: ResumeAuditCheck }> = ({ check }) => {
  const meta = STATUS_META[check.status];
  const hasExpandable = check.details.length > 0 || Boolean(check.suggestion);

  if (!hasExpandable) {
    return (
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-950/60 border border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          {meta.icon}
          <span className="text-[11px] font-semibold text-slate-200 truncate">{check.label}</span>
          <span className="text-[10px] text-slate-400 truncate hidden sm:inline">· {check.summary}</span>
        </div>
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${meta.badge}`}>
          {check.score}%
        </span>
      </div>
    );
  }

  return (
    <details className="group/item rounded-lg bg-slate-950/60 border border-slate-800/80 overflow-hidden">
      <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-2 px-2.5 py-2 cursor-pointer select-none hover:bg-slate-900/60 transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <ChevronDown
            className="w-3 h-3 text-slate-500 shrink-0 -rotate-90 group-open/item:rotate-0 transition-transform duration-150 motion-reduce:transition-none"
            aria-hidden="true"
          />
          {meta.icon}
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-slate-200 block truncate">{check.label}</span>
            <span className="text-[10px] text-slate-400 block truncate">{check.summary}</span>
          </div>
        </div>
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${meta.badge}`}>
          {check.score}%
        </span>
      </summary>

      <div className="px-3 pb-2.5 pt-1 border-t border-slate-800/60 space-y-1.5 text-[11px]">
        {check.details.length > 0 && (
          <ul className="space-y-1 text-slate-300">
            {check.details.map((item, idx) => (
              <li key={idx} className="leading-snug text-[10px] text-slate-300 pl-2 border-l-2 border-slate-700">
                {item}
              </li>
            ))}
          </ul>
        )}
        {check.suggestion && (
          <p className="text-[10px] text-sky-300/90 bg-sky-950/30 border border-sky-900/40 rounded px-2 py-1 leading-snug">
            Tip: {check.suggestion}
          </p>
        )}
      </div>
    </details>
  );
};

export const ATSQualityChecklist: React.FC<{ audit?: ResumeQualityAudit }> = ({ audit }) => {
  if (!audit || audit.checks.length === 0) return null;

  const passedCount = audit.checks.filter(c => c.status === 'pass').length;

  return (
    <div className="pt-2 border-t border-slate-800/80 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase font-bold text-slate-400">
          Content, Impact & ATS Diagnostics
        </span>
        <span className="text-[10px] font-semibold text-slate-300">
          {passedCount}/{audit.checks.length} Passed
        </span>
      </div>

      <div className="space-y-1.5">
        {audit.checks.map(check => (
          <CheckRow key={check.id} check={check} />
        ))}
      </div>
    </div>
  );
};
