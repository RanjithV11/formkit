export type DocType = 'photo' | 'signature' | 'custom';
export type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ExamPreset {
  id: string;
  exam: string;
  label: string;
  docType: 'photo' | 'signature';
  widthPx: number;
  heightPx: number;
  minKB: number;
  maxKB: number;
  outputFormat: 'image/jpeg';
  note: string;
}

export interface SponsorSlot {
  id: string;
  status: 'featured' | 'active' | 'open';
  name: string;
  tagline: string;
  url: string;
  badge?: string;
}

export interface SponsorConfig {
  contactUrl: string;
  tipUrl: string;
  upiTipUrl?: string;
  tipLabel: string;
  slots: SponsorSlot[];
}

export interface ProcessingResult {
  blob: Blob;
  filename: string;
  originalBytes: number;
  outputBytes: number;
  widthPx: number;
  heightPx: number;
  qualityUsed: number;
  outputFormat: OutputFormat;
  passedTarget: boolean;
  statusMessage: string;
  processingMs: number;
}
