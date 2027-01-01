/**
 * FotoAnket (OCR) — Konfigürasyon ve Sabitler
 */

export const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

export const LIMITS = {
  MAX_SCAN_PAGES: 6,
  MIN_QUESTIONS: 1,
  MAX_QUESTIONS: 50,
  MIN_OPTIONS: 2,
  MAX_OPTIONS: 12,
  MAX_TITLE_LENGTH: 160,
  MAX_DESCRIPTION_LENGTH: 500,
  MAX_QUESTION_LENGTH: 500,
  MAX_OCR_DIMENSION: 1800,
};

export const QUESTION_TYPES = {
  single: { id: "single", label: "Tekli Seçim", icon: "🔘" },
  multiple: { id: "multiple", label: "Çoklu Seçim", icon: "☑️" },
  rating: { id: "rating", label: "1–5 Yıldız", icon: "⭐" },
  text: { id: "text", label: "Açık Uçlu Metin", icon: "✍️" },
};
