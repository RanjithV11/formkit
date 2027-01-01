import { ShieldCheck } from 'lucide-react';

export function PrivacyBadge() {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
      <ShieldCheck className="h-3.5 w-3.5" />
      <span>Runs locally · Nothing leaves this device</span>
    </div>
  );
}
