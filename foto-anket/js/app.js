/**
 * FotoAnket — Ana Uygulama Denetleyicisi
 * Kamera çekim stüdyosu, anket oluşturma, canlı oylama, QR paylaşım, Keşfet ve Anketlerim.
 */

import { LIMITS, POLL_MODES } from "./config.js";
import { CameraController } from "./camera.js";
import { captureFromVideoElement, processImageFile, formatBytes } from "./image-processor.js";
import { generateQrSvg } from "./qr.js";
import {
  generateSecureToken,
  getOrCreateVoterToken,
  getMyCreatedPolls,
  saveCreatedPoll,
  removeCreatedPoll,
  getCreatorTokenForPoll,
  getMyVotedPolls,
  saveVotedPoll,
  getSavedTheme,
  saveTheme,
  computePollStats,
  isPollExpired,
  formatRemainingTime,
  normalizeShortCode,
  validatePollDraft,
} from "./state.js";
import {
  createPhotoPoll,
  fetchPollByCode,
  castPhotoVote,
  managePhotoPoll,
  fetchPublicPolls,
  subscribeToPoll,
  unsubscribeFromPoll,
} from "./api.js";

// --- Uygulama Durumu ---
const state = {
  activeView: "create", // 'create' | 'poll' | 'discover' | 'mine'
  mineTab: "created", // 'created' | 'voted'
  voterToken: getOrCreateVoterToken(),
  draftPhotos: [], // [{ id, blob, mimeType, ext, previewUrl, label, size }]
  selectedMode: "single",
  isPublishing: false,
  isMirrored: false,
  currentPollData: null, // { poll, options, votes, myVotes }
  pendingSelection: new Map(), // optionId -> rating (1..5)
  isSubmittingVote: false,
};

const $ = (id) => document.getElementById(id);
const camera = new CameraController($("cameraVideo"));

// --- Yardımcılar ---
function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(message) {
  const container = $("toastContainer");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3000);
}

function buildPollUrl(shortCode) {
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

  if (viewName !== "create" && camera.isActive) {
    stopCameraUi();
  }
  if (viewName !== "poll") {
    unsubscribeFromPoll();
  }

  $("viewCreate").classList.toggle("hidden", viewName !== "create");
  $("viewPoll").classList.toggle("hidden", viewName !== "poll");
  $("viewDiscover").classList.toggle("hidden", viewName !== "discover");
  $("viewMine").classList.toggle("hidden", viewName !== "mine");

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.nav === viewName);
  });

  if (pushUrl) {
    const url = new URL(window.location.href);
    if (viewName === "poll" && shortCode) {
      url.search = `?p=${encodeURIComponent(shortCode)}`;
      url.hash = "";
    } else {
      url.search = "";
      url.hash = viewName === "create" ? "" : `#${viewName}`;
    }
    window.history.pushState({}, "", url.toString());
  }

  if (viewName === "discover") {
    loadDiscoverPolls();
  } else if (viewName === "mine") {
    renderMineView();
  }
}

// --- Kamera Kontrolü ---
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

async function handleShutterCapture() {
  if (!camera.isActive) return;
  if (state.draftPhotos.length >= LIMITS.MAX_PHOTOS) {
    showToast(`En fazla ${LIMITS.MAX_PHOTOS} fotoğraf ekleyebilirsin.`);
    return;
  }

  const flash = $("shutterFlash");
  flash.classList.add("is-flashing");
  setTimeout(() => flash.classList.remove("is-flashing"), 140);

  try {
    const processed = await captureFromVideoElement($("cameraVideo"), state.isMirrored);
    addDraftPhoto(processed);
    showToast(`Fotoğraf ${state.draftPhotos.length} çekildi`);
  } catch (err) {
    showToast(err.message || "Fotoğraf yakalanamadı.");
  }
}

