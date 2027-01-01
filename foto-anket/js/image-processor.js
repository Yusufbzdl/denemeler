/**
 * FotoAnket — Görsel İşleme, Boyutlandırma, Sıkıştırma ve EXIF/GPS Temizleme
 *
 * Canvas'a yeniden çizim yaparak tüm EXIF/GPS üst verilerini otomatik temizler
 * ve fotoğrafı mobil ağlarda saniyeler içinde yüklenecek boyuta indirir.
 */

import { LIMITS } from "./config.js";

let cachedWebpSupport = null;

export function supportsWebpEncode() {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    cachedWebpSupport = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

export function calculateScaledDimensions(width, height, maxDim = LIMITS.MAX_IMAGE_DIMENSION) {
  if (!width || !height || width <= 0 || height <= 0) {
    return { width: maxDim, height: maxDim };
  }
  const largest = Math.max(width, height);
  if (largest <= maxDim) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDim / largest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Görsel sıkıştırılamadı."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

async function encodeCanvasUnderLimit(canvas) {
  const mimeType = supportsWebpEncode() ? "image/webp" : "image/jpeg";
  const ext = mimeType === "image/webp" ? "webp" : "jpg";
  let quality = LIMITS.IMAGE_QUALITY;
  let blob = await canvasToBlob(canvas, mimeType, quality);

  while (blob.size > LIMITS.MAX_UPLOAD_BYTES && quality > 0.45) {
    quality = Number((quality - 0.12).toFixed(2));
    blob = await canvasToBlob(canvas, mimeType, quality);
  }

  if (blob.size > LIMITS.MAX_UPLOAD_BYTES) {
    throw new Error("Fotoğraf sıkıştırılmasına rağmen 2 MB sınırını aşıyor.");
  }

  return {
    blob,
    mimeType,
    ext,
    width: canvas.width,
    height: canvas.height,
    previewUrl: URL.createObjectURL(blob),
  };
}

/**
 * Canlı <video> akışından anlık fotoğraf karesi yakalar.
 */
export async function captureFromVideoElement(videoEl, mirror = false) {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (!vw || !vh) {
    throw new Error("Kamera görüntüsü henüz hazır değil.");
  }
  const { width, height } = calculateScaledDimensions(vw, vh);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Tarayıcı görsel motoru başlatılamadı.");
  }
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoEl, 0, 0, width, height);
  return encodeCanvasUnderLimit(canvas);
}

/**
 * Dosya/galeri seçicisinden gelen görseli okuyup sıkıştırır ve EXIF verisini temizler.
 */
export async function processImageFile(file) {
  if (!file || !file.type || !file.type.startsWith("image/")) {
    throw new Error("Lütfen geçerli bir görsel dosyası seçin.");
  }

  let bitmap = null;
  if (typeof createImageBitmap === "function") {
    try {
      bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      bitmap = null;
    }
  }

  if (bitmap) {
    try {
      const { width, height } = calculateScaledDimensions(bitmap.width, bitmap.height);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, width, height);
      return await encodeCanvasUnderLimit(canvas);
    } finally {
      bitmap.close();
    }
  }

  // Fallback for browsers without createImageBitmap
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Görsel okunamadı."));
      el.src = objectUrl;
    });
    const { width, height } = calculateScaledDimensions(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);
    return await encodeCanvasUnderLimit(canvas);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
