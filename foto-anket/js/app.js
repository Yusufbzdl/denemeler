/**
 * FotoAnket (OCR) — Ana Uygulama Denetleyicisi
 * Kamera/fotoğraftan Türkçe OCR ile soru çıkarma, düzenleme, paylaşma ve canlı sonuçlar.
 */

import { LIMITS, QUESTION_TYPES } from "./config.js";
import { CameraController } from "./camera.js";
import { prepareImageForOcrFromFile, prepareImageForOcrFromVideo, recognizePagesText } from "./ocr.js";
import { parseOcrTextToSurvey } from "./parser.js";
import {
  extractTextFromPdfFile,
  generateSurveyFromPdfText,
  generateSurveyWithGemini,
} from "./pdf-generator.js";
import { generateGoogleFormsAppsScript, generatePlainSurveyText } from "./google-forms.js";
import { generateQrSvg } from "./qr.js";
import {
  generateSecureToken,
  getOrCreateRespondentToken,
  getMyCreatedSurveys,
  saveCreatedSurvey,
  removeCreatedSurvey,
  getCreatorTokenForSurvey,
  getMyAnsweredSurveys,
  saveAnsweredSurvey,
  getSavedTheme,
  saveTheme,
  normalizeShortCode,
  isSurveyExpired,
  formatRemainingTime,
  validateSurveyDraft,
  computeSurveyStats,
  exportResponsesToCsv,
} from "./state.js";
import {
  createOcrSurvey,
  fetchSurveyByCode,
  submitOcrResponse,
  manageOcrSurvey,
  fetchPublicSurveys,
  subscribeToSurvey,
  unsubscribeFromSurvey,
} from "./api.js";

const SAMPLE_OCR_TEXT = `Hafta Sonu Etkinlik Anketi

1. Hafta sonu hangi etkinliği yapalım?
A) Doğa yürüyüşü
B) Kahvaltı buluşması
C) Sinema ve kahve
D) Masa oyunları

2. Hangi günler sizin için uygun? (Birden fazla seçebilirsiniz)
- Cumartesi sabah
- Cumartesi akşam
- Pazar öğleden sonra

3. Geçen etkinlikten ne kadar memnun kaldınız? (1-5 puan)

4. Eklemek istediğiniz öneri veya mekan var mı?`;

const state = {
  activeView: "create",
  mineTab: "created",
  respondentToken: getOrCreateRespondentToken(),
  scanPages: [], // [{ id, previewUrl, ocrDataUrl }]
  draftQuestions: [], // [{ id, question_text, question_type, options: [], is_required }]
  isScanning: false,
  isPublishing: false,
  isMirrored: false,
  currentSurveyData: null, // { survey, questions, responses, myResponse }
  draftAnswers: {}, // { [questionId]: { selected?: number[], text?: string, rating?: number } }
  showingResultsMode: false,
  isSubmittingResponse: false,
  activeGformsExport: null, // { script, plain }
  activeSourceTab: "photo", // 'photo' | 'pdf'
  selectedPdfTemplate: "survey",
  selectedPdfFile: null,
  isGeneratingPdf: false,
};

const $ = (id) => document.getElementById(id);
const camera = new CameraController($("cameraVideo"));

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(msg) {
  const box = $("toastContainer");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function buildSurveyUrl(shortCode) {
  const url = new URL(window.location.href);
  url.search = `?p=${encodeURIComponent(shortCode)}`;
  url.hash = "";
  return url.toString();
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  $("themeIcon").textContent = theme === "dark" ? "☀️" : "🌙";
  saveTheme(theme);
}

// --- Görünüm Yönlendirme ---
function switchView(viewName, { pushUrl = true, shortCode = null } = {}) {
  state.activeView = viewName;

  if (viewName !== "create" && camera.isActive) stopCameraUi();
  if (viewName !== "survey") unsubscribeFromSurvey();

  $("viewCreate").classList.toggle("hidden", viewName !== "create");
  $("viewSurvey").classList.toggle("hidden", viewName !== "survey");
  $("viewDiscover").classList.toggle("hidden", viewName !== "discover");
  $("viewMine").classList.toggle("hidden", viewName !== "mine");

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === viewName);
  });

  if (pushUrl) {
    const url = new URL(window.location.href);
    if (viewName === "survey" && shortCode) {
      url.search = `?p=${encodeURIComponent(shortCode)}`;
      url.hash = "";
    } else {
      url.search = "";
      url.hash = viewName === "create" ? "" : `#${viewName}`;
    }
    window.history.pushState({}, "", url.toString());
  }

  if (viewName === "discover") loadDiscoverSurveys();
  else if (viewName === "mine") renderMineView();
}

// --- Kamera & Sayfa Toplama ---
async function startCameraUi() {
  try {
    $("cameraStatusMsg").textContent = "Kamera açılıyor...";
    const info = await camera.start();
    state.isMirrored = info.isMirrored;
    $("cameraVideo").classList.remove("hidden");
    $("cameraVideo").classList.toggle("is-mirrored", state.isMirrored);
    $("cameraPlaceholder").classList.add("hidden");
    $("cameraOverlayBar").classList.remove("hidden");
    $("flipCameraBtn").classList.remove("hidden");
    $("toggleCameraBtn").textContent = "Kamerayı Kapat";
  } catch (err) {
    $("cameraStatusMsg").textContent = err.message || "Kamera açılamadı.";
    showToast(err.message || "Kamera açılamadı.");
  }
}

function stopCameraUi() {
  camera.stop();
  $("cameraVideo").classList.add("hidden");
  $("cameraPlaceholder").classList.remove("hidden");
  $("cameraOverlayBar").classList.add("hidden");
  $("flipCameraBtn").classList.add("hidden");
  $("toggleCameraBtn").textContent = "Kamerayı Aç";
}

function handleShutterCapture() {
  if (!camera.isActive) return;
  if (state.scanPages.length >= LIMITS.MAX_SCAN_PAGES) {
    showToast(`En fazla ${LIMITS.MAX_SCAN_PAGES} sayfa ekleyebilirsin.`);
    return;
  }

  const flash = $("shutterFlash");
  flash.classList.add("is-flashing");
  setTimeout(() => flash.classList.remove("is-flashing"), 140);

  try {
    const prepared = prepareImageForOcrFromVideo($("cameraVideo"), state.isMirrored);
    state.scanPages.push({ id: generateSecureToken(6), ...prepared });
    renderScanPages();
    showToast(`Sayfa ${state.scanPages.length} çekildi. "Soruları Oku" butonuna basabilirsin.`);
  } catch (err) {
    showToast(err.message || "Fotoğraf yakalanamadı.");
  }
}