async function handleFilesSelected(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;

  const remaining = LIMITS.MAX_PHOTOS - state.draftPhotos.length;
  if (remaining <= 0) {
    showToast(`En fazla ${LIMITS.MAX_PHOTOS} fotoğraf ekleyebilirsin.`);
    return;
  }

  const toProcess = files.slice(0, remaining);
  let added = 0;
  for (const file of toProcess) {
    try {
      const processed = await processImageFile(file);
      addDraftPhoto(processed);
      added++;
    } catch (err) {
      showToast(err.message || `${file.name} işlenemedi.`);
    }
  }
  if (added > 0) {
    showToast(`${added} fotoğraf eklendi ve optimize edildi.`);
  }
}

function addDraftPhoto(processed) {
  state.draftPhotos.push({
    id: generateSecureToken(6),
    blob: processed.blob,
    mimeType: processed.mimeType,
    ext: processed.ext,
    previewUrl: processed.previewUrl,
    size: processed.blob.size,
    label: "",
  });
  renderDraftPhotos();
}

function removeDraftPhoto(index) {
  const [removed] = state.draftPhotos.splice(index, 1);
  if (removed && removed.previewUrl) {
    URL.revokeObjectURL(removed.previewUrl);
  }
  renderDraftPhotos();
}

function moveDraftPhoto(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= state.draftPhotos.length) return;
  const temp = state.draftPhotos[index];
  state.draftPhotos[index] = state.draftPhotos[target];
  state.draftPhotos[target] = temp;
  renderDraftPhotos();
}

function clearAllDraftPhotos() {
  for (const p of state.draftPhotos) {
    if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
  }
  state.draftPhotos = [];
  renderDraftPhotos();
}

