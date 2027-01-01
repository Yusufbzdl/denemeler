/**
 * FotoAnket (OCR) — Yerel Durum, İstatistik Motoru, Doğrulama ve CSV Dışa Aktarım
 */

const STORAGE_KEYS = {
  RESPONDENT_TOKEN: "fotoanket_ocr_resp_token_v1",
  MY_SURVEYS: "fotoanket_ocr_my_surveys_v1",
  ANSWERED_SURVEYS: "fotoanket_ocr_answered_v1",
  THEME: "fotoanket_theme_v1",
};

export function generateSecureToken(byteLength = 24) {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let out = "";
  for (let i = 0; i < byteLength * 2; i++) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export function getOrCreateRespondentToken() {
  try {
    let t = localStorage.getItem(STORAGE_KEYS.RESPONDENT_TOKEN);
    if (!t || t.length < 32) {
      t = generateSecureToken(24);
      localStorage.setItem(STORAGE_KEYS.RESPONDENT_TOKEN, t);
    }
    return t;
  } catch {
    return generateSecureToken(24);
  }
}

export function getMyCreatedSurveys() {
  const arr = safeRead(STORAGE_KEYS.MY_SURVEYS, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveCreatedSurvey(entry) {
  const list = getMyCreatedSurveys().filter((x) => x.id !== entry.id);
  list.unshift({
    id: entry.id,
    short_code: entry.short_code,
    title: entry.title,
    questionCount: entry.questionCount || 0,
    creator_token: entry.creator_token,
    created_at: entry.created_at || new Date().toISOString(),
  });
  safeWrite(STORAGE_KEYS.MY_SURVEYS, list.slice(0, 50));
}

export function removeCreatedSurvey(surveyId) {
  safeWrite(
    STORAGE_KEYS.MY_SURVEYS,
    getMyCreatedSurveys().filter((x) => x.id !== surveyId)
  );
}

export function getCreatorTokenForSurvey(surveyId) {
  const found = getMyCreatedSurveys().find((x) => x.id === surveyId);
  return found ? found.creator_token : null;
}

export function getMyAnsweredSurveys() {
  const arr = safeRead(STORAGE_KEYS.ANSWERED_SURVEYS, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveAnsweredSurvey(entry) {
  const list = getMyAnsweredSurveys().filter((x) => x.id !== entry.id);
  list.unshift({
    id: entry.id,
    short_code: entry.short_code,
    title: entry.title,
    questionCount: entry.questionCount || 0,
    answered_at: new Date().toISOString(),
  });
  safeWrite(STORAGE_KEYS.ANSWERED_SURVEYS, list.slice(0, 50));
}

export function getSavedTheme() {
  try {
    const t = localStorage.getItem(STORAGE_KEYS.THEME);
    if (t === "dark" || t === "light") return t;
  } catch {
    // ignore
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // ignore
  }
}

export function normalizeShortCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function isSurveyExpired(survey, nowMs = Date.now()) {
  if (!survey || !survey.expires_at) return false;
  const exp = new Date(survey.expires_at).getTime();
  return Number.isFinite(exp) && exp <= nowMs;
}

export function formatRemainingTime(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return "Süresiz";
  const diff = new Date(expiresAt).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Süresi doldu";
  const mins = Math.ceil(diff / 60000);
  if (mins < 60) return `${mins} dk kaldı`;
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  if (hrs < 24) return remM > 0 ? `${hrs} sa ${remM} dk kaldı` : `${hrs} saat kaldı`;
  const days = Math.floor(hrs / 24);
  return `${days} gün kaldı`;
}

export function validateSurveyDraft({ title, description, questions }) {
  const cleanTitle = String(title || "").trim();
  const cleanDesc = String(description || "").trim();
  if (cleanTitle.length < 2) return "Anket başlığı en az 2 karakter olmalıdır.";
  if (cleanTitle.length > 160) return "Anket başlığı en fazla 160 karakter olabilir.";
  if (cleanDesc.length > 500) return "Açıklama en fazla 500 karakter olabilir.";
  if (!Array.isArray(questions) || questions.length < 1) {
    return "Anket yayınlamak için en az 1 soru olmalıdır.";
  }
  if (questions.length > 50) return "En fazla 50 soru eklenebilir.";

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const text = String(q.question_text || "").trim();
    if (text.length < 2) {
      return `Soru ${i + 1} metni en az 2 karakter olmalıdır.`;
    }
    if (q.question_type === "single" || q.question_type === "multiple") {
      const opts = (q.options || []).map((o) => String(o || "").trim()).filter(Boolean);
      if (opts.length < 2) {
        return `Soru ${i + 1} için en az 2 seçenek gereklidir.`;
      }
    }
  }
  return null;
}

/**
 * Tüm sorular için canlı özet istatistiklerini hesaplar.
 */
export function computeSurveyStats(questions, responses) {
  const totalResponses = responses.length;
  const byQuestion = new Map();

  for (const q of questions) {
    if (q.question_type === "single" || q.question_type === "multiple") {
      const opts = Array.isArray(q.options) ? q.options : [];
      const counts = new Array(opts.length).fill(0);
      let answeredCount = 0;

      for (const r of responses) {
        const ans = r.answers?.[q.id];
        const sel = Array.isArray(ans?.selected) ? ans.selected : [];
        if (sel.length > 0) answeredCount++;
        for (const idx of sel) {
          const n = Number(idx);
          if (Number.isInteger(n) && n >= 0 && n < counts.length) {
            counts[n]++;
          }
        }
      }

      const maxCount = Math.max(0, ...counts);
      byQuestion.set(q.id, {
        type: q.question_type,
        answeredCount,
        options: opts.map((label, idx) => ({
          label,
          count: counts[idx],
          percentage: answeredCount > 0 ? Math.round((counts[idx] / answeredCount) * 100) : 0,
          isLeader: maxCount > 0 && counts[idx] === maxCount,
        })),
      });
    } else if (q.question_type === "rating") {
      let sum = 0;
      let count = 0;
      const dist = [0, 0, 0, 0, 0];
      for (const r of responses) {
        const val = Number(r.answers?.[q.id]?.rating) || 0;
        if (val >= 1 && val <= 5) {
          sum += val;
          count++;
          dist[val - 1]++;
        }
      }
      byQuestion.set(q.id, {
        type: "rating",
        answeredCount: count,
        avgRating: count > 0 ? Number((sum / count).toFixed(2)) : 0,
        distribution: dist,
      });
    } else {
      const texts = [];
      for (const r of responses) {
        const txt = String(r.answers?.[q.id]?.text || "").trim();
        if (txt) texts.push(txt);
      }
      byQuestion.set(q.id, {
        type: "text",
        answeredCount: texts.length,
        texts,
      });
    }
  }

  return { totalResponses, byQuestion };
}

/**
 * Anket sonuçlarını UTF-8 BOM'lu CSV (Excel uyumlu) metnine dönüştürür.
 */
export function exportResponsesToCsv(survey, questions, responses) {
  const escapeCell = (val) => {
    const s = String(val ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };

  const headers = ["Yanıt #", "Tarih", ...questions.map((q, i) => `S${i + 1}: ${q.question_text}`)];
  const rows = [headers.map(escapeCell).join(",")];

  responses.forEach((resp, idx) => {
    const cells = [idx + 1, resp.created_at || ""];
    for (const q of questions) {
      const ans = resp.answers?.[q.id];
      if (!ans) {
        cells.push("");
      } else if (q.question_type === "single" || q.question_type === "multiple") {
        const opts = Array.isArray(q.options) ? q.options : [];
        const labels = (ans.selected || []).map((i) => opts[i] ?? "").filter(Boolean);
        cells.push(labels.join(" | "));
      } else if (q.question_type === "rating") {
        cells.push(ans.rating || "");
      } else {
        cells.push(ans.text || "");
      }
    }
    rows.push(cells.map(escapeCell).join(","));
  });

  return "\uFEFF" + rows.join("\r\n");
}
