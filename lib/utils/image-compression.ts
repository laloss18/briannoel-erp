export interface CompressedImageResult {
  dataUrl: string;
  byteSize: number;
  format: "webp" | "jpeg" | "original";
  width: number;
  height: number;
}

export interface CompressImageOptions {
  maxDimension?: number;
  quality?: number;
}

function estimateDataUrlByteSize(dataUrl: string): number {
  const base64Index = dataUrl.indexOf("base64,");
  if (base64Index === -1) return dataUrl.length;
  const base64 = dataUrl.slice(base64Index + 7);
  return Math.floor((base64.length * 3) / 4);
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  if (width >= height) {
    return {
      width: maxDimension,
      height: Math.max(1, Math.round((height * maxDimension) / width)),
    };
  }
  return {
    width: Math.max(1, Math.round((width * maxDimension) / height)),
    height: maxDimension,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo decodificar la imagen."));
    img.src = src;
  });
}

/**
 * Resizes and compresses a selected image into WebP (max 1280px, quality 0.80),
 * falling back to JPEG if the browser lacks WebP canvas encoding.
 */
export async function compressImageToWebp(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedImageResult> {
  const maxDimension = options.maxDimension ?? 1280;
  const quality = options.quality ?? 0.8;

  const sourceDataUrl = await readFileAsDataUrl(file);
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return {
      dataUrl: sourceDataUrl,
      byteSize: file.size || estimateDataUrlByteSize(sourceDataUrl),
      format: "original",
      width: 0,
      height: 0,
    };
  }

  try {
    const img = await loadImageElement(sourceDataUrl);
    const { width, height } = computeScaledDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        dataUrl: sourceDataUrl,
        byteSize: file.size || estimateDataUrlByteSize(sourceDataUrl),
        format: "original",
        width,
        height,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    const webpUrl = canvas.toDataURL("image/webp", quality);
    if (webpUrl.startsWith("data:image/webp")) {
      return {
        dataUrl: webpUrl,
        byteSize: estimateDataUrlByteSize(webpUrl),
        format: "webp",
        width,
        height,
      };
    }

    const jpegUrl = canvas.toDataURL("image/jpeg", quality);
    return {
      dataUrl: jpegUrl,
      byteSize: estimateDataUrlByteSize(jpegUrl),
      format: "jpeg",
      width,
      height,
    };
  } catch {
    return {
      dataUrl: sourceDataUrl,
      byteSize: file.size || estimateDataUrlByteSize(sourceDataUrl),
      format: "original",
      width: 0,
      height: 0,
    };
  }
}
