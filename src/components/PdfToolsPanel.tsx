import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  FileStack,
  FileText,
  ImagePlus,
  Minimize2,
  Scissors,
  Trash2,
} from 'lucide-react';
import { compressPdfToTargetKB } from '../core/pdf/pdfCompress';
import { extractPdfPages, imagesToPdf, mergePdfs, PdfResult } from '../core/pdf/pdfMergeSplit';
import { SizeBadge } from './SizeBadge';

type PdfMode = 'compress' | 'extract' | 'merge' | 'images';

const TARGET_PRESETS = [100, 200, 300, 500, 1024];

export default function PdfToolsPanel() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<PdfMode>('compress');
  const [files, setFiles] = useState<File[]>([]);
  const [targetKB, setTargetKB] = useState<number>(200);
  const [pageRange, setPageRange] = useState<string>('1-2');
  const [grayscale, setGrayscale] = useState<boolean>(true);
  const [forceRasterize, setForceRasterize] = useState<boolean>(false);

  const [status, setStatus] = useState<string>('');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const switchMode = (next: PdfMode) => {
    setMode(next);
    setFiles([]);
    setResult(null);
    setError(null);
    setStatus('');
  };

  const handleFilesAdded = (list: FileList | null) => {
    if (!list) return;
    setError(null);
    setResult(null);
    const arr = Array.from(list);
    if (mode === 'compress' || mode === 'extract') {
      setFiles(arr.slice(0, 1));
    } else {
      setFiles((prev) => [...prev, ...arr]);
    }
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setResult(null);
  };

  const runAction = async () => {
    if (files.length === 0) return;
    setProcessing(true);
    setError(null);
    setResult(null);
    setStatus('Working locally...');

    try {
      let res: PdfResult;
      if (mode === 'compress') {
        res = await compressPdfToTargetKB(files[0], {
          targetKB,
          grayscale,
          forceRasterize,
          onStatus: setStatus,
        });
      } else if (mode === 'extract') {
        res = await extractPdfPages(files[0], pageRange);
      } else if (mode === 'merge') {
        res = await mergePdfs(files);
      } else {
        res = await imagesToPdf(files, targetKB);
      }

      const url = URL.createObjectURL(res.blob);
      setDownloadUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF processing failed.');
    } finally {
      setProcessing(false);
      setStatus('');
    }
  };

  const handleDownload = () => {
    if (!result || !downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = result.filename;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-borderSubtle bg-[#131313] p-1.5 sm:grid-cols-4">
        {([
          ['compress', 'Compress', Minimize2],
          ['extract', 'Extract Pages', Scissors],
          ['merge', 'Merge PDFs', FileStack],
          ['images', 'Images → PDF', ImagePlus],
        ] as const).map(([key, label, Icon]) => {
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => switchMode(key)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2.5 text-[11px] font-semibold transition ${
                active
                  ? 'bg-accent text-zinc-900'
                  : 'text-zinc-400 hover:bg-card hover:text-zinc-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* File picker */}
      <div
        onClick={() => inputRef.current?.click()}
        className="cursor-pointer rounded-2xl border-2 border-dashed border-borderSubtle bg-card p-6 text-center transition hover:border-zinc-500"
      >
        <input
          ref={inputRef}
          type="file"
          multiple={mode === 'merge' || mode === 'images'}
          accept={mode === 'images' ? 'image/jpeg,image/png,image/webp' : 'application/pdf'}
          className="hidden"
          onChange={(e) => {
            handleFilesAdded(e.target.files);
            e.target.value = '';
          }}
        />
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-800 text-accent">
          <FileText className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-zinc-100">
          {mode === 'compress' && 'Choose a PDF to compress'}
          {mode === 'extract' && 'Choose a PDF to keep only needed pages'}
          {mode === 'merge' && 'Add 2+ PDFs to combine'}
          {mode === 'images' && 'Add JPG/PNG photos to convert to A4 PDF'}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Processed locally in your browser · Zero uploads
        </p>
      </div>

      {/* Extract pages input */}
      {mode === 'extract' && (
        <section className="space-y-2 rounded-2xl border border-borderSubtle bg-[#131313] p-4">
          <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Pages to keep (keeps 100% sharp vector text)
          </label>
          <input
            type="text"
            value={pageRange}
            onChange={(e) => setPageRange(e.target.value)}
            placeholder="e.g. 1-2, 5"
            className="w-full rounded-lg border border-borderSubtle bg-card px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-accent focus:outline-none"
          />
          <p className="text-[11px] text-zinc-500">
            Example: <code className="text-zinc-300">1-2</code> keeps pages 1 and 2;{' '}
            <code className="text-zinc-300">1, 4, 7-9</code> keeps those exact pages.
          </p>
        </section>
      )}

      {/* Target size & compression options */}
      {(mode === 'compress' || mode === 'images') && (
        <section className="space-y-3 rounded-2xl border border-borderSubtle bg-[#131313] p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Target Max Size
            </span>
            <span className="font-semibold text-accent">{targetKB} KB</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TARGET_PRESETS.map((kb) => (
              <button
                key={kb}
                type="button"
                onClick={() => setTargetKB(kb)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  targetKB === kb
                    ? 'border-accent bg-accent/15 text-accent'
                    : 'border-borderSubtle bg-card text-zinc-300 hover:border-zinc-500'
                }`}
              >
                {kb >= 1024 ? '1 MB' : `< ${kb} KB`}
              </button>
            ))}
            <input
              type="number"
              min={20}
              max={10000}
              value={targetKB}
              onChange={(e) => setTargetKB(Math.max(20, Number(e.target.value) || 200))}
              className="w-20 rounded-lg border border-borderSubtle bg-card px-2 py-1 text-[11px] text-zinc-100 focus:border-accent focus:outline-none"
            />
          </div>

          {mode === 'compress' && (
            <div className="space-y-2 border-t border-borderSubtle pt-3 text-xs text-zinc-300">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>Grayscale mode (sharper &amp; smaller for B/W scans)</span>
                <input
                  type="checkbox"
                  checked={grayscale}
                  onChange={(e) => setGrayscale(e.target.checked)}
                  className="h-4 w-4 accent-[#f5d565]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span className="text-zinc-400">Force scan compression on text PDFs</span>
                <input
                  type="checkbox"
                  checked={forceRasterize}
                  onChange={(e) => setForceRasterize(e.target.checked)}
                  className="h-4 w-4 accent-[#f5d565]"
                />
              </label>
              {forceRasterize && (
                <p className="flex items-start gap-1.5 text-[11px] text-amber-400">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>Converts selectable text &amp; links into images to hit smaller sizes.</span>
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Selected file list */}
      {files.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-borderSubtle bg-card p-3.5">
          {files.map((f, idx) => (
            <div
              key={`${f.name}-${idx}`}
              className="flex items-center justify-between rounded-xl border border-borderSubtle bg-[#121212] px-3 py-2 text-xs"
            >
              <div className="min-w-0 pr-2">
                <p className="truncate font-medium text-zinc-100">{f.name}</p>
                <p className="text-[11px] text-zinc-400">{(f.size / 1024).toFixed(1)} KB</p>
              </div>
              <button
                type="button"
                onClick={() => removeFile(idx)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                aria-label="Remove file"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          <button
            type="button"
            disabled={processing || (mode === 'merge' && files.length < 2)}
            onClick={runAction}
            className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-zinc-900 transition hover:brightness-105 disabled:opacity-50"
          >
            {processing
              ? status || 'Processing...'
              : mode === 'compress'
              ? `Compress to < ${targetKB} KB`
              : mode === 'extract'
              ? `Extract Pages (${pageRange})`
              : mode === 'merge'
              ? `Merge ${files.length} PDFs`
              : `Convert ${files.length} Image${files.length > 1 ? 's' : ''} to PDF`}
          </button>
        </section>
      )}

      {error && <p className="text-xs text-amber-400">{error}</p>}

      {result && (
        <section className="space-y-3 rounded-2xl border border-borderSubtle bg-card p-4">
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-zinc-400">
              <span>Original → New</span>
              <span className="font-semibold text-zinc-100">
                {(result.originalBytes / 1024).toFixed(1)} KB →{' '}
                {(result.outputBytes / 1024).toFixed(1)} KB
              </span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Pages / Time</span>
              <span className="font-semibold text-zinc-100">
                {result.pageCount} · {result.processingMs} ms
              </span>
            </div>
          </div>

          <SizeBadge passed={result.passedTarget} message={result.note} />

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-zinc-900 transition hover:brightness-105"
          >
            <Download className="h-4 w-4" />
            <span>Download {result.filename}</span>
          </button>
        </section>
      )}
    </div>
  );
}