async function handleFilesSelected(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;

  const remaining = LIMITS.MAX_SCAN_PAGES - state.scanPages.length;
  if (remaining <= 0) {
    showToast(`En fazla ${LIMITS.MAX_SCAN_PAGES} sayfa ekleyebilirsin.`);
    return;
  }

  let added = 0;
  for (const file of files.slice(0, remaining)) {
    try {
      const prepared = await prepareImageForOcrFromFile(file);
      state.scanPages.push({ id: generateSecureToken(6), ...prepared });
      added++;
    } catch (err) {
      showToast(err.message || `${file.name} okunamadı.`);
    }
  }
  if (added > 0) {
    renderScanPages();
    showToast(`${added} sayfa eklendi.`);
  }
}

function renderScanPages() {
  const count = state.scanPages.length;
  $("pageCountHint").textContent = `En fazla ${LIMITS.MAX_SCAN_PAGES} sayfa taranabilir (${count}/${LIMITS.MAX_SCAN_PAGES})`;

  const wrap = $("scanPagesWrap");
  const grid = $("scanPagesGrid");
  if (count === 0) {
    wrap.classList.add("hidden");
    grid.innerHTML = "";
    return;
  }

  wrap.classList.remove("hidden");
  grid.innerHTML = "";
  state.scanPages.forEach((p, idx) => {
    const card = document.createElement("div");
    card.className = "scan-page-card";
    card.innerHTML = `
      <img src="${p.previewUrl}" alt="Sayfa ${idx + 1}" data-zoom-page="${idx}" />
      <span class="scan-page-num">S.${idx + 1}</span>
      <button type="button" class="scan-page-del" data-del-page="${idx}" title="Sayfayı kaldır">✕</button>
    `;
    grid.appendChild(card);
  });
}

// --- OCR Tarama & Otomatik Ayrıştırma ---
async function handleRunOcr() {
  if (state.isScanning || state.scanPages.length === 0) return;

  state.isScanning = true;
  const btn = $("runOcrBtn");
  btn.disabled = true;
  $("ocrProgressBox").classList.remove("hidden");
  $("ocrProgressBar").style.width = "8%";
  $("ocrProgressText").textContent = "Türkçe OCR motoru başlatılıyor...";

  try {
    const rawText = await recognizePagesText(state.scanPages, ({ label, percent }) => {
      $("ocrProgressText").textContent = label;
      $("ocrProgressBar").style.width = `${percent}%`;
    });

    if (!rawText || rawText.trim().length < 2) {
      showToast("Fotoğrafta okunabilir metin bulunamadı. Daha net ve aydınlık bir fotoğraf deneyin.");
      return;
    }

    $("rawOcrTextarea").value = rawText;
    $("rawOcrDetails").classList.remove("hidden");
    applyParsedText(rawText, { replaceExisting: state.draftQuestions.length === 0 });
  } catch (err) {
    showToast(err.message || "OCR taraması sırasında hata oluştu.");
  } finally {
    state.isScanning = false;
    btn.disabled = false;
    setTimeout(() => $("ocrProgressBox").classList.add("hidden"), 700);
  }
}

function applyParsedText(rawText, { replaceExisting = true } = {}) {
  const parsed = parseOcrTextToSurvey(rawText);
  if (parsed.questions.length === 0) {
    showToast("Metinden soru çıkarılamadı. Ham metni düzenleyip tekrar deneyebilirsin.");
    return;
  }

  applyGeneratedSurvey(parsed, { replaceExisting });
}

function applyGeneratedSurvey(parsed, { replaceExisting = true } = {}) {
  if (!$("surveyTitleInput").value.trim() && parsed.suggestedTitle) {
    $("surveyTitleInput").value = parsed.suggestedTitle;
  }

  const mapped = parsed.questions.map((q) => ({
    id: generateSecureToken(6),
    question_text: q.question_text,
    question_type: q.question_type,
    options: q.question_type === "single" || q.question_type === "multiple" ? q.options : [],
    is_required: q.is_required !== false,
  }));

  state.draftQuestions = replaceExisting ? mapped : [...state.draftQuestions, ...mapped];
  renderQuestionsEditor();
  showToast(`${mapped.length} soru otomatik olarak ankete aktarıldı!`);
}

// --- PDF Kaynak Sekmesi & Taslaklı Üretim ---
function switchSourceTab(tab) {
  state.activeSourceTab = tab;
  if (tab !== "photo" && camera.isActive) stopCameraUi();
  $("sourcePanelPhoto").classList.toggle("hidden", tab !== "photo");
  $("sourcePanelPdf").classList.toggle("hidden", tab !== "pdf");
  document.querySelectorAll("[data-source-tab]").forEach((btn) => {
    const active = btn.dataset.sourceTab === tab;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", active ? "true" : "false");
  });
}

function handlePdfFilePicked(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    showToast("Lütfen geçerli bir PDF dosyası seçin.");
    return;
  }
  state.selectedPdfFile = file;
  const sizeKb = Math.max(1, Math.round(file.size / 1024));
  $("pdfFileStatusTitle").textContent = `✅ ${file.name}`;
  $("pdfFileStatusSub").textContent = `${sizeKb} KB — Taslak ve sayıları seçip alttaki butona bas`;
  $("pdfDropzone").classList.add("has-file");
  $("generateFromPdfBtn").disabled = false;
}

