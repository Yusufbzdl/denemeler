import test from "node:test";
import assert from "node:assert/strict";

import { parseOcrTextToSurvey } from "../js/parser.js";
import { generateSurveyFromPdfText } from "../js/pdf-generator.js";
import { generateGoogleFormsAppsScript, generatePlainSurveyText } from "../js/google-forms.js";
import {
  validateSurveyDraft,
  computeSurveyStats,
  exportResponsesToCsv,
  normalizeShortCode,
  isSurveyExpired,
  formatRemainingTime,
} from "../js/state.js";
import { generateQrSvg } from "../js/qr.js";

test("parseOcrTextToSurvey: başlık, numaralı sorular, harfli/madde işaretli ve yan yana şıkları ayırır", () => {
  const sample = `Müşteri Memnuniyet Anketi

1. Hizmetimizden genel olarak memnun musunuz?
A) Çok memnunum   B) Memnunum   C) Kararsızım   D) Memnun değilim

2. Hangi özelliklerimizi beğeniyorsunuz? (Birden fazla seçebilirsiniz)
- Hızlı teslimat
- Uygun fiyat
- Müşteri desteği

3. Bizi 1-5 arası puanlar mısınız?

4. Eklemek istediğiniz bir öneri var mı?`;

  const res = parseOcrTextToSurvey(sample);
  assert.equal(res.suggestedTitle, "Müşteri Memnuniyet Anketi");
  assert.equal(res.questions.length, 4);

  assert.equal(res.questions[0].question_type, "single");
  assert.deepEqual(res.questions[0].options, ["Çok memnunum", "Memnunum", "Kararsızım", "Memnun değilim"]);

  assert.equal(res.questions[1].question_type, "multiple");
  assert.deepEqual(res.questions[1].options, ["Hızlı teslimat", "Uygun fiyat", "Müşteri desteği"]);

  assert.equal(res.questions[2].question_type, "rating");
  assert.equal(res.questions[3].question_type, "text");
});

test("parseOcrTextToSurvey: numarasız soru işareti ile biten soruları da algılar", () => {
  const sample = `En sevdiğiniz mevsim hangisi?
a) İlkbahar
b) Yaz
c) Sonbahar
d) Kış`;

  const res = parseOcrTextToSurvey(sample);
  assert.equal(res.questions.length, 1);
  assert.equal(res.questions[0].question_text, "En sevdiğiniz mevsim hangisi?");
  assert.equal(res.questions[0].options.length, 4);
});

test("validateSurveyDraft: geçerli ve hatalı anket taslaklarını doğrular", () => {
  assert.equal(
    validateSurveyDraft({
      title: "Test Anketi",
      description: "",
      questions: [{ question_text: "Soru 1?", question_type: "single", options: ["A", "B"] }],
    }),
    null
  );

  assert.match(
    validateSurveyDraft({
      title: "Test",
      description: "",
      questions: [{ question_text: "Soru 1?", question_type: "single", options: ["Sadece 1 şık"] }],
    }),
    /en az 2 seçenek/
  );

  assert.match(
    validateSurveyDraft({ title: "A", description: "", questions: [] }),
    /en az 2 karakter/
  );
});

test("computeSurveyStats ve exportResponsesToCsv doğru hesaplar", () => {
  const questions = [
    { id: "q1", question_text: "Renk?", question_type: "single", options: ["Kırmızı", "Mavi"] },
    { id: "q2", question_text: "Puan?", question_type: "rating", options: [] },
    { id: "q3", question_text: "Not?", question_type: "text", options: [] },
  ];
  const responses = [
    { created_at: "2027-01-01", answers: { q1: { selected: [0] }, q2: { rating: 5 }, q3: { text: "Harika" } } },
    { created_at: "2027-01-01", answers: { q1: { selected: [0] }, q2: { rating: 3 }, q3: { text: "İyi" } } },
  ];

  const stats = computeSurveyStats(questions, responses);
  assert.equal(stats.totalResponses, 2);
  assert.equal(stats.byQuestion.get("q1").options[0].percentage, 100);
  assert.equal(stats.byQuestion.get("q1").options[0].isLeader, true);
  assert.equal(stats.byQuestion.get("q2").avgRating, 4);
  assert.deepEqual(stats.byQuestion.get("q3").texts, ["Harika", "İyi"]);

  const csv = exportResponsesToCsv({ title: "T" }, questions, responses);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /Kırmızı/);
  assert.match(csv, /Harika/);
});

