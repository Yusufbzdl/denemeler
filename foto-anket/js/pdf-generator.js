/**
 * FotoAnket — PDF Metin Çıkarıcı & Taslak Tabanlı Akıllı Anket/Test Üretici
 *
 * 1) PDF.js ile dijital PDF'lerden hızlı metin çıkarır (resim-PDF ise sayfa görselleri üretir).
 * 2) Seçilen taslağa (Hazır Soruları Çıkar, Konu Anketi, Bilgi Testi, Karma),
 *    soru sayısına (1–30) ve şık sayısına (2–5) göre mantıklı Türkçe anket üretir.
 * 3) İsteğe bağlı olarak kullanıcının kendi ücretsiz Gemini API anahtarıyla AI üretimini destekler.
 */

import { parseOcrTextToSurvey } from "./parser.js";

export const PDF_TEMPLATES = {
  survey: {
    id: "survey",
    label: "Konu & Görüş Anketi",
    icon: "📊",
    desc: "PDF konularından değerlendirme, öncelik ve memnuniyet soruları üretir.",
  },
  quiz: {
    id: "quiz",
    label: "Bilgi Testi (Sınav)",
    icon: "🎓",
    desc: "PDF içeriğindeki kavram ve cümlelerden çoktan seçmeli test üretir.",
  },
  mixed: {
    id: "mixed",
    label: "Karma Anket",
    icon: "⚡",
    desc: "Tekli, çoklu, 1–5 yıldız ve açık uçlu soruları dengeli karıştırır.",
  },
  extract: {
    id: "extract",
    label: "PDF'teki Soruları Çıkar",
    icon: "📋",
    desc: "PDF zaten soru/anket içeriyorsa mevcut soruları ve şıkları ayırır.",
  },
};

const TR_STOPWORDS = new Set([
  "ve", "veya", "ile", "için", "icin", "gibi", "daha", "çok", "cok", "ama", "fakat",
  "ancak", "lakin", "çünkü", "cunku", "bu", "şu", "su", "bir", "birçok", "bircok",
  "her", "bazı", "bazi", "tüm", "tum", "bütün", "butun", "olarak", "olan", "oldu",
  "olur", "olmak", "olan", "üzere", "uzere", "göre", "gore", "kadar", "sonra", "önce",
  "once", "diğer", "diger", "aynı", "ayni", "hem", "ise", "diye", "de", "da", "ki",
  "mi", "mı", "mu", "mü", "ne", "nasıl", "nasil", "neden", "niçin", "nicin", "kim",
  "hangi", "kendi", "biz", "siz", "onlar", "ben", "sen", "bunu", "buna", "bunun",
  "şekilde", "sekilde", "tarafından", "tarafindan", "arasında", "arasinda", "üzerinde",
  "uzerinde", "içinde", "icinde", "yönelik", "yonelik", "ilgili", "yapılan", "yapilan",
  "edilen", "verilen", "alınan", "alinan", "bulunan", "sağlar", "saglar", "vardır",
  "vardir", "yoktur", "olabilir", "gereklidir", "gerekir", "sayfa", "bölüm", "bolum",
]);

const LIKERT_SCALES = {
  2: ["Evet, yeterli / olumlu", "Hayır, geliştirilmeli"],
  3: ["Katılıyorum / Olumlu", "Kararsızım / Orta", "Katılmıyorum / Yetersiz"],
  4: ["Kesinlikle Katılıyorum", "Katılıyorum", "Kısmen Katılıyorum", "Katılmıyorum"],
  5: ["Kesinlikle Katılıyorum", "Katılıyorum", "Kararsızım", "Katılmıyorum", "Kesinlikle Katılmıyorum"],
};

const QUALITY_SCALES = {
  2: ["Oldukça net ve anlaşılır", "Daha fazla açıklama gerekli"],
  3: ["Çok faydalı", "Orta düzeyde faydalı", "Geliştirilmeli"],
  4: ["Çok iyi", "İyi", "Orta", "Yetersiz"],
  5: ["Mükemmel", "İyi", "Orta", "Zayıf", "Çok Zayıf"],
};

const FREQUENCY_SCALES = {
  2: ["Sıkça kullanırım / uygularım", "Nadiren veya hiç"],
  3: ["Her zaman", "Bazen", "Hiçbir zaman"],
  4: ["Her zaman", "Sıklıkla", "Bazen", "Nadiren"],
  5: ["Her zaman", "Sıklıkla", "Bazen", "Nadiren", "Hiçbir zaman"],
};

function cleanText(raw) {
  return String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitSentences(text) {
  const flat = cleanText(text).replace(/\n+/g, " ");
  return flat
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 240 && /[a-zA-ZçğıöşüÇĞİÖŞÜ]{4,}/.test(s));
}