async function handleGenerateFromPdf() {
  if (state.isGeneratingPdf || !state.selectedPdfFile) return;

  state.isGeneratingPdf = true;
  const btn = $("generateFromPdfBtn");
  btn.disabled = true;
  $("pdfProgressBox").classList.remove("hidden");
  $("pdfProgressBar").style.width = "10%";
  $("pdfProgressText").textContent = "PDF açılıyor...";

  const template = state.selectedPdfTemplate;
  const questionCount = Number($("pdfQuestionCountSelect").value) || 20;
  const optionCount = Number($("pdfOptionCountSelect").value) || 4;
  const geminiKey = ($("geminiApiKeyInput").value || "").trim();

  try {
    const extracted = await extractTextFromPdfFile(state.selectedPdfFile, ({ label, percent }) => {
      $("pdfProgressText").textContent = label;
      $("pdfProgressBar").style.width = `${percent}%`;
    });

    let fullText = extracted.text;
    if (extracted.isScanned && extracted.ocrPages.length > 0) {
      $("pdfProgressText").textContent = "Taranmış PDF için Türkçe OCR çalıştırılıyor...";
      fullText = await recognizePagesText(extracted.ocrPages, ({ label, percent }) => {
        $("pdfProgressText").textContent = label;
        $("pdfProgressBar").style.width = `${Math.min(92, Math.max(40, percent))}%`;
      });
    }

    if (!fullText || fullText.trim().length < 20) {
      showToast("PDF'ten yeterli metin çıkarılamadı.");
      return;
    }

    $("pdfProgressBar").style.width = "94%";
    let generated;
    if (geminiKey) {
      $("pdfProgressText").textContent = `Yapay zekâ ${questionCount} soruluk anket üretiyor...`;
      generated = await generateSurveyWithGemini(fullText, {
        template,
        questionCount,
        optionCount,
        apiKey: geminiKey,
      });
    } else {
      $("pdfProgressText").textContent = `${questionCount} soruluk anket oluşturuluyor...`;
      generated = generateSurveyFromPdfText(fullText, {
        template,
        questionCount,
        optionCount,
        fileName: state.selectedPdfFile.name,
      });
    }

    $("pdfProgressBar").style.width = "100%";
    if (!generated.questions || generated.questions.length === 0) {
      showToast("Seçilen taslakla soru üretilemedi. Farklı bir taslak deneyebilirsin.");
      return;
    }

    $("surveyTitleInput").value = "";
    applyGeneratedSurvey(generated, { replaceExisting: true });
  } catch (err) {
    showToast(err.message || "PDF işlenirken bir hata oluştu.");
  } finally {
    state.isGeneratingPdf = false;
    btn.disabled = !state.selectedPdfFile;
    setTimeout(() => $("pdfProgressBox").classList.add("hidden"), 700);
  }
}

// --- Soru Düzenleyici ---
function addBlankQuestion() {
  if (state.draftQuestions.length >= LIMITS.MAX_QUESTIONS) {
    showToast(`En fazla ${LIMITS.MAX_QUESTIONS} soru ekleyebilirsin.`);
    return;
  }
  state.draftQuestions.push({
    id: generateSecureToken(6),
    question_text: "",
    question_type: "single",
    options: ["Seçenek 1", "Seçenek 2"],
    is_required: true,
  });
  renderQuestionsEditor();
}

function renderQuestionsEditor() {
  const list = $("questionsEditorList");
  const count = state.draftQuestions.length;
  $("editorQuestionCount").textContent = String(count);
  $("questionsEmptyHint").classList.toggle("hidden", count > 0);
  list.innerHTML = "";

  const letters = "ABCDEFGHIJKL";

  state.draftQuestions.forEach((q, qIdx) => {
    const card = document.createElement("div");
    card.className = "q-editor-card";
    card.dataset.qIdx = String(qIdx);

    const isChoice = q.question_type === "single" || q.question_type === "multiple";
    const typeOptionsHtml = Object.values(QUESTION_TYPES)
      .map(
        (t) =>
          `<option value="${t.id}" ${q.question_type === t.id ? "selected" : ""}>${t.icon} ${t.label}</option>`
      )
      .join("");

    let optionsBlock = "";
    if (isChoice) {
      const rows = (q.options || [])
        .map(
          (opt, oIdx) => `
            <div class="q-option-row">
              <span class="q-option-letter">${letters[oIdx] || oIdx + 1}</span>
              <input type="text" class="q-option-input" value="${escapeHtml(opt)}" placeholder="Seçenek ${oIdx + 1}" data-opt-q="${qIdx}" data-opt-i="${oIdx}" />
              <button type="button" class="q-mini-btn danger" data-del-opt-q="${qIdx}" data-del-opt-i="${oIdx}" title="Şıkkı sil">✕</button>
            </div>
          `
        )
        .join("");

      optionsBlock = `
        <div class="q-options-list">${rows}</div>
        <div>
          <button type="button" class="btn btn-sm btn-ghost" data-add-opt-q="${qIdx}">➕ Şık Ekle</button>
        </div>
      `;
    } else if (q.question_type === "rating") {
      optionsBlock = `<div class="muted" style="font-size:0.8rem;">Katılımcılar bu soruya 1 ile 5 arası yıldız verecek.</div>`;
    } else {
      optionsBlock = `<div class="muted" style="font-size:0.8rem;">Katılımcılar bu soruya kendi cümleleriyle metin yanıtı yazacak.</div>`;
    }

    card.innerHTML = `
      <div class="q-editor-top">
        <span class="q-editor-num">Soru ${qIdx + 1}</span>
        <div class="q-editor-tools">
          <select class="q-type-select" data-type-q="${qIdx}" aria-label="Soru tipi">${typeOptionsHtml}</select>
          <button type="button" class="q-mini-btn" data-move-q="${qIdx}" data-dir="-1" ${qIdx === 0 ? "disabled" : ""} title="Yukarı">▲</button>
          <button type="button" class="q-mini-btn" data-move-q="${qIdx}" data-dir="1" ${qIdx === count - 1 ? "disabled" : ""} title="Aşağı">▼</button>
          <button type="button" class="q-mini-btn danger" data-del-q="${qIdx}" title="Soruyu sil">🗑️</button>
        </div>
      </div>
      <input type="text" class="q-text-input" value="${escapeHtml(q.question_text)}" placeholder="Soru metnini yaz..." data-text-q="${qIdx}" />
      ${optionsBlock}
      <div class="q-footer-row">
        <label class="q-req-label">
          <input type="checkbox" data-req-q="${qIdx}" ${q.is_required ? "checked" : ""} />
          Zorunlu soru
        </label>
      </div>
    `;

    list.appendChild(card);
  });
}

