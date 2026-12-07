import { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { SafeImage } from './SafeImage';
import {
  compressImageToDataUrl,
  estimateDataUrlBytes,
  formatBytesFr,
  isImportedDataImage,
} from '../../utils/imageImport';

export interface ImagePresetOption {
  label: string;
  url: string;
}

interface ImageDropImporterProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  fallbackTitle?: string;
  presets?: ImagePresetOption[];
  defaultResetUrl?: string;
  defaultResetLabel?: string;
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
  preserveAlpha?: boolean;
  compact?: boolean;
  helperText?: string;
}

export function ImageDropImporter({
  label,
  value,
  onChange,
  fallbackTitle,
  presets,
  defaultResetUrl,
  defaultResetLabel = 'Logo par défaut',
  maxWidth = 960,
  maxHeight = 640,
  maxChars = 180_000,
  preserveAlpha = false,
  compact = false,
  helperText = 'PNG, JPG ou WebP depuis votre téléphone ou ordinateur (compressé automatiquement).',
}: ImageDropImporterProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxWidth,
        maxHeight,
        maxChars,
        preserveAlpha,
      });
      onChange(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible d’importer cette image.');
    } finally {
      setIsProcessing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const imported = isImportedDataImage(value);
  const sizeBadge = imported ? formatBytesFr(estimateDataUrlBytes(value)) : null;

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="block text-xs font-semibold text-slate-700">
          {label}
        </label>
        {sizeBadge && (
          <span className="inline-flex items-center rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
            Image importée · {sizeBadge}
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          void handleFile(dropped);
        }}
        className={`rounded-2xl border-2 border-dashed transition-colors ${compact ? 'p-2' : 'p-3'} ${
          isDragging
            ? 'border-[#F97316] bg-orange-50/60'
            : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/*"
          aria-label={label}
          onChange={(e) => void handleFile(e.target.files?.[0])}
          className="sr-only"
        />

        <div className={`flex flex-col sm:flex-row items-stretch sm:items-center ${compact ? 'gap-2.5' : 'gap-3'}`}>
          <div
            className={`${
              compact ? 'w-14 h-14' : 'w-full sm:w-28 h-28 sm:h-20'
            } rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0 flex items-center justify-center`}
          >
            {value ? (
              <SafeImage
                key={value}
                src={value}
                alt={fallbackTitle || label}
                fallbackTitle={fallbackTitle || label}
                className={compact ? 'w-full h-full object-contain p-1' : 'w-full h-full object-cover'}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 p-1.5 text-center">
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] mt-0.5">Aucune image</span>
              </div>
            )}
          </div>

          <div className={`flex-1 min-w-0 ${compact ? 'space-y-1.5' : 'space-y-2'}`}>
            <p className="text-xs text-slate-600 leading-snug">{helperText}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => inputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-60 px-3 text-xs font-semibold text-white transition-colors ${
                  compact ? 'py-1.5 min-h-[32px]' : 'py-2 min-h-[38px]'
                }`}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    <span>Compression...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{value ? 'Remplacer depuis l’appareil' : 'Importer depuis l’appareil'}</span>
                  </>
                )}
              </button>

              {defaultResetUrl && value !== defaultResetUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onChange(defaultResetUrl);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 ${
                    compact ? 'py-1.5 min-h-[32px]' : 'py-2 min-h-[38px]'
                  }`}
                >
                  <span>{defaultResetLabel}</span>
                </button>
              )}

              {value && !defaultResetUrl && (
                <button
                  type="button"
                  aria-label="Retirer l’image sélectionnée"
                  onClick={() => {
                    setErrorMsg(null);
                    onChange('');
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white hover:bg-red-50 px-2.5 text-xs font-semibold text-red-700 ${
                    compact ? 'py-1.5 min-h-[32px]' : 'py-2 min-h-[38px]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retirer</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {errorMsg}
        </p>
      )}

      {presets && presets.length > 0 && (
        <div className={compact ? 'space-y-1' : 'space-y-1.5 pt-0.5'}>
          <p className="text-[11px] font-medium text-slate-500">
            Ou choisir une illustration intégrée :
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  onChange(preset.url);
                }}
                className={`rounded-lg border px-2 py-0.5 text-xs font-medium transition-colors ${
                  value === preset.url
                    ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