function extractHeadingsAndBullets(text) {
  const lines = cleanText(text)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && l.length <= 95);

  const headings = [];
  const seen = new Set();

  for (const line of lines) {
    const cleaned = line
      .replace(/^(?:\d+(?:\.\d+)*[.):\-–]?\s+|[-•*▪○☐]\s+)/, "")
      .replace(/[:;.,]+$/, "")
      .trim();
    if (cleaned.length < 4 || cleaned.length > 75) continue;
    if (/^\d+$/.test(cleaned)) continue;
    const key = cleaned.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;

    // Başlık veya madde gibi duran satırlar (çok uzun cümle değil)
    const wordCount = cleaned.split(/\s+/).length;
    if (wordCount >= 1 && wordCount <= 10 && !cleaned.endsWith("?")) {
      seen.add(key);
      headings.push(cleaned);
    }
  }
  return headings;
}

function extractKeywords(text, limit = 40) {
  const words = cleanText(text)
    .replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w));

  const freq = new Map();
  const displayForm = new Map();

  for (const w of words) {
    const lower = w.toLocaleLowerCase("tr-TR");
    if (TR_STOPWORDS.has(lower)) continue;
    freq.set(lower, (freq.get(lower) || 0) + 1);
    if (!displayForm.has(lower)) {
      displayForm.set(lower, w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1));
    }
  }

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([lower]) => displayForm.get(lower));
}