// --- Anket Yayınlama ---
async function handlePublishSurvey(e) {
  e.preventDefault();
  if (state.isPublishing) return;

  const errBox = $("createErrorBox");
  errBox.classList.add("hidden");

  const title = $("surveyTitleInput").value.trim();
  const description = $("surveyDescInput").value.trim();
  const expiresInHours = Number($("surveyDurationSelect").value) || 0;
  const showResultsAfterSubmit = $("showResultsAfterToggle").checked;
  const allowResponseEdit = $("allowEditToggle").checked;
  const isPublic = $("isPublicToggle").checked;

  const validationError = validateSurveyDraft({
    title,
    description,
    questions: state.draftQuestions,
  });

  if (validationError) {
    errBox.textContent = validationError;
    errBox.classList.remove("hidden");
    return;
  }

  state.isPublishing = true;
  const btn = $("publishSurveyBtn");
  btn.disabled = true;
  btn.textContent = "Yayınlanıyor...";

  try {
    const creatorToken = generateSecureToken(24);
    const result = await createOcrSurvey({
      title,
      description,
      showResultsAfterSubmit,
      allowResponseEdit,
      isPublic,
      expiresInHours,
      creatorToken,
      questions: state.draftQuestions,
    });

    saveCreatedSurvey({
      id: result.id,
      short_code: result.short_code,
      title,
      questionCount: state.draftQuestions.length,
      creator_token: creatorToken,
    });

    // Temizle
    state.scanPages = [];
    state.draftQuestions = [];
    renderScanPages();
    renderQuestionsEditor();
    $("surveyTitleInput").value = "";
    $("surveyDescInput").value = "";
    $("rawOcrTextarea").value = "";
    $("rawOcrDetails").classList.add("hidden");
    if (camera.isActive) stopCameraUi();

    showToast("Anketin yayında! Linki veya QR kodu paylaşabilirsin.");
    await openSurveyByCode(result.short_code, { pushUrl: true });
  } catch (err) {
    errBox.textContent = err.message || "Anket yayınlanamadı.";
    errBox.classList.remove("hidden");
  } finally {
    state.isPublishing = false;
    btn.disabled = false;
    btn.textContent = "🚀 Anketi Yayınla ve Link Al";
  }
}

// --- Anket Görüntüleme, Yanıtlama & Canlı Sonuçlar ---
async function openSurveyByCode(rawCode, { pushUrl = true } = {}) {
  const code = normalizeShortCode(rawCode);
  if (!code) {
    showToast("Geçerli bir anket kodu girin.");
    return;
  }

  switchView("survey", { pushUrl, shortCode: code });
  $("surveyShortCodeLabel").textContent = code;
  $("surveyLoadingState").classList.remove("hidden");
  $("surveyErrorState").classList.add("hidden");
  $("surveyContent").classList.add("hidden");

  try {
    const data = await fetchSurveyByCode(code, state.respondentToken);
    if (!data) {
      $("surveyLoadingState").classList.add("hidden");
      $("surveyErrorTitle").textContent = "Anket bulunamadı";
      $("surveyErrorDesc").textContent = `"${code}" kodlu anket mevcut değil veya silinmiş.`;
      $("surveyErrorState").classList.remove("hidden");
      return;
    }

    state.currentSurveyData = data;
    state.draftAnswers = data.myResponse ? JSON.parse(JSON.stringify(data.myResponse)) : {};
    const closed = Boolean(data.survey.is_closed) || isSurveyExpired(data.survey);
    const hasAnswered = Boolean(data.myResponse);
    state.showingResultsMode = closed || (hasAnswered && !data.survey.allow_response_edit);

    renderActiveSurvey();
    $("surveyLoadingState").classList.add("hidden");
    $("surveyContent").classList.remove("hidden");

    subscribeToSurvey(data.survey.id, () => refreshActiveSurveyQuietly(code));
  } catch (err) {
    $("surveyLoadingState").classList.add("hidden");
    $("surveyErrorTitle").textContent = "Bağlantı hatası";
    $("surveyErrorDesc").textContent = err.message || "Anket yüklenemedi.";
    $("surveyErrorState").classList.remove("hidden");
  }
}

async function refreshActiveSurveyQuietly(code) {
  if (state.activeView !== "survey" || !state.currentSurveyData) return;
  try {
    const fresh = await fetchSurveyByCode(code, state.respondentToken);
    if (!fresh) return;
    state.currentSurveyData = fresh;
    renderActiveSurvey();
  } catch {
    // ignore
  }
}

function renderActiveSurvey() {
  const data = state.currentSurveyData;
  if (!data) return;

  const { survey, questions, responses, myResponse } = data;
  const expired = isSurveyExpired(survey);
  const closed = Boolean(survey.is_closed) || expired;
  const hasAnswered = Boolean(myResponse);
  const ownerToken = getCreatorTokenForSurvey(survey.id);
  const canViewResults = Boolean(ownerToken) || closed || (hasAnswered && survey.show_results_after_submit);

  // Rozetler
  const badges = [];
  if (survey.is_closed) badges.push(`<span class="badge danger">🔒 Kapatıldı</span>`);
  else if (expired) badges.push(`<span class="badge danger">⏱️ Süresi Doldu</span>`);
  else badges.push(`<span class="badge success">● Yanıtlara Açık</span>`);
  if (hasAnswered) badges.push(`<span class="badge accent">✅ Yanıtladın</span>`);
  $("surveyBadges").innerHTML = badges.join("");

  $("surveyTitleHeading").textContent = survey.title;
  if (survey.description) {
    $("surveyDescText").textContent = survey.description;
    $("surveyDescText").classList.remove("hidden");
  } else {
    $("surveyDescText").classList.add("hidden");
  }

  $("surveyResponseCount").textContent = `${responses.length} yanıt`;
  $("surveyQuestionCountMeta").textContent = `${questions.length} soru`;
  $("surveyTimeStatus").textContent = survey.is_closed ? "Kapalı" : formatRemainingTime(survey.expires_at);
  $("surveyLiveIndicator").classList.toggle("hidden", closed);

  // Sonuçlar geçiş butonu
  const toggleResBtn = $("toggleResultsTabBtn");
  if (canViewResults && !closed) {
    toggleResBtn.classList.remove("hidden");
    toggleResBtn.textContent = state.showingResultsMode ? "📝 Sorulara Dön" : "📊 Sonuçları Gör";
  } else {
    toggleResBtn.classList.add("hidden");
  }

  // Sahip yönetim çubuğu
  if (ownerToken) {
    $("ownerControlsBar").classList.remove("hidden");
    $("toggleCloseSurveyBtn").textContent = survey.is_closed ? "🔓 Yeniden Aç" : "🔒 Kapat";
  } else {
    $("ownerControlsBar").classList.add("hidden");
  }

  const formEl = $("surveyAnswerForm");
  const resultsEl = $("surveyResultsView");

  if (state.showingResultsMode && canViewResults) {
    formEl.classList.add("hidden");
    resultsEl.classList.remove("hidden");
    renderSurveyResults(questions, responses);
  } else if (closed) {
    formEl.classList.add("hidden");
    resultsEl.classList.remove("hidden");
    renderSurveyResults(questions, responses);
  } else {
    resultsEl.classList.add("hidden");
    formEl.classList.remove("hidden");
    renderSurveyAnswerForm(questions, hasAnswered, survey.allow_response_edit);
  }
}

