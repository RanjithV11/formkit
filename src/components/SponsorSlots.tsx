import { ArrowRight, Plus } from 'lucide-react';
import { SponsorConfig } from '../types';

interface SponsorSlotsProps {
  config: SponsorConfig;
}

export function SponsorSlots({ config }: SponsorSlotsProps) {
  return (
    <section className="rounded-2xl border border-borderSubtle bg-card p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Sponsored by
        </span>
        <a
          href={config.contactUrl}
          className="text-[11px] font-medium text-accent hover:underline"
        >
          Book a slot →
        </a>
      </div>

      <div className="space-y-2">
        {config.slots.map((slot) => {
          const isOpen = slot.status === 'open';
          return (
            <a
              key={slot.id}
              href={slot.url}
              target={slot.url.startsWith('http') ? '_blank' : undefined}
              rel={slot.url.startsWith('http') ? 'noreferrer' : undefined}
              className="flex items-center justify-between rounded-xl border border-borderSubtle bg-[#121212] px-3 py-2.5 transition hover:border-zinc-500"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isOpen ? 'bg-zinc-800 text-zinc-400' : 'bg-accent/15 text-accent'
                  }`}
                >
                  <Plus className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-100">{slot.name}</span>
                    {slot.badge && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                        {slot.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-400">{slot.tagline}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500" />
            </a>
          );
        })}
      </div>
    </section>
  );
}
