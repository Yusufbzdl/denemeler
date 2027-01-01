/**
 * FotoAnket — Google Forms Otomatik Aktarım Üreticisi (Apps Script + Temiz Metin)
 *
 * Sıfır kurulum ve sıfır API anahtarıyla kullanıcının kendi Google Drive'ında
 * saniyeler içinde gerçek Google Form oluşturmasını sağlar.
 */

export function generateGoogleFormsAppsScript({ title, description, questions }) {
  const payload = {
    title: String(title || "FotoAnket Formu").trim() || "FotoAnket Formu",
    description: String(description || "").trim(),
    questions: (questions || []).map((q) => ({
      question_text: String(q.question_text || "").trim(),
      question_type: q.question_type || "single",
      options:
        q.question_type === "single" || q.question_type === "multiple"
          ? (q.options || []).map((o) => String(o || "").trim()).filter(Boolean)
          : [],
      is_required: Boolean(q.is_required),
    })),
  };

  // JSON.stringify çıktısını güvenli gömme (</script> veya satır sonu kaçışları dahil)
  const serialized = JSON.stringify(payload, null, 2)
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

  return `function fotoAnketGoogleFormOlustur() {
  var data = ${serialized};

  var form = FormApp.create(data.title);
  if (data.description) {
    form.setDescription(data.description);
  }

  for (var i = 0; i < data.questions.length; i++) {
    var q = data.questions[i];
    if (!q.question_text) continue;

    if (q.question_type === "single" && q.options.length >= 2) {
      form.addMultipleChoiceItem()
        .setTitle(q.question_text)
        .setChoiceValues(q.options)
        .setRequired(q.is_required);
    } else if (q.question_type === "multiple" && q.options.length >= 2) {
      form.addCheckboxItem()
        .setTitle(q.question_text)
        .setChoiceValues(q.options)
        .setRequired(q.is_required);
    } else if (q.question_type === "rating") {
      form.addScaleItem()
        .setTitle(q.question_text)
        .setBounds(1, 5)
        .setLabels("En Düşük", "En Yüksek")
        .setRequired(q.is_required);
    } else {
      form.addParagraphTextItem()
        .setTitle(q.question_text)
        .setRequired(q.is_required);
    }
  }

  Logger.log("✅ Google Form oluşturuldu!");
  Logger.log("✏️ Düzenleme Linki: " + form.getEditUrl());
  Logger.log("🔗 Paylaşma Linki: " + form.getPublishedUrl());
}
`;
}

export function generatePlainSurveyText({ title, description, questions }) {
  const lines = [];
  if (title) lines.push(title.trim());
  if (description) lines.push(description.trim());
  if (lines.length > 0) lines.push("");

  (questions || []).forEach((q, idx) => {
    lines.push(`${idx + 1}. ${String(q.question_text || "").trim()}`);
    if ((q.question_type === "single" || q.question_type === "multiple") && Array.isArray(q.options)) {
      q.options.forEach((opt) => {
        const clean = String(opt || "").trim();
        if (clean) lines.push(clean);
      });
    } else if (q.question_type === "rating") {
      lines.push("(1–5 Yıldız Puanlama)");
    } else {
      lines.push("(Açık Uçlu Yanıt)");
    }
    lines.push("");
  });

  return lines.join("\n").trim();
}
