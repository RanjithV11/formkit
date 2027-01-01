import { useEffect, useMemo, useState } from 'react';
import { Coffee, Download, SlidersHorizontal } from 'lucide-react';
import presetsJson from './config/presets.json';
import sponsorsJson from './config/sponsors.json';
import { DropZone } from './components/DropZone';
import { PresetSelector } from './components/PresetSelector';
import { PrivacyBadge } from './components/PrivacyBadge';
import { SizeBadge } from './components/SizeBadge';
import { SponsorSlots } from './components/SponsorSlots';
import { compressToTargetKB } from './core/image/targetKbCompressor';
import { ExamPreset, ProcessingResult, SponsorConfig } from './types';

const presets = presetsJson as ExamPreset[];
const sponsorConfig = sponsorsJson as SponsorConfig;

export default function App() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>('ssc-photo');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customWidth, setCustomWidth] = useState<number>(200);
  const [customHeight, setCustomHeight] = useState<number>(230);
  const [customMinKB, setCustomMinKB] = useState<number>(20);
  const [customMaxKB, setCustomMaxKB] = useState<number>(50);

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === selectedPresetId) || null,
    [selectedPresetId]
  );

  // Clean up object URLs so mobile browser RAM stays free
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Re-run compression whenever file or target spec changes
  useEffect(() => {
    if (!selectedFile) return;

    let cancelled = false;
    const widthPx = activePreset ? activePreset.widthPx : customWidth;
    const heightPx = activePreset ? activePreset.heightPx : customHeight;
    const minKB = activePreset ? activePreset.minKB : customMinKB;
    const maxKB = activePreset ? activePreset.maxKB : customMaxKB;

    setProcessing(true);
    setError(null);

    compressToTargetKB(selectedFile, {
      widthPx,
      heightPx,
      minKB,
      maxKB,
    })
      .then((res) => {
        if (cancelled) return;
        const url = URL.createObjectURL(res.blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setResult(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setResult(null);
        setError(err instanceof Error ? err.message : 'Something went wrong while processing.');
      })
      .finally(() => {
        if (!cancelled) setProcessing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedFile, activePreset, customWidth, customHeight, customMinKB, customMaxKB]);

  const handleDownload = () => {
    if (!result || !previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = result.filename;
    a.click();
  };

  return (
    <div className="min-h-screen bg-[#0d0d0d] px-4 py-6 text-zinc-100">
      <main className="mx-auto max-w-xl space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-black text-zinc-900">
              F
            </span>
            <span className="text-lg font-extrabold tracking-tight">FormKit</span>
          </div>
          <a
            href={sponsorConfig.tipUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-zinc-900 transition hover:brightness-105"
          >
            <Coffee className="h-3.5 w-3.5" />
            <span>Tip</span>
          </a>
        </header>

        {/* Hero */}
        <section className="space-y-3">
          <PrivacyBadge />
          <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            Exact-KB photos for{' '}
            <span className="rounded bg-accent px-1.5 text-zinc-900">exams &amp; forms.</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Resize photos and signatures for SSC, UPSC, IBPS, GATE, PAN &amp; Passport directly
            inside your browser. Zero login, zero watermarks, zero uploads.
          </p>
        </section>

        {/* Drop Zone */}
        <DropZone onFileSelected={setSelectedFile} selectedFile={selectedFile} />

        {/* Preset Selector */}
        <section className="space-y-3 rounded-2xl border border-borderSubtle bg-[#131313] p-4">
          <PresetSelector
            presets={presets}
            selectedId={selectedPresetId}
            onSelect={setSelectedPresetId}
          />

          {activePreset ? (
            <p className="text-[11px] text-zinc-400">{activePreset.note}</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
              <label className="text-[11px] text-zinc-400">
                Width (px)
                <input
                  type="number"
                  value={customWidth}
                  onChange={(e) => setCustomWidth(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-borderSubtle bg-card px-2.5 py-1.5 text-xs text-zinc-100 focus:border-accent focus:outline-none"
                />
              </label>
              <label className="text-[11px] text-zinc-400">
                Height (px)
                <input
                  type="number"
                  value={customHeight}
                  onChange={(e) => setCustomHeight(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-borderSubtle bg-card px-2.5 py-1.5 text-xs text-zinc-100 focus:border-accent focus:outline-none"
                />
              </label>
              <label className="text-[11px] text-zinc-400">
                Min KB
                <input
                  type="number"
                  value={customMinKB}
                  onChange={(e) => setCustomMinKB(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-borderSubtle bg-card px-2.5 py-1.5 text-xs text-zinc-100 focus:border-accent focus:outline-none"
                />
              </label>
              <label className="text-[11px] text-zinc-400">
                Max KB
                <input
                  type="number"
                  value={customMaxKB}
                  onChange={(e) => setCustomMaxKB(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-borderSubtle bg-card px-2.5 py-1.5 text-xs text-zinc-100 focus:border-accent focus:outline-none"
                />
              </label>
            </div>
          )}
        </section>

        {/* Output Card */}
        {(processing || error || result) && (
          <section className="space-y-3 rounded-2xl border border-borderSubtle bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
              <SlidersHorizontal className="h-4 w-4 text-accent" />
              <span>Output Preview</span>
            </div>

            {processing && <p className="text-xs text-zinc-400">Optimizing locally...</p>}
            {error && <p className="text-xs text-amber-400">{error}</p>}

            {result && !processing && previewUrl && (
              <div className="space-y-3">
                <div className="flex flex-col items-center gap-3 rounded-xl border border-borderSubtle bg-[#101010] p-4 sm:flex-row">
                  <img
                    src={previewUrl}
                    alt="Resized preview"
                    className="max-h-36 max-w-[160px] rounded border border-zinc-700 bg-white object-contain"
                  />
                  <div className="w-full space-y-2 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Dimensions</span>
                      <span className="font-semibold text-zinc-100">
                        {result.widthPx} × {result.heightPx} px
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>Original → New</span>
                      <span className="font-semibold text-zinc-100">
                        {(result.originalBytes / 1024).toFixed(1)} KB →{' '}
                        {(result.outputBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <div className="flex justify-between text-zinc-400">
                      <span>JPEG Quality / Time</span>
                      <span className="font-semibold text-zinc-100">
                        {result.qualityUsed}% · {result.processingMs} ms
                      </span>
                    </div>
                  </div>
                </div>

                <SizeBadge passed={result.passedTarget} message={result.statusMessage} />

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-zinc-900 transition hover:brightness-105"
                >
                  <Download className="h-4 w-4" />
                  <span>Download {result.filename}</span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* Sponsor Slots */}
        <SponsorSlots config={sponsorConfig} />

        {/* Footer */}
        <footer className="pb-6 text-center text-[11px] text-zinc-500">
          FormKit Sprint 1 · 100% Client-Side · Zero Server Storage
        </footer>
      </main>
    </div>
  );
}