function renderDraftPhotos() {
  const count = state.draftPhotos.length;
  $("photoCountHint").textContent = `En az ${LIMITS.MIN_PHOTOS}, en fazla ${LIMITS.MAX_PHOTOS} fotoğraf (${count}/${LIMITS.MAX_PHOTOS})`;

  const wrap = $("draftPhotosWrap");
  const grid = $("draftPhotosGrid");
  if (count === 0) {
    wrap.classList.add("hidden");
    grid.innerHTML = "";
    return;
  }

  wrap.classList.remove("hidden");
  grid.innerHTML = "";

  state.draftPhotos.forEach((photo, idx) => {
    const card = document.createElement("div");
    card.className = "draft-photo-card";
    card.innerHTML = `
      <div class="draft-photo-thumb-wrap" data-zoom-idx="${idx}">
        <img src="${photo.previewUrl}" alt="Seçenek ${idx + 1}" />
        <span class="draft-photo-index">#${idx + 1}</span>
        <span class="draft-photo-size">${formatBytes(photo.size)}</span>
      </div>
      <div class="draft-photo-controls">
        <input
          type="text"
          class="draft-label-input"
          maxlength="${LIMITS.MAX_LABEL_LENGTH}"
          placeholder="Etiket (isteğe bağlı)"
          value="${escapeHtml(photo.label)}"
          data-label-idx="${idx}"
        />
        <div class="draft-photo-actions">
          <button type="button" class="mini-btn" data-move-left="${idx}" ${idx === 0 ? "disabled" : ""} title="Sola taşı">◀</button>
          <button type="button" class="mini-btn" data-move-right="${idx}" ${idx === count - 1 ? "disabled" : ""} title="Sağa taşı">▶</button>
          <button type="button" class="mini-btn danger" data-remove-idx="${idx}" title="Sil">✕</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// --- Anket Yayınlama ---
async function handlePublishPoll(event) {
  event.preventDefault();
  if (state.isPublishing) return;

  const errorBox = $("createErrorBox");
  errorBox.classList.add("hidden");

  const title = $("pollTitleInput").value.trim();
  const description = $("pollDescInput").value.trim();
  const mode = state.selectedMode;
  const expiresInHours = Number($("pollDurationSelect").value) || 0;
  const showResultsBeforeVote = $("showResultsBeforeToggle").checked;
  const allowVoteChange = $("allowVoteChangeToggle").checked;
  const isPublic = $("isPublicToggle").checked;

  const validationError = validatePollDraft({
    title,
    description,
    mode,
    photoCount: state.draftPhotos.length,
  });

  if (validationError) {
    errorBox.textContent = validationError;
    errorBox.classList.remove("hidden");
    return;
  }

  state.isPublishing = true;
  const btn = $("publishPollBtn");
  btn.disabled = true;
  $("publishProgress").classList.remove("hidden");
  $("publishProgressBar").style.width = "10%";
  $("publishProgressText").textContent = "Fotoğraflar hazırlanıyor...";

  try {
    const creatorToken = generateSecureToken(24);
    const result = await createPhotoPoll({
      title,
      description,
      mode,
      showResultsBeforeVote,
      allowVoteChange,
      isPublic,
      expiresInHours,
      creatorToken,
      photos: state.draftPhotos,
      onProgress: ({ step, current, total, message }) => {
        $("publishProgressText").textContent = message;
        const pct = step === "save" ? 95 : Math.round((current / (total + 1)) * 90);
        $("publishProgressBar").style.width = `${pct}%`;
      },
    });

    saveCreatedPoll({
      id: result.id,
      short_code: result.short_code,
      title,
      mode,
      creator_token: creatorToken,
      cover_url: result.cover_url,
    });

    // Formu temizle
    clearAllDraftPhotos();
    $("pollTitleInput").value = "";
    $("pollDescInput").value = "";
    if (camera.isActive) stopCameraUi();

    showToast("Anketin yayında! Linki veya QR kodu paylaşabilirsin.");
    await openPollByCode(result.short_code, { pushUrl: true });
  } catch (err) {
    errorBox.textContent = err.message || "Anket yayınlanırken bir hata oluştu.";
    errorBox.classList.remove("hidden");
  } finally {
    state.isPublishing = false;
    btn.disabled = false;
    $("publishProgress").classList.add("hidden");
    $("publishProgressBar").style.width = "0%";
  }
}

// --- Anket Görüntüleme ve Canlı Oylama ---
async function openPollByCode(rawCode, { pushUrl = true } = {}) {
  const code = normalizeShortCode(rawCode);
  if (!code) {
    showToast("Lütfen geçerli bir anket kodu girin.");
    return;
  }

  switchView("poll", { pushUrl, shortCode: code });
  $("pollShortCodeLabel").textContent = code;
  $("pollLoadingState").classList.remove("hidden");
  $("pollErrorState").classList.add("hidden");
  $("pollContent").classList.add("hidden");

  try {
    const data = await fetchPollByCode(code, state.voterToken);
    if (!data) {
      $("pollLoadingState").classList.add("hidden");
      $("pollErrorTitle").textContent = "Anket bulunamadı";
      $("pollErrorDesc").textContent = `"${code}" kodlu bir anket mevcut değil veya silinmiş.`;
      $("pollErrorState").classList.remove("hidden");
      return;
    }

    state.currentPollData = data;
    syncPendingSelectionFromMyVotes(data.myVotes);
    renderActivePoll();

    $("pollLoadingState").classList.add("hidden");
    $("pollContent").classList.remove("hidden");

    subscribeToPoll(data.poll.id, () => refreshActivePollQuietly(code));
  } catch (err) {
    $("pollLoadingState").classList.add("hidden");
    $("pollErrorTitle").textContent = "Bağlantı hatası";
    $("pollErrorDesc").textContent = err.message || "Anket yüklenemedi.";
    $("pollErrorState").classList.remove("hidden");
  }
}

async function refreshActivePollQuietly(code) {
  if (state.activeView !== "poll" || !state.currentPollData) return;
  try {
    const fresh = await fetchPollByCode(code, state.voterToken);
    if (!fresh) return;
    state.currentPollData = fresh;
    renderActivePoll();
  } catch {
    // Sessizce yoksay, bir sonraki realtime/polling döngüsünde tekrar dener
  }
}

function syncPendingSelectionFromMyVotes(myVotes) {
  state.pendingSelection = new Map();
  for (const v of myVotes || []) {
    state.pendingSelection.set(v.option_id, Number(v.rating) || 1);
  }
}

function renderActivePoll() {
  const data = state.currentPollData;
  if (!data) return;

  const { poll, options, votes, myVotes } = data;
  const expired = isPollExpired(poll);
  const closed = Boolean(poll.is_closed) || expired;
  const hasVoted = (myVotes || []).length > 0;
  const canVote = !closed && (!hasVoted || poll.allow_vote_change);
  const showResults = closed || hasVoted || poll.show_results_before_vote;

  const stats = computePollStats(poll.mode, options, votes);
  const modeMeta = POLL_MODES[poll.mode] || POLL_MODES.single;

  // Rozetler
  const badges = [];
  badges.push(`<span class="badge accent">${escapeHtml(modeMeta.label)}</span>`);
  if (poll.is_closed) {
    badges.push(`<span class="badge danger">🔒 Kapatıldı</span>`);
  } else if (expired) {
    badges.push(`<span class="badge danger">⏱️ Süresi Doldu</span>`);
  } else {
    badges.push(`<span class="badge success">● Oylama Açık</span>`);
  }
  if (hasVoted) {
    badges.push(`<span class="badge">✅ Oy Verdin</span>`);
  }
  $("pollBadges").innerHTML = badges.join("");

  $("pollTitleHeading").textContent = poll.title;
  if (poll.description) {
    $("pollDescText").textContent = poll.description;
    $("pollDescText").classList.remove("hidden");
  } else {
    $("pollDescText").classList.add("hidden");
  }

  $("pollVoterCount").textContent = `${stats.totalVoters} katılımcı`;
  $("pollTimeStatus").textContent = poll.is_closed ? "Kapalı" : formatRemainingTime(poll.expires_at);
  $("pollLiveIndicator").classList.toggle("hidden", closed);

  // Sahip yönetim çubuğu
  const ownerToken = getCreatorTokenForPoll(poll.id);
  const ownerBar = $("ownerControlsBar");
  if (ownerToken) {
    ownerBar.classList.remove("hidden");
    $("toggleClosePollBtn").textContent = poll.is_closed ? "🔓 Oylamayı Aç" : "🔒 Anketi Kapat";
  } else {
    ownerBar.classList.add("hidden");
  }

  // Talimat metni
  let instruction = "";
  if (closed) {
    instruction = "Oylama sona erdi. Kesin sonuçları aşağıda görebilirsin.";
  } else if (!canVote) {
    instruction = "Oyun kaydedildi. Sonuçlar canlı olarak güncelleniyor.";
  } else if (poll.mode === "rating") {
    instruction = "Her fotoğraf için 1–5 yıldız verip alttaki butona bas.";
  } else if (poll.mode === "multiple") {
    instruction = "Beğendiğin bir veya daha fazla fotoğrafa dokunup oyunu gönder.";
  } else {
    instruction = hasVoted
      ? "Fikrini değiştirmek istersen başka bir fotoğraf seçip güncelleyebilirsin."
      : "Favori fotoğrafına dokun ve oyunu gönder.";
  }
  $("voteInstructionBanner").textContent = instruction;

  // Seçenek kartları
  const grid = $("pollOptionsGrid");
  grid.classList.toggle("is-duel", poll.mode === "duel");
  grid.innerHTML = "";

  options.forEach((opt, idx) => {
    const optStat = stats.byOption.get(opt.id) || { voteCount: 0, avgRating: 0, percentage: 0, isLeader: false };
    const selectedRating = state.pendingSelection.get(opt.id) || 0;
    const isSelected = selectedRating > 0;
    const labelText = opt.label || `Seçenek ${idx + 1}`;

    const card = document.createElement("div");
    card.className = "option-card";
    if (isSelected) card.classList.add("is-selected");
    if (showResults && optStat.isLeader && stats.totalVoters > 0) card.classList.add("is-leader");
    if (!canVote || poll.mode === "rating") card.classList.add("is-disabled");
    card.dataset.optionId = opt.id;

    let starRowHtml = "";
    if (poll.mode === "rating") {
      const stars = [1, 2, 3, 4, 5]
        .map(
          (n) =>
            `<button type="button" class="star-btn ${selectedRating >= n ? "is-filled" : ""}" data-star-opt="${opt.id}" data-star-val="${n}" ${!canVote ? "disabled" : ""} aria-label="${n} yıldız">⭐</button>`
        )
        .join("");
      starRowHtml = `<div class="star-row">${stars}</div>`;
    }

    let resultHtml = "";
    if (showResults) {
      const rightLabel =
        poll.mode === "rating"
          ? `${optStat.avgRating.toFixed(1)} / 5 (${optStat.voteCount} oy)`
          : `%${optStat.percentage} (${optStat.voteCount} oy)`;
      resultHtml = `
        <div class="result-bar-wrap">
          <div class="result-bar-labels">
            <span>${poll.mode === "rating" ? "Ortalama" : "Oy Oranı"}</span>
            <span>${rightLabel}</span>
          </div>
          <div class="result-bar-track">
            <div class="result-bar-fill" style="width: ${optStat.percentage}%"></div>
          </div>
        </div>
      `;
    }

    card.innerHTML = `
      <div class="option-photo-wrap">
        <img src="${escapeHtml(opt.image_url)}" alt="${escapeHtml(labelText)}" loading="lazy" />
        ${showResults && optStat.isLeader && stats.totalVoters > 0 ? `<span class="option-leader-badge">🏆 Önde</span>` : ""}
        <button type="button" class="option-zoom-btn" data-lightbox-url="${escapeHtml(opt.image_url)}" data-lightbox-caption="${escapeHtml(labelText)}" title="Büyüt" aria-label="Fotoğrafı büyüt">🔍</button>
        ${isSelected && poll.mode !== "rating" ? `<span class="option-check-badge">✓</span>` : ""}
      </div>
      <div class="option-body">
        <div class="option-title">${escapeHtml(labelText)}</div>
        ${starRowHtml}
        ${resultHtml}
      </div>
    `;

    grid.appendChild(card);
  });

  // Gönder butonu
  const submitBar = $("voteSubmitBar");
  if (canVote && state.pendingSelection.size > 0) {
    submitBar.classList.remove("hidden");
    $("submitVoteBtn").textContent = hasVoted ? "🔄 Oyumu Güncelle" : "✅ Oyumu Gönder";
    $("submitVoteBtn").disabled = state.isSubmittingVote;
  } else {
    submitBar.classList.add("hidden");
  }
}

function handleOptionClick(optionId) {
  const data = state.currentPollData;
  if (!data) return;
  const { poll, myVotes } = data;
  const closed = Boolean(poll.is_closed) || isPollExpired(poll);
  const hasVoted = (myVotes || []).length > 0;
  if (closed || (hasVoted && !poll.allow_vote_change)) return;
  if (poll.mode === "rating") return; // yıldız butonlarıyla yönetilir

  if (poll.mode === "multiple") {
    if (state.pendingSelection.has(optionId)) {
      state.pendingSelection.delete(optionId);
    } else {
      state.pendingSelection.set(optionId, 1);
    }
  } else {
    state.pendingSelection.clear();
    state.pendingSelection.set(optionId, 1);
  }
  renderActivePoll();
}

function handleStarClick(optionId, starValue) {
  const data = state.currentPollData;
  if (!data) return;
  const { poll, myVotes } = data;
  const closed = Boolean(poll.is_closed) || isPollExpired(poll);
  const hasVoted = (myVotes || []).length > 0;
  if (closed || (hasVoted && !poll.allow_vote_change)) return;

  state.pendingSelection.set(optionId, starValue);
  renderActivePoll();
}

async function handleSubmitVote() {
  const data = state.currentPollData;
  if (!data || state.isSubmittingVote || state.pendingSelection.size === 0) return;

  state.isSubmittingVote = true;
  $("submitVoteBtn").disabled = true;
  $("submitVoteBtn").textContent = "Kaydediliyor...";

  try {
    const payload = Array.from(state.pendingSelection.entries()).map(([option_id, rating]) => ({
      option_id,
      rating,
    }));

    await castPhotoVote(data.poll.id, state.voterToken, payload);

    saveVotedPoll({
      id: data.poll.id,
      short_code: data.poll.short_code,
      title: data.poll.title,
      mode: data.poll.mode,
      cover_url: data.options[0]?.image_url || "",
    });

    showToast("Oyun kaydedildi!");
    await refreshActivePollQuietly(data.poll.short_code);
  } catch (err) {
    showToast(err.message || "Oy gönderilemedi.");
  } finally {
    state.isSubmittingVote = false;
    renderActivePoll();
  }
}

async function handleOwnerManage(action) {
  const data = state.currentPollData;
  if (!data) return;
  const creatorToken = getCreatorTokenForPoll(data.poll.id);
  if (!creatorToken) return;

  if (action === "delete") {
    const ok = window.confirm("Bu anketi kalıcı olarak silmek istediğine emin misin?");
    if (!ok) return;
  }

  try {
    await managePhotoPoll(data.poll.id, creatorToken, action);
    if (action === "delete") {
      removeCreatedPoll(data.poll.id);
      showToast("Anket silindi.");
      switchView("mine");
    } else {
      showToast(action === "close" ? "Anket oylamaya kapatıldı." : "Anket tekrar açıldı.");
      await refreshActivePollQuietly(data.poll.short_code);
    }
  } catch (err) {
    showToast(err.message || "İşlem başarısız.");
  }
}

// --- Keşfet & Anketlerim ---
async function loadDiscoverPolls() {
  $("discoverLoading").classList.remove("hidden");
  $("discoverEmpty").classList.add("hidden");
  $("discoverGrid").innerHTML = "";

  try {
    const list = await fetchPublicPolls(24);
    $("discoverLoading").classList.add("hidden");

    if (list.length === 0) {
      $("discoverEmpty").classList.remove("hidden");
      return;
    }

    const grid = $("discoverGrid");
    list.forEach((poll) => {
      const modeMeta = POLL_MODES[poll.mode] || POLL_MODES.single;
      const thumbsHtml = poll.thumbs
        .slice(0, 4)
        .map((url) => `<img src="${escapeHtml(url)}" alt="" loading="lazy" />`)
        .join("");
      const closed = Boolean(poll.is_closed) || isPollExpired(poll);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "discover-card";
      card.dataset.openCode = poll.short_code;
      card.innerHTML = `
        <div class="discover-collage">${thumbsHtml}</div>
        <div class="discover-body">
          <div class="poll-badges">
            <span class="badge accent">${escapeHtml(modeMeta.shortLabel)}</span>
            <span class="badge ${closed ? "danger" : "success"}">${closed ? "Kapalı" : "Açık"}</span>
          </div>
          <h3>${escapeHtml(poll.title)}</h3>
          <div class="discover-meta">
            <span>👥 ${poll.voterCount} katılımcı</span>
            <span>#${escapeHtml(poll.short_code)}</span>
          </div>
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
  const items = isCreated ? getMyCreatedPolls() : getMyVotedPolls();

  document.querySelectorAll("[data-mine-tab]").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mineTab === state.mineTab);
  });

  if (items.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    $("mineEmptyTitle").textContent = isCreated ? "Henüz anket oluşturmadın" : "Henüz bir ankete oy vermedin";
    $("mineEmptyDesc").textContent = isCreated
      ? "Bu cihazdan oluşturduğun anketler burada saklanır ve tek tıkla yönetebilirsin."
      : "Oy verdiğin fotoğraf anketlerini burada hızlıca tekrar açabilirsin.";
    return;
  }

  emptyEl.classList.add("hidden");
  listEl.innerHTML = "";

  items.forEach((item) => {
    const modeMeta = POLL_MODES[item.mode] || POLL_MODES.single;
    const card = document.createElement("div");
    card.className = "mine-card";
    card.dataset.openCode = item.short_code;
    card.innerHTML = `
      ${item.cover_url ? `<img class="mine-thumb" src="${escapeHtml(item.cover_url)}" alt="" />` : `<div class="mine-thumb"></div>`}
      <div class="mine-info">
        <h3>${escapeHtml(item.title)}</h3>
        <small>${escapeHtml(modeMeta.shortLabel)} • Kod: <strong>${escapeHtml(item.short_code)}</strong></small>
      </div>
      <span>→</span>
    `;
    listEl.appendChild(card);
  });
}