function renderSurveyAnswerForm(questions, hasAnswered, allowEdit) {
  const form = $("surveyAnswerForm");
  const locked = hasAnswered && !allowEdit;
  form.innerHTML = "";

  questions.forEach((q, idx) => {
    const ans = state.draftAnswers[q.id] || {};
    const card = document.createElement("div");
    card.className = "answer-card";

    let bodyHtml = "";
    if (q.question_type === "single" || q.question_type === "multiple") {
      const inputType = q.question_type === "single" ? "radio" : "checkbox";
      const selected = Array.isArray(ans.selected) ? ans.selected : [];
      const opts = Array.isArray(q.options) ? q.options : [];

      bodyHtml = `<div class="choice-list">${opts
        .map((opt, oIdx) => {
          const isSel = selected.includes(oIdx);
          return `
            <label class="choice-item ${isSel ? "is-selected" : ""}">
              <input type="${inputType}" name="q_${q.id}" value="${oIdx}" data-ans-q="${q.id}" data-ans-type="${q.question_type}" ${isSel ? "checked" : ""} ${locked ? "disabled" : ""} />
              <span>${escapeHtml(opt)}</span>
            </label>
          `;
        })
        .join("")}</div>`;
    } else if (q.question_type === "rating") {
      const cur = Number(ans.rating) || 0;
      bodyHtml = `<div class="star-row">${[1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="star-btn ${cur >= n ? "is-filled" : ""}" data-rate-q="${q.id}" data-rate-val="${n}" ${locked ? "disabled" : ""}>⭐</button>`
        )
        .join("")}</div>`;
    } else {
      bodyHtml = `<textarea class="answer-textarea" data-text-ans-q="${q.id}" placeholder="Yanıtınızı buraya yazın..." ${locked ? "disabled" : ""}>${escapeHtml(ans.text || "")}</textarea>`;
    }

    card.innerHTML = `
      <div class="answer-card-head">
        <span class="answer-card-num">${idx + 1}.</span>
        <h3 class="answer-card-title">${escapeHtml(q.question_text)}${q.is_required ? `<span class="req-star">*</span>` : ""}</h3>
      </div>
      ${bodyHtml}
    `;
    form.appendChild(card);
  });

  if (!locked) {
    const submitWrap = document.createElement("div");
    submitWrap.innerHTML = `
      <button type="submit" class="btn btn-primary btn-lg btn-block" id="submitSurveyBtn" ${state.isSubmittingResponse ? "disabled" : ""}>
        ${hasAnswered ? "🔄 Yanıtımı Güncelle" : "✅ Yanıtımı Gönder"}
      </button>
    `;
    form.appendChild(submitWrap);
  }
}

function renderSurveyResults(questions, responses) {
  const wrap = $("surveyResultsView");
  wrap.innerHTML = "";
  const stats = computeSurveyStats(questions, responses);

  if (responses.length === 0) {
    wrap.innerHTML = `
      <div class="card state-card">
        <div class="state-emoji">📊</div>
        <h3>Henüz yanıt gelmedi</h3>
        <p class="muted">Anket linkini veya QR kodunu paylaştığında yanıtlar burada canlı olarak akacak.</p>
      </div>
    `;
    return;
  }

  questions.forEach((q, idx) => {
    const st = stats.byQuestion.get(q.id);
    const card = document.createElement("div");
    card.className = "answer-card";

    let contentHtml = "";
    if (st.type === "single" || st.type === "multiple") {
      contentHtml = st.options
        .map(
          (o) => `
            <div class="result-option-row ${o.isLeader ? "is-leader" : ""}">
              <div class="result-bar-labels">
                <span>${o.isLeader ? "🏆 " : ""}${escapeHtml(o.label)}</span>
                <span>%${o.percentage} (${o.count})</span>
              </div>
              <div class="result-bar-track">
                <div class="result-bar-fill" style="width: ${o.percentage}%"></div>
              </div>
            </div>
          `
        )
        .join("");
    } else if (st.type === "rating") {
      const pct = Math.round((st.avgRating / 5) * 100);
      contentHtml = `
        <div class="result-option-row is-leader">
          <div class="result-bar-labels">
            <span>⭐ Ortalama Puan (${st.answeredCount} kişi)</span>
            <span><strong>${st.avgRating.toFixed(2)} / 5</strong></span>
          </div>
          <div class="result-bar-track">
            <div class="result-bar-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    } else {
      if (st.texts.length === 0) {
        contentHtml = `<p class="muted" style="margin:0;font-size:0.85rem;">Henüz yazılı yanıt yok.</p>`;
      } else {
        contentHtml = `<div class="text-answers-list">${st.texts
          .map((t) => `<div class="text-answer-bubble">${escapeHtml(t)}</div>`)
          .join("")}</div>`;
      }
    }

    card.innerHTML = `
      <div class="answer-card-head">
        <span class="answer-card-num">${idx + 1}.</span>
        <h3 class="answer-card-title">${escapeHtml(q.question_text)}</h3>
      </div>
      ${contentHtml}
    `;
    wrap.appendChild(card);
  });
}

