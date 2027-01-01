import { ExamPreset } from '../types';

interface PresetSelectorProps {
  presets: ExamPreset[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function PresetSelector({ presets, selectedId, onSelect }: PresetSelectorProps) {
  const photos = presets.filter((p) => p.docType === 'photo');
  const signatures = presets.filter((p) => p.docType === 'signature');

  const renderChip = (preset: ExamPreset) => {
    const active = preset.id === selectedId;
    return (
      <button
        key={preset.id}
        type="button"
        onClick={() => onSelect(preset.id)}
        className={`rounded-xl border px-3 py-2 text-left transition ${
          active
            ? 'border-accent bg-accent/15 text-accent'
            : 'border-borderSubtle bg-card text-zinc-200 hover:border-zinc-500'
        }`}
      >
        <div className="text-xs font-semibold">{preset.label}</div>
        <div className="mt-0.5 text-[11px] text-zinc-400">
          {preset.widthPx}×{preset.heightPx}px · {preset.minKB}–{preset.maxKB} KB
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Photo Presets
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{photos.map(renderChip)}</div>
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
          Signature Presets
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {signatures.map(renderChip)}
          <button
            type="button"
            onClick={() => onSelect('custom')}
            className={`rounded-xl border px-3 py-2 text-left transition ${
              selectedId === 'custom'
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-borderSubtle bg-card text-zinc-200 hover:border-zinc-500'
            }`}
          >
            <div className="text-xs font-semibold">Custom Target</div>
            <div className="mt-0.5 text-[11px] text-zinc-400">Any px &amp; KB range</div>
          </button>
        </div>
      </div>
    </div>
  );
}