// --- Paylaşım, QR ve Lightbox ---
async function copyActivePollLink() {
  if (!state.currentPollData) return;
  const url = buildPollUrl(state.currentPollData.poll.short_code);
  try {
    await navigator.clipboard.writeText(url);
    showToast("Anket linki kopyalandı!");
  } catch {
    window.prompt("Linki kopyalamak için Ctrl+C yap:", url);
  }
}

function openQrModal() {
  if (!state.currentPollData) return;
  const url = buildPollUrl(state.currentPollData.poll.short_code);
  try {
    const svg = generateQrSvg(url);
    $("qrSvgContainer").innerHTML = svg;
    $("qrUrlText").textContent = url;
    $("qrModal").classList.remove("hidden");
  } catch (err) {
    showToast(err.message || "QR kod oluşturulamadı.");
  }
}

function downloadQrSvg() {
  const svg = $("qrSvgContainer").innerHTML;
  if (!svg || !state.currentPollData) return;
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `fotoanket-${state.currentPollData.poll.short_code}.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function openLightbox(url, caption = "") {
  $("lightboxImg").src = url;
  $("lightboxCaption").textContent = caption;
  $("lightboxModal").classList.remove("hidden");
}

function closeLightbox() {
  $("lightboxModal").classList.add("hidden");
  $("lightboxImg").src = "";
}

// --- Olay Dinleyicileri ---
function bindEvents() {
  // Tema
  $("themeToggleBtn").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  // Üst gezinme
  $("brandHomeBtn").addEventListener("click", (e) => {
    e.preventDefault();
    switchView("create");
  });

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.nav));
  });

  document.querySelectorAll("[data-go-create]").forEach((btn) => {
    btn.addEventListener("click", () => switchView("create"));
  });

  // Kamera
  $("startCameraHeroBtn").addEventListener("click", startCameraUi);
  $("toggleCameraBtn").addEventListener("click", () => {
    if (camera.isActive) stopCameraUi();
    else startCameraUi();
  });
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

  // Dosya seçiciler
  $("nativeCameraInput").addEventListener("change", (e) => {
    handleFilesSelected(e.target.files);
    e.target.value = "";
  });
  $("galleryFileInput").addEventListener("change", (e) => {
    handleFilesSelected(e.target.files);
    e.target.value = "";
  });

  // Sürükle-Bırak
  const dropzone = $("dropzoneBar");
  ["dragenter", "dragover"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.add("is-dragover");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-dragover");
    });
  });
  dropzone.addEventListener("drop", (e) => {
    handleFilesSelected(e.dataTransfer?.files);
  });

  // Taslak fotoğraf etkileşimleri (event delegation)
  $("clearPhotosBtn").addEventListener("click", clearAllDraftPhotos);
  $("draftPhotosGrid").addEventListener("input", (e) => {
    const idx = e.target.dataset?.labelIdx;
    if (idx !== undefined && state.draftPhotos[Number(idx)]) {
      state.draftPhotos[Number(idx)].label = e.target.value;
    }
  });
  $("draftPhotosGrid").addEventListener("click", (e) => {
    const leftBtn = e.target.closest("[data-move-left]");
    if (leftBtn) return moveDraftPhoto(Number(leftBtn.dataset.moveLeft), -1);

    const rightBtn = e.target.closest("[data-move-right]");
    if (rightBtn) return moveDraftPhoto(Number(rightBtn.dataset.moveRight), 1);

    const rmBtn = e.target.closest("[data-remove-idx]");
    if (rmBtn) return removeDraftPhoto(Number(rmBtn.dataset.removeIdx));

    const zoom = e.target.closest("[data-zoom-idx]");
    if (zoom) {
      const item = state.draftPhotos[Number(zoom.dataset.zoomIdx)];
      if (item) openLightbox(item.previewUrl, item.label || `Seçenek ${Number(zoom.dataset.zoomIdx) + 1}`);
    }
  });

  // Oylama modu seçimi
  $("modeSelector").addEventListener("click", (e) => {
    const card = e.target.closest("[data-mode]");
    if (!card) return;
    state.selectedMode = card.dataset.mode;
    document.querySelectorAll(".mode-card").forEach((c) => {
      c.classList.toggle("is-selected", c.dataset.mode === state.selectedMode);
    });
  });

  // Anket yayınla
  $("createPollForm").addEventListener("submit", handlePublishPoll);

  // Anket ekranı
  $("backFromPollBtn").addEventListener("click", () => switchView("create"));
  $("pollErrorHomeBtn").addEventListener("click", () => switchView("create"));
  $("copyLinkBtn").addEventListener("click", copyActivePollLink);
  $("whatsappShareBtn").addEventListener("click", () => {
    if (!state.currentPollData) return;
    const { poll } = state.currentPollData;
    const url = buildPollUrl(poll.short_code);
    const text = `📸 "${poll.title}" — Fotoğraf anketine oy ver:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  });
  $("openQrBtn").addEventListener("click", openQrModal);
  $("toggleClosePollBtn").addEventListener("click", () => {
    const isClosed = Boolean(state.currentPollData?.poll?.is_closed);
    handleOwnerManage(isClosed ? "reopen" : "close");
  });
  $("deletePollBtn").addEventListener("click", () => handleOwnerManage("delete"));

  $("pollOptionsGrid").addEventListener("click", (e) => {
    const zoomBtn = e.target.closest("[data-lightbox-url]");
    if (zoomBtn) {
      e.stopPropagation();
      openLightbox(zoomBtn.dataset.lightboxUrl, zoomBtn.dataset.lightboxCaption);
      return;
    }

    const starBtn = e.target.closest("[data-star-opt]");
    if (starBtn) {
      e.stopPropagation();
      handleStarClick(starBtn.dataset.starOpt, Number(starBtn.dataset.starVal));
      return;
    }

    const optCard = e.target.closest("[data-option-id]");
    if (optCard) {
      handleOptionClick(optCard.dataset.optionId);
    }
  });

  $("submitVoteBtn").addEventListener("click", handleSubmitVote);

  // Keşfet & Kodla katıl
  $("joinByCodeForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const code = normalizeShortCode($("joinCodeInput").value);
    if (code.length < 4) {
      showToast("Geçerli bir anket kodu girin.");
      return;
    }
    $("joinCodeInput").value = "";
    openPollByCode(code);
  });

  $("discoverGrid").addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-code]");
    if (card) openPollByCode(card.dataset.openCode);
  });

  // Anketlerim
  document.querySelectorAll("[data-mine-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mineTab = btn.dataset.mineTab;
      renderMineView();
    });
  });

  $("mineList").addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-code]");
    if (card) openPollByCode(card.dataset.openCode);
  });

  // Modallar
  $("closeQrModalBtn").addEventListener("click", () => $("qrModal").classList.add("hidden"));
  $("qrModal").addEventListener("click", (e) => {
    if (e.target === $("qrModal")) $("qrModal").classList.add("hidden");
  });
  $("qrCopyBtn").addEventListener("click", copyActivePollLink);
  $("qrDownloadBtn").addEventListener("click", downloadQrSvg);

  $("closeLightboxBtn").addEventListener("click", closeLightbox);
  $("lightboxModal").addEventListener("click", (e) => {
    if (e.target === $("lightboxModal")) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      $("qrModal").classList.add("hidden");
      closeLightbox();
    }
  });

  // Tarayıcı geri/ileri
  window.addEventListener("popstate", () => routeFromLocation());
}

function routeFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const pollCode = params.get("p");
  if (pollCode) {
    openPollByCode(pollCode, { pushUrl: false });
    return;
  }
  const hash = (window.location.hash || "").replace("#", "");
  if (hash === "discover" || hash === "mine") {
    switchView(hash, { pushUrl: false });
  } else {
    switchView("create", { pushUrl: false });
  }
}

// --- Başlatma ---
applyTheme(getSavedTheme());
bindEvents();
routeFromLocation();