async function handleSubmitSurveyResponse(e) {
  e.preventDefault();
  const data = state.currentSurveyData;
  if (!data || state.isSubmittingResponse) return;

  state.isSubmittingResponse = true;
  const btn = $("submitSurveyBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Gönderiliyor...";
  }

  try {
    await submitOcrResponse(data.survey.id, state.respondentToken, state.draftAnswers);
    saveAnsweredSurvey({
      id: data.survey.id,
      short_code: data.survey.short_code,
      title: data.survey.title,
      questionCount: data.questions.length,
    });

    showToast("Yanıtınız kaydedildi!");
    if (data.survey.show_results_after_submit) {
      state.showingResultsMode = true;
    }
    await refreshActiveSurveyQuietly(data.survey.short_code);
  } catch (err) {
    showToast(err.message || "Yanıt gönderilemedi.");
  } finally {
    state.isSubmittingResponse = false;
    renderActiveSurvey();
  }
}

async function handleOwnerManage(action) {
  const data = state.currentSurveyData;
  if (!data) return;
  const token = getCreatorTokenForSurvey(data.survey.id);
  if (!token) return;

  if (action === "delete" && !window.confirm("Bu anketi ve tüm yanıtları kalıcı olarak silmek istediğine emin misin?")) {
    return;
  }

  try {
    await manageOcrSurvey(data.survey.id, token, action);
    if (action === "delete") {
      removeCreatedSurvey(data.survey.id);
      showToast("Anket silindi.");
      switchView("mine");
    } else {
      showToast(action === "close" ? "Anket kapatıldı." : "Anket yeniden açıldı.");
      await refreshActiveSurveyQuietly(data.survey.short_code);
    }
  } catch (err) {
    showToast(err.message || "İşlem başarısız.");
  }
}

