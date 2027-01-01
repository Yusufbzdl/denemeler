/**
 * FotoAnket — Konfigürasyon ve Sabitler
 */

export const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";
export const STORAGE_BUCKET = "photo-poll-images";

export const LIMITS = {
  MIN_PHOTOS: 2,
  MAX_PHOTOS: 8,
  MIN_TITLE_LENGTH: 2,
  MAX_TITLE_LENGTH: 140,
  MAX_DESCRIPTION_LENGTH: 400,
  MAX_LABEL_LENGTH: 60,
  MAX_IMAGE_DIMENSION: 1080,
  IMAGE_QUALITY: 0.82,
  MAX_UPLOAD_BYTES: 2 * 1024 * 1024, // 2 MB
};

export const POLL_MODES = {
  single: {
    id: "single",
    label: "Tekli Seçim",
    shortLabel: "Tekli",
    description: "Herkes en beğendiği 1 fotoğrafı seçer.",
  },
  multiple: {
    id: "multiple",
    label: "Çoklu Seçim",
    shortLabel: "Çoklu",
    description: "Birden fazla fotoğraf seçilebilir.",
  },
  rating: {
    id: "rating",
    label: "Yıldız Puanlama",
    shortLabel: "1–5 Yıldız",
    description: "Her fotoğrafa 1 ile 5 arası yıldız verilir.",
  },
  duel: {
    id: "duel",
    label: "İkili Düello",
    shortLabel: "A vs B",
    description: "Tam 2 fotoğraf yan yana kapışır.",
  },
};

export const DURATION_OPTIONS = [
  { value: 0, label: "Süresiz" },
  { value: 1, label: "1 Saat" },
  { value: 24, label: "24 Saat" },
  { value: 168, label: "7 Gün" },
];
