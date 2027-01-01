import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Coffee,
  Download,
  FileText,
  Image as ImageIcon,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  UserRound,
} from 'lucide-react';
import presetsJson from './config/presets.json';
import sponsorsJson from './config/sponsors.json';
import { DropZone } from './components/DropZone';
import { PresetSelector } from './components/PresetSelector';
import { PrivacyBadge } from './components/PrivacyBadge';
import { SizeBadge } from './components/SizeBadge';
import { SponsorSlots } from './components/SponsorSlots';
import { compressToTargetKB } from './core/image/targetKbCompressor';
import { DropSuggestion, inspectDroppedImage } from './core/router/fileRouter';
import { ExamPreset, OutputFormat, ProcessingResult, SponsorConfig } from './types';

// Lazy-loaded so pdf-lib & pdfjs-dist never bloat initial mobile load
const PdfToolsPanel = lazy(() => import('./components/PdfToolsPanel'));

const presets = presetsJson as ExamPreset[];
const sponsorConfig = sponsorsJson as SponsorConfig;

type ActiveTab = 'images' | 'pdf';

const BG_SWATCHES = [
  { hex: '#FFFFFF', label: 'White' },
  { hex: '#F3F4F6', label: 'Light Gray' },
  { hex: '#DCEBFF', label: 'Passport Blue' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('images');

  const [selectedPresetId, setSelectedPresetId] = useState<string>('ssc-photo');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [suggestion, setSuggestion] = useState<DropSuggestion | null>(null);

  const [customWidth, setCustomWidth] = useState<number>(200);
  const [customHeight, setCustomHeight] = useState<number>(230);
  const [customMinKB, setCustomMinKB] = useState<number>(20);
  const [customMaxKB, setCustomMaxKB] = useState<number>(50);

  // Polish controls
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('image/jpeg');
  const [removePortraitBg, setRemovePortraitBg] = useState<boolean>(false);
  const [portraitBgColor, setPortraitBgColor] = useState<string>('#FFFFFF');
  const [cleanSignature, setCleanSignature] = useState<boolean>(false);
  const [signatureThreshold, setSignatureThreshold] = useState<number>(175);
  const [autoCropSignature, setAutoCropSignature] = useState<boolean>(true);
  const [enableStamp, setEnableStamp] = useState<boolean>(false);
  const [stampName, setStampName] = useState<string>('');
  const [stampDate, setStampDate] = useState<string>('');

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessingResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const activePreset = useMemo(
    () => presets.find((p) => p.id === selectedPresetId) || null,
    [selectedPresetId]
  );

  const isPhotoPreset = activePreset?.docType === 'photo';
  const isSignaturePreset = activePreset?.docType === 'signature';
  const effectiveCleanSignature = isPhotoPreset ? false : cleanSignature;
  const effectiveRemovePortraitBg = isSignaturePreset ? false : removePortraitBg;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelected = async (file: File) => {
    setSelectedFile(file);
    try {
      const info = await inspectDroppedImage(file);
      setSuggestion(info);
      if (info.detectedKind === 'signature') {
        setSelectedPresetId(info.recommendedPresetId);
        setCleanSignature(true);
        setRemovePortraitBg(false);
        setEnableStamp(false);
      } else {
        setCleanSignature(false);
      }
    } catch {
      setSuggestion(null);
    }
  };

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
      outputFormat,
      removePortraitBg: effectiveRemovePortraitBg,
      portraitBgColor,
      cleanSignature: effectiveCleanSignature,
      signatureThreshold,
      autoCropSignature,
      stampName: enableStamp ? stampName : '',
      stampDate: enableStamp ? stampDate : '',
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
  }, [
    selectedFile,
    activePreset,
    customWidth,
    customHeight,
    customMinKB,
    customMaxKB,
    outputFormat,
    effectiveRemovePortraitBg,
    portraitBgColor,
    effectiveCleanSignature,
    signatureThreshold,
    autoCropSignature,
    enableStamp,
    stampName,
    stampDate,
  ]);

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
          <div className="flex items-center gap-2">
            {sponsorConfig.upiTipUrl && (
              <a
                href={sponsorConfig.upiTipUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-accent/40 bg-accent/10 px-2.5 py-1.5 text-xs font-bold text-accent transition hover:bg-accent/20"
              >
                <span>₹ UPI</span>
              </a>
            )}
            <a
              href={sponsorConfig.tipUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-1.5 text-xs font-bold text-zinc-900 transition hover:brightness-105"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>Tip</span>
            </a>
          </div>
        </header>

        {/* Hero */}
        <section className="space-y-3">
          <PrivacyBadge />
          <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            Exact-KB docs for{' '}
            <span className="rounded bg-accent px-1.5 text-zinc-900">exams &amp; forms.</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Resize photos, replace portrait backgrounds, clean signatures, stamp DOP, and compress
            or merge PDFs inside your browser. Zero login, zero uploads.
          </p>
        </section>

        {/* Top Mode Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-borderSubtle bg-[#131313] p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('images')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              activeTab === 'images'
                ? 'bg-zinc-100 text-zinc-900'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span>Photos &amp; Signatures</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pdf')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              activeTab === 'pdf'
                ? 'bg-zinc-100 text-zinc-900'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>PDF Tools</span>
          </button>
        </div>

        {activeTab === 'pdf' ? (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-borderSubtle bg-card p-6 text-center text-xs text-zinc-400">
                Loading PDF engine locally...
              </div>
            }
          >
            <PdfToolsPanel />
          </Suspense>
        ) : (
          <>
            {/* Drop Zone */}
            <div className="space-y-2">
              <DropZone onFileSelected={handleFileSelected} selectedFile={selectedFile} />
              {suggestion && (
                <p className="rounded-xl border border-zinc-800 bg-[#141414] px-3 py-2 text-[11px] text-zinc-300">
                  <span className="font-semibold text-accent">Auto-detected:</span>{' '}
                  {suggestion.reason}
                </p>
              )}
            </div>

            {/* Preset Selector */}
            <section className="space-y-3 rounded-2xl border border-borderSubtle bg-[#131313] p-4">
              <PresetSelector
                presets={presets}
                selectedId={selectedPresetId}
                onSelect={(id) => {
                  setSelectedPresetId(id);
                  const preset = presets.find((p) => p.id === id);
                  if (preset?.docType === 'signature') {
                    setCleanSignature(true);
                    setRemovePortraitBg(false);
                    setEnableStamp(false);
                  } else if (preset?.docType === 'photo') {
                    setCleanSignature(false);
                  }
                }}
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

            {/* Polish Tools */}
            <section className="space-y-3 rounded-2xl border border-borderSubtle bg-[#131313] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Polish &amp; Format
                </span>
                <div className="inline-flex rounded-lg border border-borderSubtle bg-card p-0.5 text-[11px]">
                  {([
                    ['image/jpeg', 'JPG'],
                    ['image/png', 'PNG'],
                    ['image/webp', 'WebP'],
                  ] as [OutputFormat, string][]).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setOutputFormat(fmt)}
                      className={`rounded-md px-2.5 py-1 font-semibold transition ${
                        outputFormat === fmt
                          ? 'bg-accent text-zinc-900'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* AI Portrait Background Remover (for face photos) */}
              <div
                className={`rounded-xl border border-borderSubtle bg-card p-3 ${
                  isSignaturePreset ? 'opacity-60' : ''
                }`}
              >
                <label
                  className={`flex items-center justify-between gap-3 ${
                    isSignaturePreset ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <UserRound className="h-4 w-4 text-accent" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        White portrait background (AI · local)
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isSignaturePreset
                          ? 'For face/passport photos — disabled on Signature presets.'
                          : 'Replaces walls with pure white; keeps face & clothes natural (~250 KB model loads once).'}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isSignaturePreset}
                    checked={effectiveRemovePortraitBg}
                    onChange={(e) => {
                      setRemovePortraitBg(e.target.checked);
                      if (e.target.checked) setCleanSignature(false);
                    }}
                    className="h-4 w-4 accent-[#f5d565] disabled:cursor-not-allowed"
                  />
                </label>

                {effectiveRemovePortraitBg && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-borderSubtle pt-3 text-[11px]">
                    <span className="text-zinc-400">Background:</span>
                    {BG_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        onClick={() => setPortraitBgColor(s.hex)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 font-medium transition ${
                          portraitBgColor === s.hex
                            ? 'border-accent bg-accent/15 text-accent'
                            : 'border-borderSubtle bg-[#111111] text-zinc-300 hover:border-zinc-500'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-zinc-500"
                          style={{ backgroundColor: s.hex }}
                        />
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Signature Cleaner (guarded on Photo presets) */}
              <div
                className={`rounded-xl border border-borderSubtle bg-card p-3 ${
                  isPhotoPreset ? 'opacity-60' : ''
                }`}
              >
                <label
                  className={`flex items-center justify-between gap-3 ${
                    isPhotoPreset ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-accent" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        Signature background cleaner (ink scans only)
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {isPhotoPreset
                          ? 'Disabled on Photo presets to keep skin tone & lighting natural.'
                          : 'Turns paper shadows pure white & sharpens ink'}
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={isPhotoPreset}
                    checked={effectiveCleanSignature}
                    onChange={(e) => {
                      setCleanSignature(e.target.checked);
                      if (e.target.checked) setRemovePortraitBg(false);
                    }}
                    className="h-4 w-4 accent-[#f5d565] disabled:cursor-not-allowed"
                  />
                </label>

                {effectiveCleanSignature && (
                  <div className="mt-3 space-y-2 border-t border-borderSubtle pt-3 text-[11px] text-zinc-400">
                    <div className="flex items-center justify-between">
                      <span>Whitening threshold</span>
                      <span className="font-semibold text-zinc-200">{signatureThreshold}</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={235}
                      value={signatureThreshold}
                      onChange={(e) => setSignatureThreshold(Number(e.target.value))}
                      className="w-full accent-[#f5d565]"
                    />
                    <label className="flex items-center gap-2 text-zinc-300">
                      <input
                        type="checkbox"
                        checked={autoCropSignature}
                        onChange={(e) => setAutoCropSignature(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#f5d565]"
                      />
                      <span>Auto-crop blank paper margins</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Name & DOP Stamp */}
              <div className="rounded-xl border border-borderSubtle bg-card p-3">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Stamp className="h-4 w-4 text-accent" />
                    <div>
                      <div className="text-xs font-semibold text-zinc-100">
                        Name &amp; Date of Photo (DOP) stamp
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Adds a clean white strip at bottom of passport photo
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={enableStamp}
                    onChange={(e) => setEnableStamp(e.target.checked)}
                    className="h-4 w-4 accent-[#f5d565]"
                  />
                </label>

                {enableStamp && (
                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-borderSubtle pt-3 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Candidate Name"
                      value={stampName}
                      onChange={(e) => setStampName(e.target.value)}
                      className="rounded-lg border border-borderSubtle bg-[#111111] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Date e.g. 01-01-2027"
                      value={stampDate}
                      onChange={(e) => setStampDate(e.target.value)}
                      className="rounded-lg border border-borderSubtle bg-[#111111] px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </section>

            {/* Output Card */}
            {(processing || error || result) && (
              <section className="space-y-3 rounded-2xl border border-borderSubtle bg-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                  <SlidersHorizontal className="h-4 w-4 text-accent" />
                  <span>Output Preview</span>
                </div>

                {processing && (
                  <p className="text-xs text-zinc-400">
                    {effectiveRemovePortraitBg
                      ? 'Removing background locally with AI (first run downloads ~250 KB model)...'
                      : 'Optimizing locally...'}
                  </p>
                )}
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
                          <span>Quality / Time</span>
                          <span className="font-semibold text-zinc-100">
                            {result.outputFormat === 'image/png'
                              ? 'Lossless'
                              : `${result.qualityUsed}%`}{' '}
                            · {result.processingMs} ms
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
          </>
        )}

        {/* Sponsor Slots */}
        <SponsorSlots config={sponsorConfig} />

        {/* Footer */}
        <footer className="pb-6 text-center text-[11px] text-zinc-500">
          FormKit · 100% Client-Side · Zero Server Storage
        </footer>
      </main>
    </div>
  );
}