test("yardımcılar ve QR üretimi", () => {
  assert.equal(normalizeShortCode(" ab-12 cd "), "AB12CD");
  assert.equal(isSurveyExpired({ expires_at: null }), false);
  assert.equal(formatRemainingTime(null), "Süresiz");
  const svg = generateQrSvg("https://yusufbzdl.github.io/denemeler/foto-anket/?p=AB12CD");
  assert.match(svg, /^<svg /);
});

test("generateGoogleFormsAppsScript geçerli Apps Script kodu üretir", () => {
  const script = generateGoogleFormsAppsScript({
    title: 'Özel "Tırnaklı" Anket',
    description: "Test açıklaması",
    questions: [
      { question_text: "Renk?", question_type: "single", options: ["Kırmızı", "Mavi"], is_required: true },
      { question_text: "Günler?", question_type: "multiple", options: ["Pzt", "Sal"], is_required: false },
      { question_text: "Puan?", question_type: "rating", options: [], is_required: true },
      { question_text: "Yorum?", question_type: "text", options: [], is_required: false },
    ],
  });

  assert.match(script, /function fotoAnketGoogleFormOlustur\(\)/);
  assert.match(script, /FormApp\.create\(data\.title\)/);
  assert.match(script, /addMultipleChoiceItem/);
  assert.match(script, /addCheckboxItem/);
  assert.match(script, /addScaleItem/);
  assert.match(script, /addParagraphTextItem/);
  // Üretilen kod sözdizimi olarak geçerli JS olmalı
  assert.doesNotThrow(() => new Function(script));

  const plain = generatePlainSurveyText({
    title: "Başlık",
    description: "",
    questions: [{ question_text: "Soru 1?", question_type: "single", options: ["A", "B"] }],
  });
  assert.match(plain, /1\. Soru 1\?/);
  assert.match(plain, /\nA\nB/);
});

test("generateSurveyFromPdfText: taslak, 20 soru ve şık sayısına göre mantıklı anket üretir", () => {
  const samplePdfText = `Yapay Zeka ve Eğitim Raporu

Giriş ve Amaç
Yapay zeka teknolojileri eğitim süreçlerinde kişiselleştirilmiş öğrenme deneyimi sunmaktadır.

Kişiselleştirilmiş Öğrenme
Öğrencilerin hızına göre uyarlanan içerikler başarı oranını önemli ölçüde artırmaktadır.

Ölçme ve Değerlendirme
Otomatik değerlendirme sistemleri öğretmenlerin iş yükünü azaltarak geri bildirim hızını artırır.

Veri Gizliliği ve Etik
Eğitim verilerinin korunması ve algoritmik şeffaflık kurumsal güven açısından kritik öneme sahiptir.

Öğretmen Eğitimi
Dijital okuryazarlık programları öğretmenlerin teknolojiyi verimli kullanmasını destekler.

Altyapı ve Erişilebilirlik
İnternet erişimi ve donanım desteği fırsat eşitliğini sağlamak için temel gerekliliktir.`;

  // 1) Konu & Görüş Anketi — 20 soru, 4 şık
  const survey = generateSurveyFromPdfText(samplePdfText, {
    template: "survey",
    questionCount: 20,
    optionCount: 4,
    fileName: "egitim_raporu.pdf",
  });
  assert.equal(survey.questions.length, 20);
  for (const q of survey.questions) {
    assert.equal(q.options.length, 4);
  }

  // 2) Bilgi Testi (Quiz) — 10 soru, 5 şık
  const quiz = generateSurveyFromPdfText(samplePdfText, {
    template: "quiz",
    questionCount: 10,
    optionCount: 5,
    fileName: "egitim_raporu.pdf",
  });
  assert.equal(quiz.questions.length, 10);
  for (const q of quiz.questions) {
    assert.equal(q.options.length, 5);
  }

  // 3) Karma Anket — 10 soru, 3 şık (tekli, çoklu, rating, text içerir)
  const mixed = generateSurveyFromPdfText(samplePdfText, {
    template: "mixed",
    questionCount: 10,
    optionCount: 3,
  });
  assert.equal(mixed.questions.length, 10);
  const types = new Set(mixed.questions.map((q) => q.question_type));
  assert.ok(types.has("rating"));
  assert.ok(types.has("text"));
});