function shuffleDeterministic(arr, seed) {
  const out = [...arr];
  let s = seed + 17;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickUniqueItems(pool, count, startIdx = 0) {
  if (pool.length === 0) return [];
  const res = [];
  const used = new Set();
  for (let i = 0; i < pool.length && res.length < count; i++) {
    const item = pool[(startIdx + i) % pool.length];
    const k = item.toLocaleLowerCase("tr-TR");
    if (!used.has(k)) {
      used.add(k);
      res.push(item);
    }
  }
  return res;
}

function buildSurveyQuestions(topics, keywords, sentences, questionCount, optionCount) {
  const pool = topics.length >= 4 ? topics : [...topics, ...keywords];
  const safeTopics = pool.length > 0 ? pool : ["Genel İçerik", "Temel Kavramlar", "Uygulama", "Örnekler", "Özet"];
  const likert = LIKERT_SCALES[optionCount] || LIKERT_SCALES[4];
  const quality = QUALITY_SCALES[optionCount] || QUALITY_SCALES[4];
  const freq = FREQUENCY_SCALES[optionCount] || FREQUENCY_SCALES[4];

  const templates = [
    (t) => ({
      question_text: `"${t}" konusu belgede yeterince açık ve anlaşılır şekilde ele alınmış mı?`,
      question_type: "single",
      options: [...quality],
      is_required: true,
    }),
    (t) => ({
      question_text: `"${t}" başlığının günlük kullanım veya uygulama açısından faydalı olduğunu düşünüyor musunuz?`,
      question_type: "single",
      options: [...likert],
      is_required: true,
    }),
    (t, idx) => {
      const opts = pickUniqueItems(safeTopics, optionCount, idx);
      while (opts.length < optionCount) opts.push(`Diğer konu ${opts.length + 1}`);
      return {
        question_text: `Aşağıdaki belge konularından hangisine daha fazla detay veya örnek eklenmelidir?`,
        question_type: "single",
        options: opts,
        is_required: true,
      };
    },
    (t) => ({
      question_text: `"${t}" konusunu pratikte ne sıklıkla kullanıyorsunuz / karşılaşıyorsunuz?`,
      question_type: "single",
      options: [...freq],
      is_required: true,
    }),
    (t, idx) => {
      const opts = pickUniqueItems(safeTopics, optionCount, idx + 1);
      while (opts.length < optionCount) opts.push(`Ek başlık ${opts.length + 1}`);
      return {
        question_text: `Aşağıdaki başlıklar arasından sizin için en öncelikli olanları seçiniz.`,
        question_type: "multiple",
        options: opts,
        is_required: true,
      };
    },
  ];

  const questions = [];
  for (let i = 0; i < questionCount; i++) {
    const topic = safeTopics[i % safeTopics.length];
    const fn = templates[i % templates.length];
    const q = fn(topic, i);
    // Aynı soru metninin tekrarını engelle
    if (questions.some((x) => x.question_text === q.question_text)) {
      q.question_text = `"${topic}" başlığıyla ilgili mevcut içeriği nasıl değerlendiriyorsunuz? (#${i + 1})`;
      q.question_type = "single";
      q.options = [...quality];
    }
    questions.push(q);
  }
  return questions;
}

function buildQuizQuestions(topics, keywords, sentences, questionCount, optionCount) {
  const allTerms = [...keywords, ...topics].filter((t) => t.length >= 4 && t.length <= 45);
  const questions = [];
  const usedSentences = new Set();

  // 1) Bilgi cümlelerinden boşluk doldurma / kavram eşleştirme soruları
  for (let sIdx = 0; sIdx < sentences.length && questions.length < questionCount; sIdx++) {
    const sentence = sentences[sIdx];
    if (usedSentences.has(sentence)) continue;

    // Bu cümlede geçen en güçlü anahtar kelimeyi bul
    let matchedTerm = null;
    for (const kw of keywords) {
      const re = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (re.test(sentence)) {
        matchedTerm = sentence.match(re)[0];
        break;
      }
    }
    if (!matchedTerm) continue;

    const distractors = allTerms
      .filter((t) => t.toLocaleLowerCase("tr-TR") !== matchedTerm.toLocaleLowerCase("tr-TR"))
      .slice(0, Math.max(optionCount * 3, 12));

    const pickedDistractors = pickUniqueItems(distractors, optionCount - 1, questions.length);
    if (pickedDistractors.length < optionCount - 1) continue;

    const blanked = sentence.replace(
      new RegExp(`\\b${matchedTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"),
      "________"
    );
    const correctDisplay = matchedTerm.charAt(0).toLocaleUpperCase("tr-TR") + matchedTerm.slice(1);
    const options = shuffleDeterministic([correctDisplay, ...pickedDistractors], questions.length + sIdx);

    usedSentences.add(sentence);
    questions.push({
      question_text: `Belgeye göre aşağıdaki ifadede boş bırakılan yere hangisi gelmelidir?\n"${blanked}"`,
      question_type: "single",
      options,
      is_required: true,
    });
  }

  // 2) Eksik kalan soruları konu/kavram doğrulama sorularıyla tamamla
  if (questions.length < questionCount) {
    const fallback = buildSurveyQuestions(topics, keywords, sentences, questionCount - questions.length, optionCount);
    questions.push(...fallback);
  }

  return questions.slice(0, questionCount);
}

function buildMixedQuestions(topics, keywords, sentences, questionCount, optionCount) {
  const safeTopics = topics.length > 0 ? topics : keywords.length > 0 ? keywords : ["Genel İçerik"];
  const surveyPart = buildSurveyQuestions(topics, keywords, sentences, questionCount, optionCount);
  const quizPart = buildQuizQuestions(topics, keywords, sentences, questionCount, optionCount);

  const questions = [];
  for (let i = 0; i < questionCount; i++) {
    const mod = i % 5;
    const topic = safeTopics[i % safeTopics.length];
    if (mod === 0 || mod === 1) {
      questions.push(surveyPart[i % surveyPart.length]);
    } else if (mod === 2) {
      questions.push(quizPart[i % quizPart.length]);
    } else if (mod === 3) {
      questions.push({
        question_text: `"${topic}" bölümünü 1 ile 5 arasında kaç yıldızla puanlarsınız?`,
        question_type: "rating",
        options: [],
        is_required: true,
      });
    } else {
      questions.push({
        question_text: `"${topic}" konusunda eklemek istediğiniz görüş veya öneriniz nedir?`,
        question_type: "text",
        options: [],
        is_required: false,
      });
    }
  }
  return questions;
}

/**
 * PDF metninden seçilen taslak, soru sayısı ve şık sayısına göre anket taslağı üretir.
 */
export function generateSurveyFromPdfText(
  rawText,
  { template = "survey", questionCount = 10, optionCount = 4, fileName = "" } = {}
) {
  const cleaned = cleanText(rawText);
  const qCount = Math.min(30, Math.max(1, Number(questionCount) || 10));
  const oCount = Math.min(5, Math.max(2, Number(optionCount) || 4));
  const cleanFileTitle = String(fileName || "")
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();

  if (template === "extract") {
    const parsed = parseOcrTextToSurvey(cleaned);
    const sliced = parsed.questions.slice(0, qCount).map((q) => {
      if ((q.question_type === "single" || q.question_type === "multiple") && q.options.length > oCount) {
        return { ...q, options: q.options.slice(0, oCount) };
      }
      return q;
    });
    return {
      suggestedTitle: parsed.suggestedTitle || cleanFileTitle || "PDF Anketi",
      questions: sliced,
    };
  }

  const topics = extractHeadingsAndBullets(cleaned);
  const keywords = extractKeywords(cleaned, 45);
  const sentences = splitSentences(cleaned);
  const suggestedTitle = cleanFileTitle
    ? `${cleanFileTitle} — ${PDF_TEMPLATES[template]?.label || "Anket"}`
    : topics[0]
      ? `${topics[0]} Anketi`
      : "PDF'ten Oluşturulan Anket";

  let questions = [];
  if (template === "quiz") {
    questions = buildQuizQuestions(topics, keywords, sentences, qCount, oCount);
  } else if (template === "mixed") {
    questions = buildMixedQuestions(topics, keywords, sentences, qCount, oCount);
  } else {
    questions = buildSurveyQuestions(topics, keywords, sentences, qCount, oCount);
  }

  return { suggestedTitle, questions };
}

/**
 * PDF dosyasından PDF.js ile metin çıkarır. Taranmış resim-PDF ise ilk 6 sayfayı görsele çevirir.
 */
export async function extractTextFromPdfFile(file, onProgress) {
  if (!file || (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf")) {
    throw new Error("Lütfen geçerli bir PDF dosyası seçin.");
  }

  if (!window.pdfjsLib) {
    throw new Error("PDF okuyucu kütüphanesi (PDF.js) yüklenemedi. İnternet bağlantınızı kontrol edin.");
  }

  if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;
  const maxPagesToRead = Math.min(totalPages, 40);

  const pageTexts = [];
  for (let p = 1; p <= maxPagesToRead; p++) {
    if (typeof onProgress === "function") {
      onProgress({
        label: `PDF okunuyor (Sayfa ${p}/${maxPagesToRead})...`,
        percent: Math.round((p / maxPagesToRead) * 85),
      });
    }
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const strings = content.items.map((item) => item.str || "").join(" ");
    pageTexts.push(strings);
  }

  const combinedText = cleanText(pageTexts.join("\n"));

  // Eğer dijital metin çok azsa (taranmış resim-PDF), ilk 6 sayfayı OCR için görsele çevir
  if (combinedText.length < 40) {
    const ocrPages = [];
    const maxOcrPages = Math.min(totalPages, 6);
    for (let p = 1; p <= maxOcrPages; p++) {
      if (typeof onProgress === "function") {
        onProgress({
          label: `Taranmış PDF tespit edildi — Sayfa ${p}/${maxOcrPages} hazırlanıyor...`,
          percent: Math.round((p / maxOcrPages) * 40),
        });
      }
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport }).promise;
      ocrPages.push({
        previewUrl: canvas.toDataURL("image/jpeg", 0.72),
        ocrDataUrl: canvas.toDataURL("image/png"),
      });
    }
    return { isScanned: true, text: "", ocrPages, totalPages };
  }

  return { isScanned: false, text: combinedText, ocrPages: [], totalPages };
}

/**
 * İsteğe bağlı: Kullanıcının kendi ücretsiz Google AI Studio (Gemini) API anahtarıyla
 * PDF içeriğinden yüksek kaliteli Türkçe anket/test üretir.
 */
export async function generateSurveyWithGemini(rawText, { template, questionCount, optionCount, apiKey }) {
  const cleanKey = String(apiKey || "").trim();
  if (!cleanKey) throw new Error("Gemini API anahtarı boş.");

  const trimmedText = cleanText(rawText).slice(0, 28000);
  const templateDesc = PDF_TEMPLATES[template]?.label || "Anket";

  const prompt = `Aşağıdaki PDF içeriğine dayanarak Türkçe bir "${templateDesc}" oluştur.
Kurallar:
- Tam olarak ${questionCount} adet mantıklı, özgün ve net soru üret.
- Seçenekli sorularda tam olarak ${optionCount} adet anlamlı ve birbirinden farklı şık olsun.
- Taslak "${template}":
  * "survey": Görüş, değerlendirme, öncelik ve memnuniyet soruları ("single" ve "multiple").
  * "quiz": PDF'teki bilgilere dayalı çoktan seçmeli bilgi/kavrama test soruları ("single").
  * "mixed": "single", "multiple", "rating" (1-5 yıldız, options boş) ve "text" (açık uçlu, options boş) karışımı.
  * "extract": Metinde geçen soruları ve şıkları aynen çıkar.
- Yanıtı YALNIZCA şu geçerli JSON biçiminde ver, başka açıklama yazma:
{"title":"Anket Başlığı","questions":[{"question_text":"Soru?","question_type":"single","options":["Şık 1","Şık 2"],"is_required":true}]}

PDF İÇERİĞİ:
${trimmedText}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    throw new Error(`Gemini API hatası (${res.status}): Anahtarınızı veya kotanızı kontrol edin. ${errBody.slice(0, 120)}`);
  }

  const data = await res.json();
  const textOut = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const parsed = JSON.parse(textOut);
  if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error("Yapay zekâ geçerli soru listesi döndürmedi.");
  }

  return {
    suggestedTitle: String(parsed.title || "AI PDF Anketi").trim(),
    questions: parsed.questions.slice(0, 30).map((q) => ({
      question_text: String(q.question_text || "").trim(),
      question_type: ["single", "multiple", "rating", "text"].includes(q.question_type) ? q.question_type : "single",
      options: Array.isArray(q.options) ? q.options.map((o) => String(o || "").trim()).filter(Boolean) : [],
      is_required: q.is_required !== false,
    })),
  };
}
