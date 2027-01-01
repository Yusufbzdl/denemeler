/**
 * FotoAnket — Tarayıcı İçi Ücretsiz Türkçe OCR Motoru (Tesseract.js + Ön İşleme)
 *
 * Fotoğrafı OCR için gri tonlama + kontrast artırma ile iyileştirir ve
 * Tesseract.js (tur) kullanarak doğrudan tarayıcıda metne çevirir.
 */

import { LIMITS } from "./config.js";

let workerPromise = null;

function calculateOcrDimensions(width, height, maxDim = LIMITS.MAX_OCR_DIMENSION) {
  if (!width || !height) return { width: 1200, height: 900 };
  const largest = Math.max(width, height);
  if (largest <= maxDim) return { width: Math.round(width), height: Math.round(height) };
  const ratio = maxDim / largest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

/**
 * OCR doğruluğunu artırmak için görseli gri tonlamaya çevirir ve kontrastı güçlendirir.
 */
function enhanceCanvasForOcr(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;

  // Kontrast faktörü (kâğıt arka planını açar, mürekkebi koyulaştırır)
  const contrast = 1.45;
  const intercept = 128 * (1 - contrast);

  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let v = gray * contrast + intercept;
    if (v < 0) v = 0;
    else if (v > 255) v = 255;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export async function prepareImageForOcrFromFile(file) {
  if (!file || !file.type || !file.type.startsWith("image/")) {
    throw new Error("Lütfen geçerli bir fotoğraf dosyası seçin.");
  }

  const canvas = document.createElement("canvas");
  let previewUrl = "";

  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      const { width, height } = calculateOcrDimensions(bitmap.width, bitmap.height);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0, width, height);
    } finally {
      bitmap.close();
    }
  } else {
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Fotoğraf okunamadı."));
        el.src = objUrl;
      });
      const { width, height } = calculateOcrDimensions(img.naturalWidth, img.naturalHeight);
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  previewUrl = canvas.toDataURL("image/jpeg", 0.72);
  enhanceCanvasForOcr(canvas);
  const ocrDataUrl = canvas.toDataURL("image/png");

  return { previewUrl, ocrDataUrl };
}

export function prepareImageForOcrFromVideo(videoEl, mirror = false) {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (!vw || !vh) {
    throw new Error("Kamera görüntüsü henüz hazır değil.");
  }
  const { width, height } = calculateOcrDimensions(vw, vh);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoEl, 0, 0, width, height);

  const previewUrl = canvas.toDataURL("image/jpeg", 0.72);
  enhanceCanvasForOcr(canvas);
  const ocrDataUrl = canvas.toDataURL("image/png");

  return { previewUrl, ocrDataUrl };
}

async function getOcrWorker(onStatus) {
  if (workerPromise) return workerPromise;
  if (!window.Tesseract || typeof window.Tesseract.createWorker !== "function") {
    throw new Error("OCR kütüphanesi (Tesseract.js) yüklenemedi. İnternet bağlantınızı kontrol edin.");
  }

  workerPromise = window.Tesseract.createWorker("tur", 1, {
    logger: (m) => {
      if (typeof onStatus === "function" && m && m.status) {
        onStatus(m);
      }
    },
  }).catch((err) => {
    workerPromise = null;
    throw err;
  });

  return workerPromise;
}

/**
 * Bir veya birden fazla sayfa fotoğrafındaki Türkçe metinleri sırayla okur.
 */
export async function recognizePagesText(pages, onProgress) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error("Taranacak fotoğraf bulunamadı.");
  }

  let currentPageIdx = 0;
  const totalPages = pages.length;

  const worker = await getOcrWorker((m) => {
    if (typeof onProgress !== "function") return;
    const pct = Math.round((m.progress || 0) * 100);
    let label = "Türkçe metin motoru hazırlanıyor...";
    if (m.status === "loading tesseract core" || m.status === "loading language traineddata") {
      label = `Türkçe dil modeli indiriliyor (%${pct})...`;
    } else if (m.status === "recognizing text") {
      label = `Sayfa ${currentPageIdx + 1}/${totalPages} okunuyor (%${pct})...`;
    }
    const overallPct = Math.round(((currentPageIdx + (m.progress || 0)) / totalPages) * 100);
    onProgress({ label, percent: Math.min(99, Math.max(5, overallPct)) });
  });

  const texts = [];
  for (let i = 0; i < totalPages; i++) {
    currentPageIdx = i;
    if (typeof onProgress === "function") {
      onProgress({
        label: `Sayfa ${i + 1}/${totalPages} taranıyor...`,
        percent: Math.round((i / totalPages) * 100),
      });
    }
    const { data } = await worker.recognize(pages[i].ocrDataUrl);
    if (data && data.text) {
      texts.push(data.text.trim());
    }
  }

  if (typeof onProgress === "function") {
    onProgress({ label: "Sorular ayrıştırılıyor...", percent: 100 });
  }

  return texts.join("\n\n");
}
