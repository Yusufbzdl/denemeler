/**
 * Canlı Tombala — Ana Uygulama Kontrolcüsü
 */
(function () {
  "use strict";

  const SESSION_KEY = "tombala_session_v1";
  const THEME_KEY = "tombala_dark_theme";
  const STATS_KEY = "tombala_player_stats_v1";

  const Engine = window.TombalaEngine;
  const AudioFX = window.TombalaAudio;
  const RT = window.TombalaRealtime;

  const state = {
    room: null,
    player: null,
    players: [],
    messages: [],
    lobbyMessages: [],
    selectedColor: "crimson",
    lastSpokenNumber: null,
    lastEventKey: null,
    autoTimer: null,
    autoRunning: false,
    countdownTimer: null,
    countdownLeft: 0,
    heartbeatTimer: null,
    drawingBusy: false,
    claimingBusy: false,
    boardVisible: false,
    chatVisible: false,
    unreadChatCount: 0,
    lastChatSentAt: 0,
    lastLobbyChatSentAt: 0,
    rotateHintDismissed: false,
    summaryShownForRound: null,
    forceLandscape: false,
    nativeLandscape: false,
    userDisabledLandscape: false,
    celebrationTimer: null,
    lastBoardRenderKey: "",
    lastCardRenderKey: "",
  };

  // DOM elemanları
  const els = {
    homeView: document.getElementById("homeView"),
    roomView: document.getElementById("roomView"),
    resumeBanner: document.getElementById("resumeBanner"),
    resumeTitle: document.getElementById("resumeTitle"),
    resumeSubtitle: document.getElementById("resumeSubtitle"),
    btnResumeRoom: document.getElementById("btnResumeRoom"),
    statsBar: document.getElementById("statsBar"),
    statGames: document.getElementById("statGames"),
    statCinko: document.getElementById("statCinko"),
    statTombala: document.getElementById("statTombala"),
    inputPlayerName: document.getElementById("inputPlayerName"),
    selectedColorName: document.getElementById("selectedColorName"),
    colorPicker: document.getElementById("colorPicker"),
    tabJoin: document.getElementById("tabJoin"),
    tabCreate: document.getElementById("tabCreate"),
    panelJoin: document.getElementById("panelJoin"),
    panelCreate: document.getElementById("panelCreate"),
    inputRoomCode: document.getElementById("inputRoomCode"),
    joinPasswordWrap: document.getElementById("joinPasswordWrap"),
    inputJoinPassword: document.getElementById("inputJoinPassword"),
    btnJoinRoom: document.getElementById("btnJoinRoom"),
    btnQuickPlay: document.getElementById("btnQuickPlay"),
    inputCreatePassword: document.getElementById("inputCreatePassword"),
    selCreateMaxPlayers: document.getElementById("selCreateMaxPlayers"),
    chkCreatePublic: document.getElementById("chkCreatePublic"),
    btnCreateRoom: document.getElementById("btnCreateRoom"),
    homeError: document.getElementById("homeError"),
    lobbyChatMessages: document.getElementById("lobbyChatMessages"),
    inputLobbyChatMsg: document.getElementById("inputLobbyChatMsg"),
    btnSendLobbyChat: document.getElementById("btnSendLobbyChat"),
    topbarRoomGroup: document.getElementById("topbarRoomGroup"),
    roomCodeText: document.getElementById("roomCodeText"),
    playerCapChip: document.getElementById("playerCapChip"),
    playerCapText: document.getElementById("playerCapText"),
    btnLandscape: document.getElementById("btnLandscape"),
    btnSfx: document.getElementById("btnSfx"),
    btnVoice: document.getElementById("btnVoice"),
    btnTheme: document.getElementById("btnTheme"),
    btnCopyCode: document.getElementById("btnCopyCode"),
    btnCopyLink: document.getElementById("btnCopyLink"),
    btnShareWhatsApp: document.getElementById("btnShareWhatsApp"),
    btnLeaveRoom: document.getElementById("btnLeaveRoom"),
    connDot: document.getElementById("connDot"),
    connLabel: document.getElementById("connLabel"),
    roundChip: document.getElementById("roundChip"),
    lockChip: document.getElementById("lockChip"),
    rotateHintBanner: document.getElementById("rotateHintBanner"),
    btnDismissRotate: document.getElementById("btnDismissRotate"),
    celebrationBanner: document.getElementById("celebrationBanner"),
    lobbyPanel: document.getElementById("lobbyPanel"),
    lobbyStatusText: document.getElementById("lobbyStatusText"),
    hostSettingsBox: document.getElementById("hostSettingsBox"),
    guestLobbyNote: document.getElementById("guestLobbyNote"),
    btnReadyToggle: document.getElementById("btnReadyToggle"),
    selDrawMode: document.getElementById("selDrawMode"),
    selAutoInterval: document.getElementById("selAutoInterval"),
    chkHostPlays: document.getElementById("chkHostPlays"),
    chkAutoHint: document.getElementById("chkAutoHint"),
    chkAllowCardSwap: document.getElementById("chkAllowCardSwap"),
    selMaxPlayers: document.getElementById("selMaxPlayers"),
    btnStartGame: document.getElementById("btnStartGame"),
    drawPanel: document.getElementById("drawPanel"),
    currentBall: document.getElementById("currentBall"),
    drawHeadline: document.getElementById("drawHeadline"),
    drawSubline: document.getElementById("drawSubline"),
    recentBalls: document.getElementById("recentBalls"),
    countdownClock: document.getElementById("countdownClock"),
    countdownSub: document.getElementById("countdownSub"),
    boardPanel: document.getElementById("boardPanel"),
    btnCloseBoard: document.getElementById("btnCloseBoard"),
    hostGameControls: document.getElementById("hostGameControls"),
    btnDrawNext: document.getElementById("btnDrawNext"),
    btnToggleAuto: document.getElementById("btnToggleAuto"),
    btnPauseGame: document.getElementById("btnPauseGame"),
    btnNewRound: document.getElementById("btnNewRound"),
    cardStats: document.getElementById("cardStats"),
    btnSwapCard: document.getElementById("btnSwapCard"),
    spectatorNote: document.getElementById("spectatorNote"),
    cardArea: document.getElementById("cardArea"),
    tombalaCardFrame: document.getElementById("tombalaCardFrame"),
    tombalaGrid: document.getElementById("tombalaGrid"),
    btnClaimCinko1: document.getElementById("btnClaimCinko1"),
    btnClaimCinko2: document.getElementById("btnClaimCinko2"),
    btnClaimTombala: document.getElementById("btnClaimTombala"),
    playerCountChip: document.getElementById("playerCountChip"),
    playerList: document.getElementById("playerList"),
    btnExpandChat: document.getElementById("btnExpandChat"),
    inlineChatMessages: document.getElementById("inlineChatMessages"),
    inputInlineChat: document.getElementById("inputInlineChat"),
    btnSendInlineChat: document.getElementById("btnSendInlineChat"),
    btnOpenRoomChat: document.getElementById("btnOpenRoomChat"),
    chatModal: document.getElementById("chatModal"),
    btnCloseChatModal: document.getElementById("btnCloseChatModal"),
    chatUnreadBadge: document.getElementById("chatUnreadBadge"),
    chatMessages: document.getElementById("chatMessages"),
    inputChatMsg: document.getElementById("inputChatMsg"),
    btnSendChat: document.getElementById("btnSendChat"),
    btnToggleBoard: document.getElementById("btnToggleBoard"),
    boardGrid: document.getElementById("boardGrid"),
    summaryModal: document.getElementById("summaryModal"),
    summaryWinnerHero: document.getElementById("summaryWinnerHero"),
    summaryWinners: document.getElementById("summaryWinners"),
    summaryWinnerCardWrap: document.getElementById("summaryWinnerCardWrap"),
    summaryWinnerCardGrid: document.getElementById("summaryWinnerCardGrid"),
    summaryStandings: document.getElementById("summaryStandings"),
    btnCloseSummary: document.getElementById("btnCloseSummary"),
    btnSummaryNewRound: document.getElementById("btnSummaryNewRound"),
    btnSummaryOk: document.getElementById("btnSummaryOk"),
    toastContainer: document.getElementById("toastContainer"),
    confettiCanvas: document.getElementById("confettiCanvas"),
  };

  /* -------------------- Yardımcılar -------------------- */

  function showToast(message, type) {
    const el = document.createElement("div");
    el.className = `toast ${type || ""}`;
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function getThemeMeta(colorId) {
    return Engine.CARD_THEMES.find((t) => t.id === colorId) || Engine.CARD_THEMES[0];
  }

  function saveSession(roomCode, player) {
    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          roomCode,
          playerId: player.id,
          name: player.name,
          avatarColor: player.avatar_color,
        })
      );
    } catch (_) {}
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
  }

  function loadStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        games: Number(parsed?.games || 0),
        cinko: Number(parsed?.cinko || 0),
        tombala: Number(parsed?.tombala || 0),
      };
    } catch (_) {
      return { games: 0, cinko: 0, tombala: 0 };
    }
  }

  function bumpStats(patch) {
    const cur = loadStats();
    const next = {
      games: cur.games + (patch.games || 0),
      cinko: cur.cinko + (patch.cinko || 0),
      tombala: cur.tombala + (patch.tombala || 0),
    };
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(next));
    } catch (_) {}
    renderStatsBar();
  }

  function renderStatsBar() {
    const s = loadStats();
    const hasAny = s.games > 0 || s.cinko > 0 || s.tombala > 0;
    els.statsBar.classList.toggle("hidden", !hasAny);
    els.statGames.textContent = `🎲 ${s.games} Tur`;
    els.statCinko.textContent = `✨ ${s.cinko} Çinko`;
    els.statTombala.textContent = `🏆 ${s.tombala} Tombala`;
  }

  function getInviteUrl(code) {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("oda", code);
    return url.toString();
  }

  function isHost() {
    return Boolean(state.room && state.player && state.room.host_id === state.player.id);
  }

  function isPortraitMobile() {
    return window.innerWidth < window.innerHeight && window.innerWidth <= 860;
  }

  function updateLandscapeViewportVars() {
    const vv = window.visualViewport;
    const vw = Math.round(window.innerWidth);
    // Mobil klavye açıldığında visualViewport.height küçülür; oyun düzenini ezmemek için max al
    const vh = Math.round(Math.max(window.innerHeight, vv ? vv.height : 0));
    document.documentElement.style.setProperty("--fl-w", vh + "px");
    document.documentElement.style.setProperty("--fl-h", vw + "px");
  }

  function syncLandscapeButton() {
    const inGame = Boolean(state.room && state.room.status !== "lobby");
    const isAnyLandscape = state.forceLandscape || state.nativeLandscape;
    const canToggle = inGame && (isAnyLandscape || isPortraitMobile());
    els.btnLandscape.classList.toggle("hidden", !canToggle);
    els.btnLandscape.textContent = isAnyLandscape ? "↕ Dikey" : "🔄 Yatay";
    els.btnLandscape.classList.toggle("active", isAnyLandscape);
  }

  function applyForceLandscape(enable) {
    state.forceLandscape = Boolean(enable);
    if (state.forceLandscape) {
      updateLandscapeViewportVars();
    }
    document.body.classList.toggle("force-landscape", state.forceLandscape);
    const shell = document.querySelector(".app-shell");
    if (shell) shell.scrollTop = 0;
    syncLandscapeButton();
    if (state.forceLandscape) {
      setTimeout(updateLandscapeViewportVars, 80);
    }
  }

  async function tryEnterFullscreenAndNativeLock() {
    try {
      const el = document.documentElement;
      const fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (fn && !document.fullscreenElement && !document.webkitFullscreenElement) {
        await fn.call(el);
      }
      // Android Chrome'da gerçek yatay kilit -> sistem klavyesi de GERÇEKTEN YATAY açılır!
      if (screen.orientation && typeof screen.orientation.lock === "function") {
        await screen.orientation.lock("landscape");
        state.nativeLandscape = true;
        return true;
      }
    } catch (_) {
      state.nativeLandscape = false;
    }
    return false;
  }

  function tryExitFullscreenAndUnlock() {
    state.nativeLandscape = false;
    try {
      if (screen.orientation && typeof screen.orientation.unlock === "function") {
        screen.orientation.unlock();
      }
      const fn = document.exitFullscreen || document.webkitExitFullscreen;
      if (fn && (document.fullscreenElement || document.webkitFullscreenElement)) {
        const p = fn.call(document);
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } catch (_) {}
  }

  async function enterLandscapeMode(withFullscreen) {
    if (withFullscreen) {
      const locked = await tryEnterFullscreenAndNativeLock();
      if (locked) {
        applyForceLandscape(false);
        return;
      }
    }
    if (isPortraitMobile()) {
      applyForceLandscape(true);
    } else {
      syncLandscapeButton();
    }
  }

  function exitLandscapeMode() {
    tryExitFullscreenAndUnlock();
    applyForceLandscape(false);
  }

  function showCelebrationBanner(msg, durationMs) {
    if (state.celebrationTimer) {
      clearTimeout(state.celebrationTimer);
      state.celebrationTimer = null;
    }
    els.celebrationBanner.textContent = msg;
    els.celebrationBanner.classList.remove("hidden");
    state.celebrationTimer = setTimeout(() => {
      els.celebrationBanner.classList.add("hidden");
      state.celebrationTimer = null;
    }, durationMs || 3500);
  }

  /* -------------------- Konfeti Efekti -------------------- */

  function launchConfetti(durationMs) {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 7 + Math.random() * 6,
      h: 10 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 4,
      vy: 2.8 + Math.random() * 4.2,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.22,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    const endAt = Date.now() + (durationMs || 2800);

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y < canvas.height + 20) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (Date.now() < endAt && alive) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(frame);
  }

  /* -------------------- Tema & Ses Butonları -------------------- */

  function syncTopbarButtons() {
    const isLight = document.body.classList.contains("light-theme");
    els.btnTheme.textContent = isLight ? "🌙" : "☀️";
    els.btnSfx.textContent = AudioFX.isSfxEnabled() ? "🔊" : "🔇";
    els.btnSfx.classList.toggle("active", AudioFX.isSfxEnabled());
    els.btnVoice.textContent = AudioFX.isVoiceEnabled() ? "🗣️" : "🤫";
    els.btnVoice.classList.toggle("active", AudioFX.isVoiceEnabled());
  }

  function initThemeAndAudio() {
    if (localStorage.getItem(THEME_KEY) === "light") {
      document.body.classList.add("light-theme");
    }
    syncTopbarButtons();

    els.btnTheme.addEventListener("click", () => {
      const isLight = document.body.classList.toggle("light-theme");
      localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
      syncTopbarButtons();
    });

    els.btnSfx.addEventListener("click", () => {
      AudioFX.setSfxEnabled(!AudioFX.isSfxEnabled());
      syncTopbarButtons();
      showToast(AudioFX.isSfxEnabled() ? "Ses efektleri açıldı" : "Ses efektleri kapatıldı");
    });

    els.btnVoice.addEventListener("click", () => {
      AudioFX.setVoiceEnabled(!AudioFX.isVoiceEnabled());
      syncTopbarButtons();
      showToast(AudioFX.isVoiceEnabled() ? "Türkçe sesli sayı okuma açıldı" : "Sesli okuma kapatıldı");
    });
  }

  /* -------------------- Renk Seçici & Sekmeler -------------------- */

  function initColorPicker() {
    els.colorPicker.innerHTML = "";
    const activeTheme = getThemeMeta(state.selectedColor);
    if (els.selectedColorName) {
      els.selectedColorName.textContent = activeTheme.label;
      els.selectedColorName.style.color = activeTheme.bg;
    }
    Engine.CARD_THEMES.forEach((theme) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "color-dot" + (theme.id === state.selectedColor ? " selected" : "");
      btn.style.background = `linear-gradient(135deg, ${theme.bg}, ${theme.bg2 || theme.bg})`;
      btn.title = theme.label;
      btn.setAttribute("aria-label", theme.label);
      btn.addEventListener("click", () => {
        state.selectedColor = theme.id;
        Array.from(els.colorPicker.children).forEach((c) => c.classList.remove("selected"));
        btn.classList.add("selected");
        if (els.selectedColorName) {
          els.selectedColorName.textContent = theme.label;
          els.selectedColorName.style.color = theme.bg;
        }
      });
      els.colorPicker.appendChild(btn);
    });
  }

  function setHomeTab(mode) {
    const isJoin = mode === "join";
    els.tabJoin.classList.toggle("active", isJoin);
    els.tabCreate.classList.toggle("active", !isJoin);
    els.tabJoin.setAttribute("aria-selected", String(isJoin));
    els.tabCreate.setAttribute("aria-selected", String(!isJoin));
    els.panelJoin.classList.toggle("hidden", !isJoin);
    els.panelCreate.classList.toggle("hidden", isJoin);
    els.homeError.textContent = "";
  }

  /* -------------------- 1-90 Pano -------------------- */

  function initBoardGrid() {
    els.boardGrid.innerHTML = "";
    for (let n = 1; n <= 90; n++) {
      const cell = document.createElement("div");
      cell.className = "board-cell";
      cell.dataset.num = String(n);
      cell.textContent = String(n);
      els.boardGrid.appendChild(cell);
    }
  }

  function renderBoardGrid() {
    if (!state.room) return;
    const drawn = state.room.drawn_numbers || [];
    const latest = state.room.current_number;
    const key = `${drawn.length}:${latest}:${state.room.settings?.bagCycle || 1}`;
    if (key === state.lastBoardRenderKey) return;
    state.lastBoardRenderKey = key;

    const drawnSet = new Set(drawn);
    Array.from(els.boardGrid.children).forEach((cell) => {
      const n = Number(cell.dataset.num);
      cell.classList.toggle("drawn", drawnSet.has(n));
      cell.classList.toggle("latest", n === latest);
    });
  }

  /* -------------------- Oda & Oyun Render -------------------- */

  function renderAll() {
    if (!state.room || !state.player) return;

    const room = state.room;
    const me = state.player;
    const host = isHost();
    const settings = room.settings || {};

    // Üst şerit (Davet linki ve WhatsApp yalnızca oda kurucusunda görünür)
    els.topbarRoomGroup.classList.remove("hidden");
    els.playerCapChip.classList.remove("hidden");
    els.btnOpenRoomChat.classList.remove("hidden");
    els.btnLeaveRoom.classList.remove("hidden");
    els.roomCodeText.textContent = room.code;
    const maxP = Number(settings.maxPlayers || 0);
    els.playerCapText.textContent = maxP > 0 ? `${state.players.length}/${maxP}` : `${state.players.length}`;
    els.roundChip.textContent = `Tur ${room.round_number || 1}`;
    els.lockChip.classList.toggle("hidden", !room.room_password);
    els.btnCopyLink.classList.toggle("hidden", !host);
    els.btnShareWhatsApp.classList.toggle("hidden", !host);

    // Kart teması
    const theme = getThemeMeta(me.avatar_color);
    els.tombalaCardFrame.style.setProperty("--card-theme", theme.bg);
    els.tombalaCardFrame.style.setProperty("--card-theme-2", theme.bg2 || theme.bg);

    // Lobi vs Oyun görünümü
    const inLobby = room.status === "lobby";
    const isFinished = room.status === "finished";
    const isPlaying = room.status === "playing";
    els.lobbyPanel.classList.toggle("hidden", !inLobby);
    els.drawPanel.classList.toggle("hidden", inLobby);
    els.rotateHintBanner.classList.toggle("hidden", !isPlaying || state.rotateHintDismissed || state.forceLandscape);
    if (inLobby) {
      els.celebrationBanner.classList.add("hidden");
      els.summaryModal.classList.add("hidden");
      state.summaryShownForRound = null;
      if (state.forceLandscape) exitLandscapeMode();
    } else if (isPlaying && !state.userDisabledLandscape && isPortraitMobile() && !state.forceLandscape) {
      // Oyun aktifse ve telefon dikeydeyse otomatik 90° sağa döndür
      applyForceLandscape(true);
    }
    syncLandscapeButton();

    if (inLobby) {
      stopAutoDraw();
      els.lobbyStatusText.textContent = `${state.players.length} oyuncu odada`;
      els.hostSettingsBox.classList.toggle("hidden", !host);
      els.guestLobbyNote.classList.toggle("hidden", host);

      if (host) {
        els.selDrawMode.value = settings.drawMode || "manual";
        els.selAutoInterval.value = String(settings.autoIntervalSec || 5);
        els.chkHostPlays.checked = settings.hostPlays !== false;
        els.chkAutoHint.checked = Boolean(settings.autoMarkHint);
        els.chkAllowCardSwap.checked = settings.allowCardSwap !== false;
        els.selMaxPlayers.value = String(Number(settings.maxPlayers || 0));
      } else {
        const ready = Boolean(me.is_ready);
        els.btnReadyToggle.textContent = ready ? "✅ Hazırım (İptal Et)" : "☐ Hazırım Olarak İşaretle";
        els.btnReadyToggle.classList.toggle("btn-ok", ready);
        els.btnReadyToggle.classList.toggle("btn-secondary", !ready);
      }
    } else {
      // Çekiliş alanı
      const drawn = room.drawn_numbers || [];
      const latest = room.current_number;
      const bagCycle = Number(settings.bagCycle || 1);
      const isPaused = Boolean(settings.isPaused);
      els.currentBall.textContent = latest ? String(latest) : "—";

      if (isFinished) {
        stopAutoDraw();
        els.drawHeadline.textContent = room.claims?.tombala
          ? `🏆 Tombala: ${room.claims.tombala.player_name}`
          : "Oyun tamamlandı";
        if (state.summaryShownForRound !== room.round_number) {
          state.summaryShownForRound = room.round_number;
          bumpStats({ games: 1 });
          openSummaryModal();
        }
      } else if (isPaused) {
        stopAutoDraw();
        els.drawHeadline.textContent = "⏸ Oyun Duraklatıldı";
      } else {
        els.drawHeadline.textContent = latest ? `Aktif Sayı: ${latest}` : "İlk sayı bekleniyor...";
      }
      els.drawSubline.textContent =
        bagCycle > 1
          ? `Toplam: ${drawn.length} / 90 • ${bagCycle}. Torba`
          : `Toplam: ${drawn.length} / 90`;

      // Kalan Süre kutusu
      if (isFinished) {
        els.countdownClock.textContent = "BİTTİ";
        els.countdownSub.textContent = "Tur tamamlandı";
      } else if (isPaused) {
        els.countdownClock.textContent = "DURDU";
        els.countdownSub.textContent = "Oyun duraklatıldı";
      } else if (settings.drawMode === "auto") {
        const sec = state.countdownLeft > 0 ? state.countdownLeft : Number(settings.autoIntervalSec || 5);
        els.countdownClock.textContent = `00:${String(sec).padStart(2, "0")}`;
        els.countdownSub.textContent = state.autoRunning ? "Otomatik çekiliş" : "Oto hazır";
      } else {
        els.countdownClock.textContent = "MANUEL";
        els.countdownSub.textContent = "Kurucu çeker";
      }

      // Son 5 çekilen sayı (fotoğraftaki gibi soldaki kutuda, son sayı parlar)
      els.recentBalls.innerHTML = "";
      const recent = drawn.slice(-5);
      recent.forEach((n, idx) => {
        const b = document.createElement("span");
        b.className = "mini-ball" + (idx === recent.length - 1 ? " latest-mini" : "");
        b.textContent = String(n);
        els.recentBalls.appendChild(b);
      });

      // Host kontrolleri
      els.hostGameControls.classList.toggle("hidden", !host);
      if (host) {
        els.btnDrawNext.classList.toggle("hidden", isFinished);
        els.btnDrawNext.disabled = state.drawingBusy || isFinished || isPaused;

        const autoMode = settings.drawMode === "auto" && !isFinished && !isPaused;
        els.btnToggleAuto.classList.toggle("hidden", !autoMode);
        els.btnToggleAuto.textContent = state.autoRunning ? "⏸ Oto Durdur" : "▶ Oto Başlat";

        els.btnPauseGame.classList.toggle("hidden", isFinished);
        els.btnPauseGame.textContent = isPaused ? "▶ Devam Et" : "⏸ Duraklat";

        els.btnNewRound.classList.toggle("hidden", !isFinished);
      }
    }

    // İzleyici mi?
    const spectator = Boolean(me.is_spectator);
    const canSwap = inLobby && settings.allowCardSwap !== false;
    els.spectatorNote.classList.toggle("hidden", !spectator);
    els.cardArea.classList.toggle("hidden", spectator);
    els.btnSwapCard.classList.toggle("hidden", spectator || !canSwap);

    if (!spectator) {
      renderPlayerCard();
    }

    renderPlayersList();
    renderBoardGrid();
  }

  function openSummaryModal() {
    if (!state.room) return;
    const claims = state.room.claims || {};
    els.summaryWinners.innerHTML = "";

    const rows = [
      { label: "🏆 Tombala", claim: claims.tombala, gold: true },
      { label: "🥈 2. Çinko", claim: claims.cinko2, gold: false },
      { label: "🥉 1. Çinko", claim: claims.cinko1, gold: false },
    ];

    rows.forEach((item) => {
      const div = document.createElement("div");
      div.className = "summary-winner-row" + (item.gold ? " gold" : "");
      const left = document.createElement("span");
      left.textContent = item.label;
      const right = document.createElement("span");
      right.textContent = item.claim ? item.claim.player_name : "—";
      div.appendChild(left);
      div.appendChild(right);
      els.summaryWinners.appendChild(div);
    });

    // Kazananın avatarı, adı ve gerçek 3x9 Tombala Kartını göster
    const winnerId = claims.tombala?.player_id;
    const winnerPlayer = winnerId ? (state.players || []).find((p) => p.id === winnerId) : null;
    if (winnerPlayer) {
      els.summaryWinnerHero.classList.remove("hidden");
      els.summaryWinnerHero.innerHTML = "";
      const av = document.createElement("div");
      av.className = "avatar";
      av.style.background = getThemeMeta(winnerPlayer.avatar_color).bg;
      av.textContent = (winnerPlayer.name || "?").trim().charAt(0).toUpperCase();
      const txt = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `🏆 ${winnerPlayer.name} — TOMBALA!`;
      const sub = document.createElement("span");
      sub.textContent = `Tur ${state.room.round_number || 1} Şampiyonu • 15 / 15`;
      txt.appendChild(strong);
      txt.appendChild(sub);
      els.summaryWinnerHero.appendChild(av);
      els.summaryWinnerHero.appendChild(txt);
    } else {
      els.summaryWinnerHero.classList.add("hidden");
    }

    if (winnerPlayer && Array.isArray(winnerPlayer.card)) {
      els.summaryWinnerCardWrap.classList.remove("hidden");
      els.summaryWinnerCardGrid.innerHTML = "";
      const wMarked = new Set(winnerPlayer.marked || []);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 9; c++) {
          const val = winnerPlayer.card[r][c];
          const cell = document.createElement("div");
          cell.className = "mini-w-cell" + (val !== null ? " hit" : "");
          cell.textContent = val !== null ? String(val) : "";
          els.summaryWinnerCardGrid.appendChild(cell);
        }
      }
    } else {
      els.summaryWinnerCardWrap.classList.add("hidden");
    }

    els.summaryStandings.innerHTML = "";
    const sorted = (state.players || [])
      .filter((p) => !p.is_spectator)
      .slice()
      .sort((a, b) => (b.marked?.length || 0) - (a.marked?.length || 0));

    sorted.forEach((p) => {
      const row = document.createElement("div");
      row.className = "summary-winner-row";
      const left = document.createElement("span");
      left.textContent = p.name;
      const right = document.createElement("span");
      right.textContent = `${(p.marked || []).length} / 15 taş`;
      row.appendChild(left);
      row.appendChild(right);
      els.summaryStandings.appendChild(row);
    });

    els.btnSummaryNewRound.classList.toggle("hidden", !isHost());
    els.summaryModal.classList.remove("hidden");
  }

  function renderPlayerCard() {
    const room = state.room;
    const me = state.player;
    const markedSet = new Set(me.marked || []);
    const showHint = Boolean(room.settings?.autoMarkHint);
    const activeNum = room.current_number;
    const bagCycle = Number(room.settings?.bagCycle || 1);

    const progress = Engine.evaluateCardProgress(
      me.card,
      room.drawn_numbers || [],
      me.marked || [],
      room.claims || {},
      bagCycle
    );

    els.cardStats.textContent =
      room.status === "lobby"
        ? "Sadece o an çekilen aktif sayıyı işaretleyebilirsin"
        : `${progress.validMarkedCount}/15 yerleşti • ${progress.remainingCount} kaldı`;

    const cardRenderKey = [
      room.status,
      Boolean(room.settings?.isPaused),
      activeNum,
      showHint,
      bagCycle,
      (me.marked || []).join(","),
      JSON.stringify(me.card),
      JSON.stringify(room.claims || {}),
      state.claimingBusy,
    ].join("|");
    if (cardRenderKey === state.lastCardRenderKey) return;
    state.lastCardRenderKey = cardRenderKey;

    els.tombalaGrid.innerHTML = "";

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 9; c++) {
        const val = me.card[r][c];
        const btn = document.createElement("button");
        btn.type = "button";

        if (val === null) {
          btn.className = "t-cell empty";
          btn.disabled = true;
          btn.setAttribute("aria-hidden", "true");
        } else {
          const isMarked = markedSet.has(val);
          const isCurrent = room.status === "playing" && val === activeNum;
          btn.className = "t-cell num";
          if (isMarked) btn.classList.add("marked");
          if (showHint && isCurrent && !isMarked) btn.classList.add("hint");

          const span = document.createElement("span");
          span.textContent = String(val);
          btn.appendChild(span);

          btn.setAttribute("aria-label", `Sayı ${val}${isMarked ? " işaretli" : ""}`);
          btn.addEventListener("click", () => handleCellClick(val));
        }

        els.tombalaGrid.appendChild(btn);
      }
    }

    const playing = room.status === "playing" && !room.settings?.isPaused;
    const claims = room.claims || {};

    updateClaimButton(els.btnClaimCinko1, "1. Çinko!", Boolean(claims.cinko1), playing && progress.canClaimCinko1, false);
    updateClaimButton(els.btnClaimCinko2, "2. Çinko!", Boolean(claims.cinko2), playing && progress.canClaimCinko2, false);
    updateClaimButton(els.btnClaimTombala, "🏆 TOMBALA!", Boolean(claims.tombala), playing && progress.canClaimTombala, true);
  }

  function updateClaimButton(btn, label, alreadyWon, canClaim, isTombala) {
    btn.textContent = alreadyWon ? `✓ ${label.replace("!", "")}` : label;
    btn.disabled = !canClaim || state.claimingBusy;
    btn.classList.toggle("ready", canClaim);
    btn.classList.toggle("tombala-ready", canClaim && isTombala);
  }

  function renderPlayersList() {
    const claims = state.room?.claims || {};
    const tombalaWinnerId = claims.tombala?.player_id || null;
    const cinko2WinnerId = claims.cinko2?.player_id || null;
    const cinko1WinnerId = claims.cinko1?.player_id || null;

    const players = (state.players || []).slice().sort((a, b) => {
      if (a.id === tombalaWinnerId) return -1;
      if (b.id === tombalaWinnerId) return 1;
      const aCount = a.is_spectator ? -1 : (Array.isArray(a.marked) ? a.marked.length : 0);
      const bCount = b.is_spectator ? -1 : (Array.isArray(b.marked) ? b.marked.length : 0);
      if (bCount !== aCount) return bCount - aCount;
      return (b.score_tombala || 0) - (a.score_tombala || 0);
    });

    els.playerCountChip.textContent = `${players.length} kişi`;
    els.playerList.innerHTML = "";

    players.forEach((p) => {
      const row = document.createElement("div");
      row.className = "player-row" + (state.player && p.id === state.player.id ? " me" : "");

      const left = document.createElement("div");
      left.className = "player-left";

      const av = document.createElement("div");
      av.className = "avatar";
      av.style.background = getThemeMeta(p.avatar_color).bg;
      av.textContent = (p.name || "?").trim().charAt(0).toUpperCase();

      const info = document.createElement("div");
      info.style.minWidth = "0";

      const nameEl = document.createElement("div");
      nameEl.className = "player-name";
      const lastSeenMs = p.last_seen_at ? Date.now() - new Date(p.last_seen_at).getTime() : 999999;
      const pDot = document.createElement("span");
      pDot.className = "presence-dot" + (lastSeenMs < 75000 ? " active" : "");
      pDot.title = lastSeenMs < 75000 ? "Çevrimiçi" : "Uzakta";
      const nameSpan = document.createElement("span");
      nameSpan.textContent = p.name + (state.player && p.id === state.player.id ? " (Sen)" : "");
      nameEl.appendChild(pDot);
      nameEl.appendChild(nameSpan);

      const subEl = document.createElement("div");
      subEl.className = "player-sub";
      const totalTombala = p.score_tombala || 0;
      const totalCinko = (p.score_cinko1 || 0) + (p.score_cinko2 || 0);
      if (p.is_spectator) {
        subEl.textContent = "Çekilişçi";
      } else if (totalTombala > 0 || totalCinko > 0) {
        subEl.textContent = `🏆 ${totalTombala} Tombala • ${totalCinko} Çinko`;
      } else {
        subEl.textContent = p.is_host ? "Oda Kurucu" : "Oyuncu";
      }

      info.appendChild(nameEl);
      info.appendChild(subEl);
      left.appendChild(av);
      left.appendChild(info);

      const badges = document.createElement("div");
      badges.className = "player-badges";

      if (p.id === tombalaWinnerId) {
        const t = document.createElement("span");
        t.className = "pill pill-tombala";
        t.textContent = "🏆 Tombala";
        badges.appendChild(t);
      } else if (p.id === cinko2WinnerId) {
        const c2 = document.createElement("span");
        c2.className = "pill pill-win";
        c2.textContent = "2. Çinko";
        badges.appendChild(c2);
      } else if (p.id === cinko1WinnerId) {
        const c1 = document.createElement("span");
        c1.className = "pill pill-win";
        c1.textContent = "1. Çinko";
        badges.appendChild(c1);
      }

      if (!p.is_spectator) {
        if (state.room?.status === "lobby") {
          const rBadge = document.createElement("span");
          rBadge.className = "pill" + (p.is_ready || p.is_host ? " pill-ready" : "");
          rBadge.textContent = p.is_ready || p.is_host ? "✓ Hazır" : "Bekliyor";
          badges.appendChild(rBadge);
        } else {
          const placed = Array.isArray(p.marked) ? p.marked.length : 0;
          const cnt = document.createElement("span");
          cnt.className = "pill pill-count";
          cnt.textContent = `${placed}/15`;
          cnt.title = `${placed} taş yerleştirdi`;
          badges.appendChild(cnt);
        }
      } else if (p.is_host) {
        const h = document.createElement("span");
        h.className = "pill pill-host";
        h.textContent = "Kurucu";
        badges.appendChild(h);
      }

      // Host diğer oyuncuları çıkarabilir
      if (isHost() && state.player && p.id !== state.player.id) {
        const kickBtn = document.createElement("button");
        kickBtn.type = "button";
        kickBtn.className = "kick-btn";
        kickBtn.title = `${p.name} oyuncusunu odadan çıkar`;
        kickBtn.textContent = "✕";
        kickBtn.addEventListener("click", async () => {
          if (!confirm(`${p.name} odadan çıkarılsın mı?`)) return;
          try {
            await RT.kickPlayer(state.room.code, p.id, p.name, state.player.name);
            showToast(`${p.name} odadan çıkarıldı.`);
          } catch (_) {}
        });
        badges.appendChild(kickBtn);
      }

      row.appendChild(left);
      row.appendChild(badges);
      els.playerList.appendChild(row);
    });
  }

  function renderChatIntoContainer(container) {
    if (!container) return;
    container.innerHTML = "";
    if (!state.messages || state.messages.length === 0) {
      const empty = document.createElement("div");
      empty.className = "chat-empty";
      empty.textContent = "Henüz mesaj yok. İlk mesajı sen gönder!";
      container.appendChild(empty);
      return;
    }

    state.messages.forEach((m) => {
      const wrap = document.createElement("div");
      wrap.className = "chat-msg" + (state.player && m.player_id === state.player.id ? " mine" : "");

      const head = document.createElement("div");
      head.className = "chat-msg-head";
      const author = document.createElement("span");
      author.style.color = getThemeMeta(m.avatar_color).bg;
      author.textContent = m.player_name;
      const time = document.createElement("span");
      time.className = "chat-msg-time";
      const d = m.created_at ? new Date(m.created_at) : new Date();
      time.textContent = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

      head.appendChild(author);
      head.appendChild(time);

      const body = document.createElement("div");
      body.className = "chat-msg-body";
      body.textContent = m.body;

      wrap.appendChild(head);
      wrap.appendChild(body);
      container.appendChild(wrap);
    });

    container.scrollTop = container.scrollHeight;
  }

  function renderChatMessages() {
    renderChatIntoContainer(els.chatMessages);
    renderChatIntoContainer(els.inlineChatMessages);
  }

  function syncChatUnreadBadge() {
    const hasUnread = !state.chatVisible && state.unreadChatCount > 0;
    els.chatUnreadBadge.classList.toggle("hidden", !hasUnread);
    els.chatUnreadBadge.textContent = String(state.unreadChatCount);
  }

  function renderLobbyChatMessages() {
    els.lobbyChatMessages.innerHTML = "";
    if (!state.lobbyMessages || state.lobbyMessages.length === 0) {
      const empty = document.createElement("div");
      empty.className = "chat-empty";
      empty.textContent = "Genel lobide henüz mesaj yok. İlk mesajı sen yaz veya oda kodunu paylaş!";
      els.lobbyChatMessages.appendChild(empty);
      return;
    }

    const myName = RT.sanitizeName(els.inputPlayerName.value);

    state.lobbyMessages.forEach((m) => {
      const wrap = document.createElement("div");
      wrap.className = "chat-msg" + (myName && m.player_name === myName ? " mine" : "");

      const head = document.createElement("div");
      head.className = "chat-msg-head";
      const author = document.createElement("span");
      author.style.color = getThemeMeta(m.avatar_color).bg;
      author.textContent = m.player_name;
      const time = document.createElement("span");
      time.className = "chat-msg-time";
      const d = m.created_at ? new Date(m.created_at) : new Date();
      time.textContent = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

      head.appendChild(author);
      head.appendChild(time);

      const body = document.createElement("div");
      body.className = "chat-msg-body";
      body.textContent = m.body;

      wrap.appendChild(head);
      wrap.appendChild(body);

      // Mesajda 6 haneli oda kodu varsa tek tıkla katılım butonu ekle
      const codeMatch = String(m.body || "").match(/\b(\d{6})\b/);
      if (codeMatch) {
        const foundCode = codeMatch[1];
        const joinBtn = document.createElement("button");
        joinBtn.type = "button";
        joinBtn.className = "react-chip";
        joinBtn.style.marginTop = "4px";
        joinBtn.style.alignSelf = "flex-start";
        joinBtn.textContent = `🎯 ${foundCode} Odasına Katıl`;
        joinBtn.addEventListener("click", () => {
          setHomeTab("join");
          els.inputRoomCode.value = foundCode;
          if (RT.sanitizeName(els.inputPlayerName.value)) {
            els.btnJoinRoom.click();
          } else {
            els.inputPlayerName.focus();
            showToast(`Oda ${foundCode} seçildi! Adını yazıp katılabilirsin.`);
          }
        });
        wrap.appendChild(joinBtn);
      }

      els.lobbyChatMessages.appendChild(wrap);
    });

    els.lobbyChatMessages.scrollTop = els.lobbyChatMessages.scrollHeight;
  }

  async function handleSendLobbyChat(rawText) {
    const text = String(rawText ?? els.inputLobbyChatMsg.value).trim();
    if (!text) return;
    const playerName = RT.sanitizeName(els.inputPlayerName.value);
    if (!playerName) {
      els.homeError.textContent = "Genel lobiye yazmak için önce yukarıya oyuncu adını gir.";
      els.inputPlayerName.focus();
      return;
    }
    els.homeError.textContent = "";

    const now = Date.now();
    if (now - state.lastLobbyChatSentAt < 700) return;
    state.lastLobbyChatSentAt = now;

    if (rawText === undefined) {
      els.inputLobbyChatMsg.value = "";
    }

    try {
      const sent = await RT.sendLobbyMessage({
        playerName,
        avatarColor: state.selectedColor,
        body: text,
      });
      if (sent && !state.lobbyMessages.some((m) => m.id === sent.id)) {
        state.lobbyMessages.push(sent);
        renderLobbyChatMessages();
      }
    } catch (err) {
      showToast(err.message || "Mesaj gönderilemedi.", "err");
    }
  }

  /* -------------------- Olay Tepkileri (Ses & Kutlama) -------------------- */

  function handleRoomUpdateFromServer(newRoom) {
    const prevNumber = state.room ? state.room.current_number : null;
    state.room = newRoom;

    // Yeni sayı çekildiyse dönen top animasyonu + titreşim + ses + sesli okuma
    if (newRoom.current_number && newRoom.current_number !== prevNumber) {
      els.currentBall.classList.remove("pop");
      void els.currentBall.offsetWidth;
      els.currentBall.classList.add("pop");
      if (navigator.vibrate) {
        try { navigator.vibrate(30); } catch (_) {}
      }
      AudioFX.playDraw();
      if (state.lastSpokenNumber !== newRoom.current_number) {
        state.lastSpokenNumber = newRoom.current_number;
        AudioFX.speakNumber(newRoom.current_number);
      }
    }

    // Ödül veya yeni tur olay bildirimi
    const ev = newRoom.last_event;
    if (ev && ev.at && ev.at !== state.lastEventKey) {
      state.lastEventKey = ev.at;
      if (ev.type === "prize_claimed") {
        const prizeNames = {
          cinko1: "1. ÇİNKO",
          cinko2: "2. ÇİNKO",
          tombala: "TOMBALA",
        };
        const label = prizeNames[ev.prize] || "ÖDÜL";
        const msg = `🎉 ${ev.actor} — ${label} Yaptı!`;
        showCelebrationBanner(msg, ev.prize === "tombala" ? 4500 : 3200);

        if (ev.prize === "tombala") {
          if (state.player && ev.player_id === state.player.id) bumpStats({ tombala: 1 });
          if (navigator.vibrate) {
            try { navigator.vibrate([70, 40, 120]); } catch (_) {}
          }
          AudioFX.playTombala();
          AudioFX.speakText(`Tombala! Tebrikler ${ev.actor}`);
          launchConfetti(4000);
        } else {
          if (state.player && ev.player_id === state.player.id) bumpStats({ cinko: 1 });
          AudioFX.playCinko();
          AudioFX.speakText(`${label}! Tebrikler ${ev.actor}`);
          launchConfetti(2000);
        }
      } else if (ev.type === "player_kicked") {
        if (state.player && ev.target_id === state.player.id) {
          forceExitToHome("Oda kurucusu tarafından odadan çıkarıldın.");
          return;
        }
      } else if (ev.type === "game_paused") {
        showToast("⏸ Oyun oda kurucusu tarafından duraklatıldı.");
      } else if (ev.type === "game_resumed") {
        showToast("▶ Oyun devam ediyor!", "ok");
      } else if (ev.type === "bag_refilled") {
        showToast(`🔄 90 taş tamamlandı — kaçırılan sayılar için torba yeniden karıldı (${ev.cycle}. Döngü)!`, "ok");
      } else if (ev.type === "new_round") {
        els.celebrationBanner.classList.add("hidden");
        els.summaryModal.classList.add("hidden");
        state.summaryShownForRound = null;
        state.lastSpokenNumber = null;
        showToast(`Tur ${ev.round} başladı! Yeni kartlar dağıtıldı.`, "ok");
      } else if (ev.type === "game_started") {
        els.celebrationBanner.classList.add("hidden");
        state.userDisabledLandscape = false;
        enterLandscapeMode();
        showToast("Oyun başladı! Bol şans 🍀", "ok");
      }
    }

    renderAll();
  }

  function handlePlayersUpdateFromServer(players) {
    state.players = players;
    if (state.player) {
      const updatedMe = players.find((p) => p.id === state.player.id);
      if (updatedMe) {
        // Oyun aktifken ve aynı karttayken başka bir güncelleme yerel işaretleri geçici olarak ezmesin
        const sameCard = JSON.stringify(updatedMe.card) === JSON.stringify(state.player.card);
        if (sameCard && state.room && state.room.status === "playing") {
          const mergedMarked = Array.from(
            new Set([...(updatedMe.marked || []), ...(state.player.marked || [])])
          );
          state.player = { ...updatedMe, marked: mergedMarked };
        } else {
          state.player = updatedMe;
        }
      } else if (players.length > 0 && state.room) {
        // Oyuncu odadan çıkarıldıysa ana ekrana dön
        forceExitToHome("Odadan ayrıldın veya çıkarıldın.");
        return;
      }
    }
    renderAll();
  }

  function resetRoomUiState() {
    state.chatVisible = false;
    state.boardVisible = false;
    state.unreadChatCount = 0;
    state.messages = [];
    state.summaryShownForRound = null;
    state.userDisabledLandscape = false;
    state.rotateHintDismissed = false;
    state.lastBoardRenderKey = "";
    state.lastCardRenderKey = "";
    els.chatModal.classList.add("hidden");
    els.summaryModal.classList.add("hidden");
    els.celebrationBanner.classList.add("hidden");
    els.boardPanel.classList.add("hidden");
    syncChatUnreadBadge();
  }

  function startGlobalLobbyChat() {
    RT.fetchLobbyMessages()
      .then((msgs) => {
        state.lobbyMessages = msgs;
        renderLobbyChatMessages();
      })
      .catch(() => {});

    RT.subscribeToLobbyChat(
      (msg) => {
        if (!msg || state.lobbyMessages.some((m) => m.id === msg.id)) return;
        state.lobbyMessages.push(msg);
        if (state.lobbyMessages.length > 60) state.lobbyMessages.shift();
        renderLobbyChatMessages();
      },
      (allMsgs) => {
        if (!Array.isArray(allMsgs)) return;
        const prevLast = state.lobbyMessages[state.lobbyMessages.length - 1]?.id;
        const nextLast = allMsgs[allMsgs.length - 1]?.id;
        if (prevLast !== nextLast || state.lobbyMessages.length !== allMsgs.length) {
          state.lobbyMessages = allMsgs;
          renderLobbyChatMessages();
        }
      }
    );
  }

  function forceExitToHome(reason) {
    stopAutoDraw();
    if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
    RT.unsubscribe();
    clearSession();
    state.room = null;
    state.player = null;
    state.players = [];
    resetRoomUiState();
    exitLandscapeMode();
    const cleanUrl = new URL(window.location.href);
    cleanUrl.search = "";
    window.history.replaceState({}, "", cleanUrl.toString());
    els.roomView.classList.add("hidden");
    els.homeView.classList.remove("hidden");
    els.resumeBanner.classList.add("hidden");
    els.topbarRoomGroup.classList.add("hidden");
    els.playerCapChip.classList.add("hidden");
    els.btnOpenRoomChat.classList.add("hidden");
    els.btnLeaveRoom.classList.add("hidden");
    els.btnCopyLink.classList.add("hidden");
    els.btnShareWhatsApp.classList.add("hidden");
    startGlobalLobbyChat();
    if (reason) showToast(reason, "err");
  }

  /* -------------------- Kullanıcı Etkileşimleri -------------------- */

  async function handleCellClick(num) {
    if (!state.room || !state.player) return;
    if (state.room.status !== "playing" || state.room.settings?.isPaused) return;

    const currentMarked = Array.isArray(state.player.marked) ? state.player.marked.slice() : [];
    // Zaten işaretliyse değiştirme (yanlışlıkla silmeyi önle)
    if (currentMarked.includes(num)) return;

    // Yalnızca o an aktif olarak çekilen son sayı işaretlenebilir; geçmiş veya çekilmemişse sessizce yoksay (uyarı yok)
    if (num !== state.room.current_number) return;

    currentMarked.push(num);
    AudioFX.playMark();

    // İyimser güncelleme (anında tepki)
    state.player = { ...state.player, marked: currentMarked };
    renderPlayerCard();

    try {
      await RT.updatePlayerMarked(state.player.id, currentMarked);
    } catch (_) {}
  }

  async function handleSendChat(rawText, fromInline) {
    if (!state.room || !state.player) return;
    const sourceInput = fromInline ? els.inputInlineChat : els.inputChatMsg;
    const text = String(rawText ?? sourceInput.value).trim();
    if (!text) return;
    if (window.TombalaProfanity && window.TombalaProfanity.containsProfanity(text)) {
      showToast("Mesajında uygunsuz veya argo ifadeler bulunuyor, gönderilemedi.", "err");
      return;
    }
    const now = Date.now();
    if (now - state.lastChatSentAt < 700) return;
    state.lastChatSentAt = now;

    if (rawText === undefined) {
      sourceInput.value = "";
    }

    try {
      const sent = await RT.sendMessage({
        roomCode: state.room.code,
        player: state.player,
        body: text,
      });
      if (sent && !state.messages.some((m) => m.id === sent.id)) {
        state.messages.push(sent);
        renderChatMessages();
      }
    } catch (err) {
      if (err && err.message) showToast(err.message, "err");
    }
  }

  async function handleClaim(type) {
    if (!state.room || !state.player || state.claimingBusy) return;
    state.claimingBusy = true;
    renderPlayerCard();

    try {
      const res = await RT.claimPrize({
        roomCode: state.room.code,
        player: state.player,
        type,
      });
      if (!res.ok) {
        AudioFX.playError();
        showToast(res.reason || "Ödül doğrulanamadı.", "err");
      }
    } catch (err) {
      showToast(err.message || "Ödül bildirimi gönderilemedi.", "err");
    } finally {
      state.claimingBusy = false;
      renderPlayerCard();
    }
  }

  async function handleDrawNext() {
    if (!isHost() || !state.room || state.room.status !== "playing" || state.drawingBusy) return;
    state.drawingBusy = true;
    els.btnDrawNext.disabled = true;

    try {
      const updated = await RT.drawNumber(state.room.code);
      if (updated) {
        handleRoomUpdateFromServer(updated);
      }
    } catch (err) {
      showToast(err.message || "Sayı çekilemedi.", "err");
    } finally {
      state.drawingBusy = false;
      renderAll();
    }
  }

  function startAutoDraw() {
    stopAutoDraw();
    if (!isHost() || !state.room || state.room.status !== "playing") return;
    const sec = Math.max(2, Number(state.room.settings?.autoIntervalSec || 5));
    state.autoRunning = true;
    state.countdownLeft = sec;
    renderAll();
    handleDrawNext();
    state.countdownTimer = setInterval(() => {
      if (!state.room || state.room.status !== "playing" || !state.autoRunning) {
        stopAutoDraw();
        return;
      }
      state.countdownLeft = Math.max(1, state.countdownLeft - 1);
      els.countdownClock.textContent = `00:${String(state.countdownLeft).padStart(2, "0")}`;
    }, 1000);
    state.autoTimer = setInterval(() => {
      if (!state.room || state.room.status !== "playing") {
        stopAutoDraw();
        return;
      }
      state.countdownLeft = sec;
      handleDrawNext();
    }, sec * 1000);
  }

  function stopAutoDraw() {
    if (state.autoTimer) {
      clearInterval(state.autoTimer);
      state.autoTimer = null;
    }
    if (state.countdownTimer) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
    }
    state.autoRunning = false;
    state.countdownLeft = 0;
  }

  async function enterRoom(room, player) {
    RT.unsubscribeLobbyChat();
    resetRoomUiState();
    state.room = room;
    state.player = player;
    state.lastSpokenNumber = room.current_number || null;
    state.lastEventKey = room.last_event?.at || null;
    saveSession(room.code, player);

    // URL'yi oda kodu ile güncelle (yenilemede kolaylık)
    const nextUrl = getInviteUrl(room.code);
    window.history.replaceState({}, "", nextUrl);

    els.homeView.classList.add("hidden");
    els.roomView.classList.remove("hidden");

    // Önce mevcut oda ve kendi oyuncunla ekranı hemen çiz (000000 görünmesini önle)
    state.players = [player];
    renderAll();

    const [players, messages] = await Promise.all([
      RT.fetchPlayers(room.code),
      RT.fetchMessages(room.code).catch(() => []),
    ]);
    state.players = players;
    state.messages = messages;
    state.unreadChatCount = 0;
    renderAll();
    renderChatMessages();
    syncChatUnreadBadge();

    RT.subscribeToRoom(room.code, {
      onRoomUpdate: handleRoomUpdateFromServer,
      onPlayersUpdate: handlePlayersUpdateFromServer,
      onMessageReceived: (msg) => {
        if (!msg || state.messages.some((m) => m.id === msg.id)) return;
        state.messages.push(msg);
        if (state.messages.length > 80) state.messages.shift();
        renderChatMessages();
        if (!state.chatVisible && (!state.player || msg.player_id !== state.player.id)) {
          state.unreadChatCount += 1;
          syncChatUnreadBadge();
        }
      },
      onMessagesSync: (allMsgs) => {
        if (!Array.isArray(allMsgs)) return;
        const prevIds = new Set(state.messages.map((m) => m.id));
        const added = allMsgs.filter((m) => !prevIds.has(m.id));
        if (added.length > 0) {
          state.messages = allMsgs;
          renderChatMessages();
          if (!state.chatVisible) {
            const others = added.filter((m) => !state.player || m.player_id !== state.player.id);
            if (others.length > 0) {
              state.unreadChatCount += others.length;
              syncChatUnreadBadge();
            }
          }
        }
      },
      onStatusChange: (status) => {
        const online = status === "SUBSCRIBED";
        els.connDot.className = "dot " + (online ? "online" : status === "CHANNEL_ERROR" ? "offline" : "");
        els.connLabel.textContent = online ? "Canlı bağlı" : status === "CHANNEL_ERROR" ? "Yeniden bağlanıyor..." : "Bağlanıyor...";
      },
    });

    // Heartbeat
    if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = setInterval(() => {
      if (state.player) RT.touchPlayer(state.player.id).catch(() => {});
    }, 30000);
  }

  async function resyncCurrentRoom() {
    if (!state.room) return;
    try {
      const [freshRoom, freshPlayers, freshMsgs] = await Promise.all([
        RT.fetchRoom(state.room.code),
        RT.fetchPlayers(state.room.code),
        RT.fetchMessages(state.room.code).catch(() => null),
      ]);
      if (freshRoom) handleRoomUpdateFromServer(freshRoom);
      if (freshPlayers) handlePlayersUpdateFromServer(freshPlayers);
      if (Array.isArray(freshMsgs)) {
        state.messages = freshMsgs;
        renderChatMessages();
      }
    } catch (_) {}
  }

  /* -------------------- Olay Bağlantıları -------------------- */

  function bindEvents() {
    els.tabJoin.addEventListener("click", () => setHomeTab("join"));
    els.tabCreate.addEventListener("click", () => setHomeTab("create"));

    els.inputRoomCode.addEventListener("input", () => {
      els.inputRoomCode.value = RT.normalizeCode(els.inputRoomCode.value);
      els.joinPasswordWrap.classList.add("hidden");
      els.inputJoinPassword.value = "";
    });

    els.inputCreatePassword.addEventListener("input", () => {
      const hasPass = els.inputCreatePassword.value.trim().length > 0;
      els.chkCreatePublic.disabled = hasPass;
      if (hasPass) els.chkCreatePublic.checked = false;
    });

    const handleEnterSubmit = (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (els.tabJoin.classList.contains("active")) {
        els.btnJoinRoom.click();
      } else {
        els.btnCreateRoom.click();
      }
    };
    els.inputPlayerName.addEventListener("keydown", handleEnterSubmit);
    els.inputRoomCode.addEventListener("keydown", handleEnterSubmit);
    els.inputJoinPassword.addEventListener("keydown", handleEnterSubmit);
    els.inputCreatePassword.addEventListener("keydown", handleEnterSubmit);

    els.btnCreateRoom.addEventListener("click", async () => {
      els.homeError.textContent = "";
      els.btnCreateRoom.disabled = true;
      try {
        const { room, player } = await RT.createRoom({
          playerName: els.inputPlayerName.value,
          avatarColor: state.selectedColor,
          isPublic: els.chkCreatePublic.checked,
          roomPassword: els.inputCreatePassword.value,
          settings: { maxPlayers: Number(els.selCreateMaxPlayers.value || 0) },
        });
        await enterRoom(room, player);
        showToast(`Oda ${room.code} oluşturuldu!`, "ok");
      } catch (err) {
        els.homeError.textContent = err.message || "Oda oluşturulamadı.";
      } finally {
        els.btnCreateRoom.disabled = false;
      }
    });

    els.btnJoinRoom.addEventListener("click", async () => {
      els.homeError.textContent = "";
      els.btnJoinRoom.disabled = true;
      try {
        const saved = loadSession();
        const code = RT.normalizeCode(els.inputRoomCode.value);
        const existingId = saved && saved.roomCode === code ? saved.playerId : null;
        const { room, player, reconnected } = await RT.joinRoom({
          roomCode: code,
          playerName: els.inputPlayerName.value,
          avatarColor: state.selectedColor,
          existingPlayerId: existingId,
          password: els.inputJoinPassword.value,
        });
        els.joinPasswordWrap.classList.add("hidden");
        els.inputJoinPassword.value = "";
        await enterRoom(room, player);
        if (reconnected) {
          showToast("Kaldığın kartla odaya geri döndün!", "ok");
        } else if (room.status === "playing") {
          showToast("Oyun devam ediyor! Çekilen sayıları kartında işaretleyip katılabilirsin.", "ok");
        } else {
          showToast(`Oda ${room.code} katıldın!`, "ok");
        }
      } catch (err) {
        if (err && (err.code === "PASSWORD_REQUIRED" || err.code === "PASSWORD_INVALID")) {
          els.joinPasswordWrap.classList.remove("hidden");
          els.inputJoinPassword.focus();
        }
        els.homeError.textContent = err.message || "Odaya katılınamadı.";
      } finally {
        els.btnJoinRoom.disabled = false;
      }
    });

    els.btnQuickPlay.addEventListener("click", async () => {
      els.homeError.textContent = "";
      const name = RT.sanitizeName(els.inputPlayerName.value);
      if (!name) {
        els.homeError.textContent = "Hızlı oyun için önce oyuncu adını gir.";
        els.inputPlayerName.focus();
        return;
      }
      els.btnQuickPlay.disabled = true;
      try {
        const openRoom = await RT.findQuickPlayRoom();
        if (openRoom) {
          const { room, player } = await RT.joinRoom({
            roomCode: openRoom.code,
            playerName: name,
            avatarColor: state.selectedColor,
          });
          await enterRoom(room, player);
          showToast(`⚡ Açık oda ${room.code} bulundu, katıldın!`, "ok");
        } else {
          const { room, player } = await RT.createRoom({
            playerName: name,
            avatarColor: state.selectedColor,
            isPublic: true,
            settings: { maxPlayers: 8, isQuickMatch: true },
          });
          await enterRoom(room, player);
          showToast(`⚡ 8 kişilik Hızlı Eşleş lobisi (${room.code}) kuruldu — Lobi Lideri sensin!`, "ok");
        }
      } catch (err) {
        els.homeError.textContent = err.message || "Hızlı oyun başlatılamadı.";
      } finally {
        els.btnQuickPlay.disabled = false;
      }
    });

    els.btnResumeRoom.addEventListener("click", async () => {
      const saved = loadSession();
      if (!saved) return;
      els.btnResumeRoom.disabled = true;
      try {
        const { room, player } = await RT.joinRoom({
          roomCode: saved.roomCode,
          playerName: saved.name,
          avatarColor: saved.avatarColor,
          existingPlayerId: saved.playerId,
        });
        await enterRoom(room, player);
        showToast("Önceki odaya geri dönüldü!", "ok");
      } catch (err) {
        clearSession();
        els.resumeBanner.classList.add("hidden");
        showToast(err.message || "Önceki oda artık aktif değil.", "err");
      } finally {
        els.btnResumeRoom.disabled = false;
      }
    });

    // Paylaşım & Kopyalama
    els.btnCopyCode.addEventListener("click", async () => {
      if (!state.room) return;
      try {
        await navigator.clipboard.writeText(state.room.code);
        showToast(`Oda kodu kopyalandı: ${state.room.code}`, "ok");
      } catch (_) {
        showToast(`Oda kodu: ${state.room.code}`);
      }
    });

    els.btnCopyLink.addEventListener("click", async () => {
      if (!state.room) return;
      const link = getInviteUrl(state.room.code);
      try {
        await navigator.clipboard.writeText(link);
        showToast("Davet linki kopyalandı! Arkadaşlarına gönder.", "ok");
      } catch (_) {
        prompt("Davet linkini kopyala:", link);
      }
    });

    els.btnShareWhatsApp.addEventListener("click", () => {
      if (!state.room) return;
      const link = getInviteUrl(state.room.code);
      const text = `🎱 Canlı Tombala odama katıl! Oda Kodu: ${state.room.code}\n${link}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    });

    els.btnLeaveRoom.addEventListener("click", async () => {
      if (!confirm("Odadan çıkmak istediğine emin misin?")) return;
      const pid = state.player?.id;
      const rcode = state.room?.code;
      const wasHost = isHost();
      if (pid) RT.leaveRoom(pid, rcode, wasHost).catch(() => {});
      forceExitToHome();
      showToast("Odadan ayrıldın.");
    });

    // Host ayar değişiklikleri
    const pushSettings = async () => {
      if (!isHost() || !state.room) return;
      const nextSettings = {
        ...(state.room.settings || {}),
        drawMode: els.selDrawMode.value,
        autoIntervalSec: Number(els.selAutoInterval.value) || 5,
        hostPlays: els.chkHostPlays.checked,
        autoMarkHint: els.chkAutoHint.checked,
        allowCardSwap: els.chkAllowCardSwap.checked,
        maxPlayers: Number(els.selMaxPlayers.value || 0),
      };
      try {
        const updated = await RT.updateRoomSettings(state.room.code, nextSettings, state.player.id);
        state.room = updated;
        state.player = { ...state.player, is_spectator: !nextSettings.hostPlays };
        renderAll();
      } catch (_) {
        showToast("Ayarlar güncellenemedi.", "err");
      }
    };

    els.selDrawMode.addEventListener("change", pushSettings);
    els.selAutoInterval.addEventListener("change", pushSettings);
    els.chkHostPlays.addEventListener("change", pushSettings);
    els.chkAutoHint.addEventListener("change", pushSettings);
    els.chkAllowCardSwap.addEventListener("change", pushSettings);
    els.selMaxPlayers.addEventListener("change", pushSettings);

    els.btnStartGame.addEventListener("click", async () => {
      if (!isHost() || !state.room) return;
      const activePlayers = (state.players || []).filter((p) => !p.is_spectator);
      if (activePlayers.length === 0) {
        showToast("Oyunu başlatmak için en az 1 aktif oyuncu gerekli.", "err");
        return;
      }
      els.btnStartGame.disabled = true;
      state.userDisabledLandscape = false;
      enterLandscapeMode(true);
      try {
        const updated = await RT.startGame(state.room.code, state.player.name);
        handleRoomUpdateFromServer(updated);
        if (updated.settings?.drawMode === "auto") {
          startAutoDraw();
        }
      } catch (err) {
        showToast(err.message || "Oyun başlatılamadı.", "err");
      } finally {
        els.btnStartGame.disabled = false;
      }
    });

    els.btnDrawNext.addEventListener("click", handleDrawNext);

    els.btnToggleAuto.addEventListener("click", () => {
      if (state.autoRunning) {
        stopAutoDraw();
        renderAll();
      } else {
        startAutoDraw();
      }
    });

    els.btnNewRound.addEventListener("click", async () => {
      if (!isHost() || !state.room) return;
      els.btnNewRound.disabled = true;
      try {
        const updated = await RT.startNewRound(state.room.code, state.players, state.player.name);
        handleRoomUpdateFromServer(updated);
        const refreshedPlayers = await RT.fetchPlayers(state.room.code);
        handlePlayersUpdateFromServer(refreshedPlayers);
      } catch (err) {
        showToast(err.message || "Yeni tur başlatılamadı.", "err");
      } finally {
        els.btnNewRound.disabled = false;
      }
    });

    els.btnSwapCard.addEventListener("click", async () => {
      if (!state.room || !state.player || state.room.status !== "lobby") return;
      els.btnSwapCard.disabled = true;
      try {
        const updated = await RT.swapPlayerCard(state.player.id, state.room.code);
        state.player = updated;
        AudioFX.playMark();
        renderPlayerCard();
        showToast("Yeni tombala kartı verildi!", "ok");
      } catch (_) {
        showToast("Kart değiştirilemedi.", "err");
      } finally {
        els.btnSwapCard.disabled = false;
      }
    });

    els.btnReadyToggle.addEventListener("click", async () => {
      if (!state.player || !state.room || state.room.status !== "lobby") return;
      els.btnReadyToggle.disabled = true;
      try {
        const updated = await RT.togglePlayerReady(state.player.id, !state.player.is_ready);
        state.player = updated;
        renderAll();
      } catch (_) {}
      finally {
        els.btnReadyToggle.disabled = false;
      }
    });

    els.btnPauseGame.addEventListener("click", async () => {
      if (!isHost() || !state.room || state.room.status !== "playing") return;
      const nextPaused = !Boolean(state.room.settings?.isPaused);
      if (nextPaused) stopAutoDraw();
      try {
        const updated = await RT.togglePauseGame(state.room.code, nextPaused, state.player.name);
        if (updated) {
          handleRoomUpdateFromServer(updated);
          if (!nextPaused && updated.settings?.drawMode === "auto") {
            startAutoDraw();
          }
        }
      } catch (_) {}
    });

    els.btnClaimCinko1.addEventListener("click", () => handleClaim("cinko1"));
    els.btnClaimCinko2.addEventListener("click", () => handleClaim("cinko2"));
    els.btnClaimTombala.addEventListener("click", () => handleClaim("tombala"));

    els.btnToggleBoard.addEventListener("click", () => {
      state.boardVisible = !state.boardVisible;
      els.boardPanel.classList.toggle("hidden", !state.boardVisible);
    });

    els.btnCloseBoard.addEventListener("click", () => {
      state.boardVisible = false;
      els.boardPanel.classList.add("hidden");
    });

    const openChatModal = () => {
      state.chatVisible = true;
      els.chatModal.classList.remove("hidden");
      state.unreadChatCount = 0;
      syncChatUnreadBadge();
      renderChatMessages();
      els.inputChatMsg.focus();
    };

    els.btnOpenRoomChat.addEventListener("click", openChatModal);
    els.btnExpandChat.addEventListener("click", openChatModal);

    // CSS force-landscape modunda dikey klavyeyle rahat yazmak için inline inputa tıklanınca düz sohbet penceresini aç
    els.inputInlineChat.addEventListener("focus", () => {
      if (state.forceLandscape) {
        els.inputInlineChat.blur();
        openChatModal();
      }
    });

    els.btnSendInlineChat.addEventListener("click", () => handleSendChat(undefined, true));
    els.inputInlineChat.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSendChat(undefined, true);
      }
    });

    els.celebrationBanner.addEventListener("click", () => {
      if (state.celebrationTimer) clearTimeout(state.celebrationTimer);
      els.celebrationBanner.classList.add("hidden");
    });

    els.btnCloseChatModal.addEventListener("click", () => {
      state.chatVisible = false;
      els.chatModal.classList.add("hidden");
    });

    els.chatModal.addEventListener("click", (e) => {
      if (e.target === els.chatModal) {
        state.chatVisible = false;
        els.chatModal.classList.add("hidden");
      }
    });

    els.btnSendChat.addEventListener("click", () => handleSendChat());
    els.inputChatMsg.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSendChat();
      }
    });

    document.querySelectorAll(".react-chip:not(.lobby-react-chip)").forEach((chip) => {
      chip.addEventListener("click", () => {
        const msg = chip.getAttribute("data-msg");
        if (msg) handleSendChat(msg);
      });
    });

    els.btnSendLobbyChat.addEventListener("click", () => handleSendLobbyChat());
    els.inputLobbyChatMsg.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSendLobbyChat();
      }
    });

    document.querySelectorAll(".lobby-react-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const msg = chip.getAttribute("data-msg");
        if (msg) handleSendLobbyChat(msg);
      });
    });

    els.btnLandscape.addEventListener("click", () => {
      if (state.forceLandscape || state.nativeLandscape) {
        state.userDisabledLandscape = true;
        exitLandscapeMode();
      } else {
        state.userDisabledLandscape = false;
        enterLandscapeMode(true);
      }
    });

    window.addEventListener("resize", () => {
      if (state.forceLandscape) {
        if (window.innerWidth > window.innerHeight) {
          applyForceLandscape(false);
        } else {
          updateLandscapeViewportVars();
        }
      }
      syncLandscapeButton();
    });

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => {
        if (state.forceLandscape) updateLandscapeViewportVars();
      });
    }
    els.btnDismissRotate.addEventListener("click", () => {
      state.rotateHintDismissed = true;
      els.rotateHintBanner.classList.add("hidden");
    });

    els.btnCloseSummary.addEventListener("click", () => els.summaryModal.classList.add("hidden"));
    els.btnSummaryOk.addEventListener("click", () => els.summaryModal.classList.add("hidden"));
    els.btnSummaryNewRound.addEventListener("click", () => {
      els.summaryModal.classList.add("hidden");
      els.btnNewRound.click();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (state.chatVisible) {
        state.chatVisible = false;
        els.chatModal.classList.add("hidden");
      }
      if (!els.summaryModal.classList.contains("hidden")) {
        els.summaryModal.classList.add("hidden");
      }
    });

    // Sekme tekrar aktif olunca anında senkronize et
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && state.room) {
        resyncCurrentRoom();
      }
    });
  }

  /* -------------------- Başlatma -------------------- */

  function boot() {
    initThemeAndAudio();
    initColorPicker();
    initBoardGrid();
    bindEvents();

    const saved = loadSession();
    if (saved) {
      if (saved.name) els.inputPlayerName.value = saved.name;
      if (saved.avatarColor) {
        state.selectedColor = saved.avatarColor;
        initColorPicker();
      }
      if (saved.roomCode && saved.playerId) {
        els.resumeTitle.textContent = `Oda ${saved.roomCode} — ${saved.name}`;
        els.resumeSubtitle.textContent = "Kaldığın kartla oyuna geri dönebilirsin";
        els.resumeBanner.classList.remove("hidden");
      }
    }

    // URL'de ?oda=123456 varsa doğrudan katılma alanını doldur;
    // aynı oda için kayıtlı aktif oturum varsa otomatik odaya geri bağlan!
    const params = new URLSearchParams(window.location.search);
    const urlCode = RT.normalizeCode(params.get("oda"));
    if (urlCode.length === 6) {
      setHomeTab("join");
      els.inputRoomCode.value = urlCode;
      if (saved && saved.roomCode === urlCode && saved.playerId) {
        els.btnResumeRoom.click();
      } else if (!els.inputPlayerName.value) {
        els.inputPlayerName.focus();
      }
    }
    renderStatsBar();
    startGlobalLobbyChat();
  }

  boot();
})();
