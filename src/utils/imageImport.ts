export const MAX_IMPORT_RAW_BYTES = 12 * 1024 * 1024;
export const DEFAULT_MAX_IMAGE_CHARS = 180_000;

export interface ImageValidationResult {
  ok: boolean;
  error?: string;
}

const IMAGE_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.bmp',
]);

function hasImageExtension(name?: string): boolean {
  if (!name) return false;
  const lower = name.trim().toLowerCase();
  for (const ext of IMAGE_EXTENSIONS) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): ImageValidationResult {
  const isImageMime = file.type.startsWith('image/');
  if (!isImageMime && !hasImageExtension(file.name)) {
    return {
      ok: false,
      error: 'Veuillez choisir un fichier image (PNG, JPG, WebP ou SVG).',
    };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Le fichier image sélectionné est vide.' };
  }
  if (file.size > MAX_IMPORT_RAW_BYTES) {
    return {
      ok: false,
      error: 'Image trop volumineuse (12 Mo maximum avant compression).',
    };
  }
  return { ok: true };
}

export function computeTargetDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const safeMaxW = Math.max(1, Math.round(maxWidth));
  const safeMaxH = Math.max(1, Math.round(maxHeight));
  const ratio = Math.min(1, safeMaxW / width, safeMaxH / height);
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  if (!dataUrl.startsWith('data:')) {
    return dataUrl.length;
  }
  const base64Marker = ';base64,';
  const markerIndex = dataUrl.indexOf(base64Marker);
  if (markerIndex !== -1) {
    const base64 = dataUrl.slice(markerIndex + base64Marker.length);
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
    return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
  }
  const commaIdx = dataUrl.indexOf(',');
  return commaIdx === -1 ? dataUrl.length : Math.max(0, dataUrl.length - commaIdx - 1);
}

export function formatBytesFr(bytes: number): string {
  const safe = Math.max(0, Math.round(bytes));
  if (safe < 1024) return `${safe} o`;
  if (safe < 1024 * 1024) return `${Math.max(1, Math.round(safe / 1024))} Ko`;
  return `${(safe / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export function isImportedDataImage(src: string): boolean {
  return typeof src === 'string' && src.startsWith('data:image/');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier image.'));
      }
    };
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Format image non pris en charge par votre navigateur.'));
    img.src = src;
  });
}

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
  preserveAlpha?: boolean;
}

export async function compressImageToDataUrl(
  file: File,
  options?: CompressImageOptions
): Promise<string> {
  const validation = validateImageFile(file);
  if (!validation.ok) {
    throw new Error(validation.error || 'Fichier image invalide.');
  }

  const maxWidth = options?.maxWidth ?? 960;
  const maxHeight = options?.maxHeight ?? 640;
  const maxChars = options?.maxChars ?? DEFAULT_MAX_IMAGE_CHARS;

  // Keep lightweight SVGs sharp when small enough for Firestore
  if (file.type === 'image/svg+xml' && file.size <= 90_000) {
    const svgData = await readFileAsDataUrl(file);
    if (svgData.length <= maxChars) {
      return svgData;
    }
  }

  let objectUrl: string | null = null;
  let img: HTMLImageElement;
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(file);
      img = await loadHtmlImage(objectUrl);
    } else {
      const rawUrl = await readFileAsDataUrl(file);
      img = await loadHtmlImage(rawUrl);
    }
  } finally {
    if (objectUrl && typeof URL !== 'undefined') {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible de traiter cette image dans votre navigateur.');
  }

  let dims = computeTargetDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxWidth, maxHeight);
  const formats = options?.preserveAlpha ? ['image/webp', 'image/png'] : ['image/webp', 'image/jpeg'];
  const qualities = [0.84, 0.72, 0.58, 0.45];

  for (let pass = 0; pass < 3; pass++) {
    canvas.width = dims.width;
    canvas.height = dims.height;
    ctx.clearRect(0, 0, dims.width, dims.height);
    if (!options?.preserveAlpha) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, dims.width, dims.height);
    }
    ctx.drawImage(img, 0, 0, dims.width, dims.height);

    for (const mime of formats) {
      for (const quality of qualities) {
        const candidate = canvas.toDataURL(mime, quality);
        if (candidate.startsWith('data:image/') && candidate.length <= maxChars) {
          return candidate;
        }
      }
    }

    dims = {
      width: Math.max(160, Math.round(dims.width * 0.72)),
      height: Math.max(120, Math.round(dims.height * 0.72)),
    };
  }

  throw new Error('Cette image reste trop lourde après compression. Essayez une photo plus légère.');
}
