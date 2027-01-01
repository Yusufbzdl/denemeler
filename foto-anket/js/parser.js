/**
 * FotoAnket — Akıllı Türkçe Soru & Şık Ayrıştırıcı (OCR Parser)
 *
 * Fotoğraftan okunan ham metni otomatik olarak başlık, sorular ve şıklara böler.
 * Desteklenen biçimler:
 * - Numaralı sorular: "1.", "1)", "Soru 1:", "S1-"
 * - Soru işaretiyle biten satırlar
 * - Harfli şıklar: "A)", "a.", "(B)", "C -" (yan yana tek satırda olsalar bile böler)
 * - Kutucuk/madde işaretli şıklar: "- ", "• ", "☐ ", "[ ] ", "○ "
 * - Şıksız sorularda otomatik "rating" (1-5/puan) veya "text" (açık uçlu) tahmini
 */

const QUESTION_PREFIX_RE = /^(?:(?:soru|s)\s*)?(\d{1,2})\s*[.):\-–]\s*(.+)$/i;
const LETTER_OPTION_RE = /^(?:\(?([A-Ha-h])\)|([A-Ha-h])[.):\-–])\s+(.+)$/;
const BULLET_OPTION_RE = /^(?:[-–—•·*▪▫○●☐☑✓]|\[[\sxX]?\]|\(\s*\))\s+(.+)$/;
const INLINE_OPTIONS_SPLIT_RE = /\s+(?=(?:\(?[A-Ha-h]\)|[A-Ha-h][.)])\s+)/g;

function cleanLine(raw) {
  return String(raw || "")
    .replace(/\u00a0/g, " ")
    .replace(/[|¦]/g, "I")
    .replace(/\s+/g, " ")
    .trim();
}

function splitInlineOptions(line) {
  // Örn: "A) Evet   B) Hayır   C) Kararsızım" -> ["A) Evet", "B) Hayır", "C) Kararsızım"]
  if (!LETTER_OPTION_RE.test(line)) return [line];
  const parts = line.split(INLINE_OPTIONS_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2 && parts.every((p) => LETTER_OPTION_RE.test(p))) {
    return parts;
  }
  return [line];
}

function extractOptionText(line) {
  const letterMatch = line.match(LETTER_OPTION_RE);
  if (letterMatch) {
    return letterMatch[3].trim();
  }
  const bulletMatch = line.match(BULLET_OPTION_RE);
  if (bulletMatch) {
    return bulletMatch[1].trim();
  }
  return null;
}

function inferQuestionType(questionText, options) {
  const lower = questionText.toLocaleLowerCase("tr-TR");
  if (options.length >= 2) {
    if (/(birden fazla|çoklu|hangileri|seçenekleri işaretle)/i.test(lower)) {
      return "multiple";
    }
    return "single";
  }
  if (/(puan|yıldız|1\s*[-–]\s*5|derecelendir|memnuniyet|kaç üzerinden)/i.test(lower)) {
    return "rating";
  }
  return "text";
}

/**
 * Ham OCR metninden yapılandırılmış anket taslağı çıkarır.
 * @param {string} rawText
 * @returns {{ suggestedTitle: string, questions: Array<{ question_text: string, question_type: string, options: string[], is_required: boolean }> }}
 */
export function parseOcrTextToSurvey(rawText) {
  const rawLines = String(rawText || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(cleanLine)
    .filter((l) => l.length >= 2);

  // Yan yana yazılmış şıkları ayrı satırlara aç
  const lines = [];
  for (const line of rawLines) {
    const expanded = splitInlineOptions(line);
    for (const part of expanded) lines.push(part);
  }

  let suggestedTitle = "";
  const questions = [];
  let current = null;

  const pushCurrent = () => {
    if (!current) return;
    const text = current.question_text.trim();
    const opts = current.options.map((o) => o.trim()).filter((o) => o.length > 0);
    if (text.length >= 2) {
      questions.push({
        question_text: text,
        question_type: inferQuestionType(text, opts),
        options: opts,
        is_required: true,
      });
    }
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const qMatch = line.match(QUESTION_PREFIX_RE);
    const optText = extractOptionText(line);

    // 1) Açıkça numaralanmış yeni soru ("1. ...", "Soru 2: ...")
    if (qMatch && !optText) {
      pushCurrent();
      current = {
        question_text: qMatch[2].trim(),
        options: [],
      };
      continue;
    }

    // 2) Şık satırı ("A) ...", "- ...", "☐ ...")
    if (optText !== null) {
      if (!current) {
        // Henüz soru açılmadıysa başlığı veya varsayılan soruyu başlat
        current = {
          question_text: suggestedTitle || "Soru 1",
          options: [],
        };
        if (suggestedTitle) suggestedTitle = "";
      }
      current.options.push(optText);
      continue;
    }

    // 3) Soru işareti ile biten satır -> yeni soru başlat
    if (line.endsWith("?")) {
      // Mevcut sorunun henüz şıkkı yoksa ve soru metni soru işaretiyle bitmiyorsa devam satırı olabilir
      if (current && current.options.length === 0 && !current.question_text.endsWith("?") && current.question_text.length < 90) {
        current.question_text = `${current.question_text} ${line}`.trim();
      } else {
        pushCurrent();
        current = {
          question_text: line,
          options: [],
        };
      }
      continue;
    }

    // 4) Henüz hiç soru başlamadıysa ve ilk satır kısa bir başlık gibiyse -> anket başlığı
    if (!current && !suggestedTitle && i === 0 && line.length <= 90) {
      suggestedTitle = line;
      continue;
    }

    // 5) Mevcut sorunun devamı mı yoksa şık mı?
    if (current) {
      if (current.options.length === 0 && !current.question_text.endsWith("?")) {
        // Uzun soru satırının devamı
        current.question_text = `${current.question_text} ${line}`.trim();
      } else if (current.options.length > 0 && line.length <= 65) {
        // Önceki şıklardan sonra gelen kısa satır: OCR harf/madde işaretini kaçırmış olabilir
        current.options.push(line);
      } else if (current.question_text.endsWith("?") && line.length <= 60) {
        // Soru işaretinin hemen altındaki kısa satır -> muhtemel şık
        current.options.push(line);
      } else {
        // Yeni soru olarak ele al
        pushCurrent();
        current = {
          question_text: line,
          options: [],
        };
      }
    } else {
      current = {
        question_text: line,
        options: [],
      };
    }
  }

  pushCurrent();

  // Eğer tek bir metin bloğu kaldıysa ve hiç soru çıkarılamadıysa fallback
  if (questions.length === 0 && suggestedTitle) {
    questions.push({
      question_text: suggestedTitle,
      question_type: "text",
      options: [],
      is_required: true,
    });
    suggestedTitle = "";
  }

  return {
    suggestedTitle: suggestedTitle || (questions.length > 0 ? "Fotoğraftan Taranan Anket" : ""),
    questions,
  };
}
