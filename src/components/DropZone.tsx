import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface DropZoneProps {
  onFileSelected: (file: File) => void;
  selectedFile: File | null;
}

const MAX_MB = 25;

export function DropZone({ onFileSelected, selectedFile }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateAndEmit = (file?: File) => {
    setError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPG, PNG, or WebP). PDF tools arrive in Sprint 3.');
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_MB} MB for smooth mobile processing.`);
      return;
    }
    onFileSelected(file);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          validateAndEmit(e.dataTransfer.files?.[0]);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
          dragging
            ? 'border-accent bg-accent/10'
            : 'border-borderSubtle bg-card hover:border-zinc-500'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => validateAndEmit(e.target.files?.[0])}
        />
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-800 text-accent">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="text-base font-semibold text-zinc-100">
          {selectedFile ? selectedFile.name : 'Drop your photo or signature'}
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          {selectedFile
            ? `${(selectedFile.size / 1024).toFixed(1)} KB · Tap to swap file`
            : 'JPG, PNG, or WebP · Max 25 MB · Instant local processing'}
        </p>
        <button
          type="button"
          className="mt-4 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-white"
        >
          {selectedFile ? 'Choose another image' : 'Choose file'}
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-amber-400">{error}</p>}
    </div>
  );
}