function handleExportCsv() {
  const data = state.currentSurveyData;
  if (!data) return;
  const csv = exportResponsesToCsv(data.survey, data.questions, data.responses);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `fotoanket-${data.survey.short_code}-sonuclar.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// --- Keşfet & Anketlerim ---
async function loadDiscoverSurveys() {
  $("discoverLoading").classList.remove("hidden");
  $("discoverEmpty").classList.add("hidden");
  $("discoverGrid").innerHTML = "";

  try {
    const list = await fetchPublicSurveys(24);
    $("discoverLoading").classList.add("hidden");
    if (list.length === 0) {
      $("discoverEmpty").classList.remove("hidden");
      return;
    }

    const grid = $("discoverGrid");
    list.forEach((s) => {
      const closed = Boolean(s.is_closed) || isSurveyExpired(s);
      const card = document.createElement("button");
      card.type = "button";
      card.className = "discover-card";
      card.dataset.openCode = s.short_code;
      card.innerHTML = `
        <div class="poll-badges">
          <span class="badge accent">${s.questionCount} soru</span>
          <span class="badge ${closed ? "danger" : "success"}">${closed ? "Kapalı" : "Açık"}</span>
        </div>
        <h3>${escapeHtml(s.title)}</h3>
        ${s.description ? `<p class="muted" style="margin:0;font-size:0.84rem;">${escapeHtml(s.description)}</p>` : ""}
        <div class="discover-meta">
          <span>👥 ${s.responseCount} yanıt</span>
          <span>#${escapeHtml(s.short_code)}</span>
        </div>
      `;
      grid.appendChild(card);
    });
  } catch (err) {
    $("discoverLoading").classList.add("hidden");
    showToast(err.message || "Keşfet akışı yüklenemedi.");
  }
}

function renderMineView() {
  const listEl = $("mineList");
  const emptyEl = $("mineEmpty");
  const isCreated = state.mineTab === "created";
  const items = isCreated ? getMyCreatedSurveys() : getMyAnsweredSurveys();

  document.querySelectorAll("[data-mine-tab]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mineTab === state.mineTab);
  });

  if (items.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    $("mineEmptyTitle").textContent = isCreated ? "Henüz anket oluşturmadın" : "Henüz bir anketi yanıtlamadın";
    return;
  }

  emptyEl.classList.add("hidden");
  listEl.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "mine-card";
    card.dataset.openCode = item.short_code;
    card.innerHTML = `
      <h3>${escapeHtml(item.title)}</h3>
      <div class="discover-meta">
        <span>${item.questionCount || 0} soru</span>
        <span>Kod: <strong>${escapeHtml(item.short_code)}</strong></span>
      </div>
    `;
    listEl.appendChild(card);
  });
}

// --- Paylaşım / QR / Lightbox ---
async function copyActiveLink() {
  if (!state.currentSurveyData) return;
  const url = buildSurveyUrl(state.currentSurveyData.survey.short_code);
  try {
    await navigator.clipboard.writeText(url);
    showToast("Anket linki kopyalandı!");
  } catch {
    window.prompt("Linki kopyalamak için Ctrl+C yap:", url);
  }
}

function openQrModal() {
  if (!state.currentSurveyData) return;
  const url = buildSurveyUrl(state.currentSurveyData.survey.short_code);
  try {
    $("qrSvgContainer").innerHTML = generateQrSvg(url);
    $("qrUrlText").textContent = url;
    $("qrModal").classList.remove("hidden");
  } catch (err) {
    showToast(err.message || "QR kod üretilemedi.");
  }
}

function openGoogleFormsModal({ title, description, questions }) {
  const validationError = validateSurveyDraft({ title, description, questions });
  if (validationError) {
    showToast(validationError);
    return;
  }

  const script = generateGoogleFormsAppsScript({ title, description, questions });
  const plain = generatePlainSurveyText({ title, description, questions });
  state.activeGformsExport = { script, plain };

  $("gformsCodePreview").value = script;
  $("gformsStep1").classList.remove("is-done");
  $("gformsStep2").classList.remove("is-done");
  $("gformsCopyCodeBtn").textContent = "📋 1. Kodu Kopyala";
  $("gformsModal").classList.remove("hidden");
}

function openLightbox(url, caption = "") {
  $("lightboxImg").src = url;
  $("lightboxCaption").textContent = caption;
  $("lightboxModal").classList.remove("hidden");
}

// --- Olay Bağlantıları ---
function bindEvents() {
  $("themeToggleBtn").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  $("brandHomeBtn").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("create");
  });
  document.querySelectorAll(".nav-tab").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.nav)));
  document.querySelectorAll("[data-go-create]").forEach((b) => b.addEventListener("click", () => switchView("create")));

  // Kamera
  $("startCameraHeroBtn").addEventListener("click", startCameraUi);
  $("toggleCameraBtn").addEventListener("click", () => (camera.isActive ? stopCameraUi() : startCameraUi()));
  $("closeCameraBtn").addEventListener("click", stopCameraUi);
  $("flipCameraBtn").addEventListener("click", async () => {
    try {
      const info = await camera.flip();
      state.isMirrored = info.isMirrored;
      $("cameraVideo").classList.toggle("is-mirrored", state.isMirrored);
    } catch (err) {
      showToast(err.message || "Kamera değiştirilemedi.");
    }
  });
  $("shutterBtn").addEventListener("click", handleShutterCapture);

  $("nativeCameraInput").addEventListener("change", (e) => {
    handleFilesSelected(e.target.files);
    e.target.value = "";
  });
  $("galleryFileInput").addEventListener("change", (e) => {
    handleFilesSelected(e.target.files);
    e.target.value = "";
  });

  const dz = $("dropzoneBar");
  ["dragenter", "dragover"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault();
      dz.classList.add("is-dragover");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault();
      dz.classList.remove("is-dragover");
    })
  );
  dz.addEventListener("drop", (e) => handleFilesSelected(e.dataTransfer?.files));

  $("clearPagesBtn").addEventListener("click", () => {
    state.scanPages = [];
    renderScanPages();
  });

  $("scanPagesGrid").addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-page]");
    if (del) {
      state.scanPages.splice(Number(del.dataset.delPage), 1);
      renderScanPages();
      return;
    }
    const zoom = e.target.closest("[data-zoom-page]");
    if (zoom) {
      const p = state.scanPages[Number(zoom.dataset.zoomPage)];
      if (p) openLightbox(p.previewUrl, `Sayfa ${Number(zoom.dataset.zoomPage) + 1}`);
    }
  });

  $("runOcrBtn").addEventListener("click", handleRunOcr);
  $("loadSampleBtn").addEventListener("click", () => {
    $("rawOcrTextarea").value = SAMPLE_OCR_TEXT;
    $("rawOcrDetails").classList.remove("hidden");
    $("surveyTitleInput").value = "";
    applyParsedText(SAMPLE_OCR_TEXT, { replaceExisting: true });
  });
  $("reparseRawBtn").addEventListener("click", () => {
    applyParsedText($("rawOcrTextarea").value, { replaceExisting: true });
  });

  // Kaynak sekmeleri (Fotoğraf / PDF)
  document.querySelectorAll("[data-source-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchSourceTab(btn.dataset.sourceTab));
  });

  // PDF taslak & dosya
  $("pdfTemplateSelector").addEventListener("click", (e) => {
    const card = e.target.closest("[data-pdf-tpl]");
    if (!card) return;
    state.selectedPdfTemplate = card.dataset.pdfTpl;
    document.querySelectorAll("[data-pdf-tpl]").forEach((c) => {
      c.classList.toggle("is-selected", c.dataset.pdfTpl === state.selectedPdfTemplate);
    });
  });

  $("pdfFileInput").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePdfFilePicked(file);
    e.target.value = "";
  });

  const pdfDz = $("pdfDropzone");
  ["dragenter", "dragover"].forEach((ev) =>
    pdfDz.addEventListener(ev, (e) => {
      e.preventDefault();
      pdfDz.classList.add("is-dragover");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    pdfDz.addEventListener(ev, (e) => {
      e.preventDefault();
      pdfDz.classList.remove("is-dragover");
    })
  );
  pdfDz.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handlePdfFilePicked(file);
  });

  $("generateFromPdfBtn").addEventListener("click", handleGenerateFromPdf);

  // Soru Düzenleyici
  $("addQuestionBtn").addEventListener("click", addBlankQuestion);
  $("questionsEditorList").addEventListener("input", (e) => {
    const tq = e.target.dataset?.textQ;
    if (tq !== undefined && state.draftQuestions[Number(tq)]) {
      state.draftQuestions[Number(tq)].question_text = e.target.value;
      return;
    }
    const oq = e.target.dataset?.optQ;
    const oi = e.target.dataset?.optI;
    if (oq !== undefined && oi !== undefined && state.draftQuestions[Number(oq)]) {
      state.draftQuestions[Number(oq)].options[Number(oi)] = e.target.value;
    }
  });

  $("questionsEditorList").addEventListener("change", (e) => {
    const typeQ = e.target.dataset?.typeQ;
    if (typeQ !== undefined) {
      const q = state.draftQuestions[Number(typeQ)];
      if (!q) return;
      q.question_type = e.target.value;
      if ((q.question_type === "single" || q.question_type === "multiple") && (!q.options || q.options.length < 2)) {
        q.options = ["Seçenek 1", "Seçenek 2"];
      }
      renderQuestionsEditor();
      return;
    }
    const reqQ = e.target.dataset?.reqQ;
    if (reqQ !== undefined && state.draftQuestions[Number(reqQ)]) {
      state.draftQuestions[Number(reqQ)].is_required = e.target.checked;
    }
  });

  $("questionsEditorList").addEventListener("click", (e) => {
    const delQ = e.target.closest("[data-del-q]");
    if (delQ) {
      state.draftQuestions.splice(Number(delQ.dataset.delQ), 1);
      renderQuestionsEditor();
      return;
    }
    const moveQ = e.target.closest("[data-move-q]");
    if (moveQ) {
      const idx = Number(moveQ.dataset.moveQ);
      const target = idx + Number(moveQ.dataset.dir);
      if (target >= 0 && target < state.draftQuestions.length) {
        const tmp = state.draftQuestions[idx];
        state.draftQuestions[idx] = state.draftQuestions[target];
        state.draftQuestions[target] = tmp;
        renderQuestionsEditor();
      }
      return;
    }
    const addOpt = e.target.closest("[data-add-opt-q]");
    if (addOpt) {
      const q = state.draftQuestions[Number(addOpt.dataset.addOptQ)];
      if (q && q.options.length < LIMITS.MAX_OPTIONS) {
        q.options.push("");
        renderQuestionsEditor();
      }
      return;
    }
    const delOpt = e.target.closest("[data-del-opt-q]");
    if (delOpt) {
      const q = state.draftQuestions[Number(delOpt.dataset.delOptQ)];
      if (q && q.options.length > 2) {
        q.options.splice(Number(delOpt.dataset.delOptI), 1);
        renderQuestionsEditor();
      } else {
        showToast("Seçenekli soruda en az 2 şık olmalıdır.");
      }
    }
  });

  $("createSurveyForm").addEventListener("submit", handlePublishSurvey);
  $("exportGoogleFormsDraftBtn").addEventListener("click", () => {
    openGoogleFormsModal({
      title: $("surveyTitleInput").value.trim(),
      description: $("surveyDescInput").value.trim(),
      questions: state.draftQuestions,
    });
  });

  // Anket ekranı
  $("backFromSurveyBtn").addEventListener("click", () => switchView("create"));
  $("surveyErrorHomeBtn").addEventListener("click", () => switchView("create"));
  $("copyLinkBtn").addEventListener("click", copyActiveLink);
  $("whatsappShareBtn").addEventListener("click", () => {
    if (!state.currentSurveyData) return;
    const { survey } = state.currentSurveyData;
    const url = buildSurveyUrl(survey.short_code);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`📋 "${survey.title}" anketine katıl:\n${url}`)}`,
      "_blank",
      "noopener"
    );
  });
  $("openQrBtn").addEventListener("click", openQrModal);
  $("exportGoogleFormsLiveBtn").addEventListener("click", () => {
    if (!state.currentSurveyData) return;
    const { survey, questions } = state.currentSurveyData;
    openGoogleFormsModal({
      title: survey.title,
      description: survey.description,
      questions,
    });
  });
  $("toggleResultsTabBtn").addEventListener("click", () => {
    state.showingResultsMode = !state.showingResultsMode;
    renderActiveSurvey();
  });
  $("exportCsvBtn").addEventListener("click", handleExportCsv);
  $("toggleCloseSurveyBtn").addEventListener("click", () => {
    const isClosed = Boolean(state.currentSurveyData?.survey?.is_closed);
    handleOwnerManage(isClosed ? "reopen" : "close");
  });
  $("deleteSurveyBtn").addEventListener("click", () => handleOwnerManage("delete"));

  // Yanıtlama etkileşimleri
  $("surveyAnswerForm").addEventListener("change", (e) => {
    const qId = e.target.dataset?.ansQ;
    const type = e.target.dataset?.ansType;
    if (!qId) return;
    const val = Number(e.target.value);
    if (!state.draftAnswers[qId]) state.draftAnswers[qId] = { selected: [] };

    if (type === "single") {
      state.draftAnswers[qId].selected = [val];
    } else {
      const set = new Set(state.draftAnswers[qId].selected || []);
      if (e.target.checked) set.add(val);
      else set.delete(val);
      state.draftAnswers[qId].selected = Array.from(set).sort((a, b) => a - b);
    }
    renderActiveSurvey();
  });

  $("surveyAnswerForm").addEventListener("input", (e) => {
    const qId = e.target.dataset?.textAnsQ;
    if (!qId) return;
    state.draftAnswers[qId] = { text: e.target.value };
  });

  $("surveyAnswerForm").addEventListener("click", (e) => {
    const star = e.target.closest("[data-rate-q]");
    if (!star) return;
    state.draftAnswers[star.dataset.rateQ] = { rating: Number(star.dataset.rateVal) };
    renderActiveSurvey();
  });

  $("surveyAnswerForm").addEventListener("submit", handleSubmitSurveyResponse);

  // Keşfet & Anketlerim
  $("joinByCodeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = normalizeShortCode($("joinCodeInput").value);
    if (code.length < 4) return showToast("Geçerli bir anket kodu girin.");
    $("joinCodeInput").value = "";
    openSurveyByCode(code);
  });
  $("discoverGrid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-code]");
    if (card) openSurveyByCode(card.dataset.openCode);
  });
  document.querySelectorAll("[data-mine-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      state.mineTab = b.dataset.mineTab;
      renderMineView();
    })
  );
  $("mineList").addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-code]");
    if (card) openSurveyByCode(card.dataset.openCode);
  });

  // Modallar
  $("closeGformsModalBtn").addEventListener("click", () => $("gformsModal").classList.add("hidden"));
  $("gformsModal").addEventListener("click", (e) => {
    if (e.target === $("gformsModal")) $("gformsModal").classList.add("hidden");
  });
  $("gformsCopyCodeBtn").addEventListener("click", async () => {
    if (!state.activeGformsExport) return;
    try {
      await navigator.clipboard.writeText(state.activeGformsExport.script);
      $("gformsStep1").classList.add("is-done");
      $("gformsCopyCodeBtn").textContent = "✅ Kopyalandı! Şimdi 2. Adıma Geç";
      showToast("Google Forms kodu kopyalandı!");
    } catch {
      $("gformsCodePreview").select();
      showToast("Aşağıdaki kod kutusundan Ctrl+C ile kopyalayabilirsin.");
    }
  });
  $("gformsOpenScriptBtn").addEventListener("click", () => {
    $("gformsStep2").classList.add("is-done");
  });
  $("gformsCopyPlainBtn").addEventListener("click", async () => {
    if (!state.activeGformsExport) return;
    try {
      await navigator.clipboard.writeText(state.activeGformsExport.plain);
      showToast("Sorular temiz metin olarak kopyalandı!");
    } catch {
      showToast("Kopyalanamadı.");
    }
  });

  $("closeQrModalBtn").addEventListener("click", () => $("qrModal").classList.add("hidden"));
  $("qrModal").addEventListener("click", (e) => {
    if (e.target === $("qrModal")) $("qrModal").classList.add("hidden");
  });
  $("qrCopyBtn").addEventListener("click", copyActiveLink);
  $("qrDownloadBtn").addEventListener("click", () => {
    const svg = $("qrSvgContainer").innerHTML;
    if (!svg || !state.currentSurveyData) return;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fotoanket-${state.currentSurveyData.survey.short_code}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("closeLightboxBtn").addEventListener("click", () => $("lightboxModal").classList.add("hidden"));
  $("lightboxModal").addEventListener("click", (e) => {
    if (e.target === $("lightboxModal")) $("lightboxModal").classList.add("hidden");
  });

  window.addEventListener("popstate", routeFromLocation);
}

function routeFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("p");
  if (code) {
    openSurveyByCode(code, { pushUrl: false });
    return;
  }
  const hash = (window.location.hash || "").replace("#", "");
  if (hash === "discover" || hash === "mine") switchView(hash, { pushUrl: false });
  else switchView("create", { pushUrl: false });
}

applyTheme(getSavedTheme());
bindEvents();
routeFromLocation();
