import { AlertTriangle, CheckCircle2 } from 'lucide-react';

interface SizeBadgeProps {
  passed: boolean;
  message: string;
}

export function SizeBadge({ passed, message }: SizeBadgeProps) {
  return (
    <div
      className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs ${
        passed
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      }`}
    >
      {passed ? (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <span>{message}</span>
    </div>
  );
}
