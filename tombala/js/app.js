/**
 * Canlı Tombala — Ana Uygulama Kontrolcüsü
 */
(function () {
  "use strict";

  const SESSION_KEY = "tombala_session_v1";
  const THEME_KEY = "tombala_dark_theme";

  const Engine = window.TombalaEngine;
  const AudioFX = window.TombalaAudio;
  const RT = window.TombalaRealtime;

  const state = {
    room: null,
    player: null,
    players: [],
    selectedColor: "crimson",
    lastSpokenNumber: null,
    lastEventKey: null,
    autoTimer: null,
    autoRunning: false,
    heartbeatTimer: null,
    drawingBusy: false,
    claimingBusy: false,
    boardVisible: false,
  };

  // DOM elemanları
  const els = {
    homeView: document.getElementById("homeView"),
    roomView: document.getElementById("roomView"),
    resumeBanner: document.getElementById("resumeBanner"),
    resumeTitle: document.getElementById("resumeTitle"),
    resumeSubtitle: document.getElementById("resumeSubtitle"),
    btnResumeRoom: document.getElementById("btnResumeRoom"),
    inputPlayerName: document.getElementById("inputPlayerName"),
    selectedColorName: document.getElementById("selectedColorName"),
    colorPicker: document.getElementById("colorPicker"),
    tabJoin: document.getElementById("tabJoin"),
    tabCreate: document.getElementById("tabCreate"),
    panelJoin: document.getElementById("panelJoin"),
    panelCreate: document.getElementById("panelCreate"),
    inputRoomCode: document.getElementById("inputRoomCode"),
    btnJoinRoom: document.getElementById("btnJoinRoom"),
    btnCreateRoom: document.getElementById("btnCreateRoom"),
    homeError: document.getElementById("homeError"),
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
    celebrationBanner: document.getElementById("celebrationBanner"),
    lobbyPanel: document.getElementById("lobbyPanel"),
    lobbyStatusText: document.getElementById("lobbyStatusText"),
    hostSettingsBox: document.getElementById("hostSettingsBox"),
    guestLobbyNote: document.getElementById("guestLobbyNote"),
    selDrawMode: document.getElementById("selDrawMode"),
    selAutoInterval: document.getElementById("selAutoInterval"),
    chkHostPlays: document.getElementById("chkHostPlays"),
    chkAutoHint: document.getElementById("chkAutoHint"),
    chkAllowCardSwap: document.getElementById("chkAllowCardSwap"),
    btnStartGame: document.getElementById("btnStartGame"),
    drawPanel: document.getElementById("drawPanel"),
    currentBall: document.getElementById("currentBall"),
    drawHeadline: document.getElementById("drawHeadline"),
    drawSubline: document.getElementById("drawSubline"),
    recentBalls: document.getElementById("recentBalls"),
    hostGameControls: document.getElementById("hostGameControls"),
    btnDrawNext: document.getElementById("btnDrawNext"),
    btnToggleAuto: document.getElementById("btnToggleAuto"),
    btnNewRound: document.getElementById("btnNewRound"),
    prizeCinko1: document.getElementById("prizeCinko1"),
    prizeCinko2: document.getElementById("prizeCinko2"),
    prizeTombala: document.getElementById("prizeTombala"),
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
    btnToggleBoard: document.getElementById("btnToggleBoard"),
    boardGrid: document.getElementById("boardGrid"),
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
    const dark = document.body.classList.contains("dark");
    els.btnTheme.textContent = dark ? "☀️" : "🌙";
    els.btnSfx.textContent = AudioFX.isSfxEnabled() ? "🔊" : "🔇";
    els.btnSfx.classList.toggle("active", AudioFX.isSfxEnabled());
    els.btnVoice.textContent = AudioFX.isVoiceEnabled() ? "🗣️" : "🤫";
    els.btnVoice.classList.toggle("active", AudioFX.isVoiceEnabled());
  }

  function initThemeAndAudio() {
    if (localStorage.getItem(THEME_KEY) === "true") {
      document.body.classList.add("dark");
    }
    syncTopbarButtons();

    els.btnTheme.addEventListener("click", () => {
      const dark = document.body.classList.toggle("dark");
      localStorage.setItem(THEME_KEY, String(dark));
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
    const drawnSet = new Set(state.room.drawn_numbers || []);
    const latest = state.room.current_number;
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

    // Üst şerit
    els.btnCopyCode.textContent = room.code;
    els.roundChip.textContent = `Tur ${room.round_number || 1}`;

    // Kart teması
    const theme = getThemeMeta(me.avatar_color);
    els.tombalaCardFrame.style.setProperty("--card-theme", theme.bg);
    els.tombalaCardFrame.style.setProperty("--card-theme-2", theme.bg2 || theme.bg);

    // Lobi vs Oyun görünümü
    const inLobby = room.status === "lobby";
    const isFinished = room.status === "finished";
    els.lobbyPanel.classList.toggle("hidden", !inLobby);
    els.drawPanel.classList.toggle("hidden", inLobby);
    if (inLobby) {
      els.celebrationBanner.classList.add("hidden");
    }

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
      }
    } else {
      // Çekiliş alanı
      const drawn = room.drawn_numbers || [];
      const latest = room.current_number;
      els.currentBall.textContent = latest ? String(latest) : "—";

      if (isFinished) {
        stopAutoDraw();
        els.drawHeadline.textContent = room.claims?.tombala
          ? `🏆 Tombala: ${room.claims.tombala.player_name}`
          : "Tüm sayılar çekildi";
      } else {
        els.drawHeadline.textContent = latest ? `Çekilen Sayı: ${latest}` : "İlk sayı bekleniyor...";
      }
      els.drawSubline.textContent = `${drawn.length} / 90 taş çekildi`;

      // Son 6 sayı
      els.recentBalls.innerHTML = "";
      const recent = drawn.slice(-7, -1).reverse();
      recent.forEach((n) => {
        const b = document.createElement("span");
        b.className = "mini-ball";
        b.textContent = String(n);
        els.recentBalls.appendChild(b);
      });

      // Host kontrolleri
      els.hostGameControls.classList.toggle("hidden", !host);
      if (host) {
        els.btnDrawNext.classList.toggle("hidden", isFinished);
        els.btnDrawNext.disabled = state.drawingBusy || isFinished;

        const autoMode = settings.drawMode === "auto" && !isFinished;
        els.btnToggleAuto.classList.toggle("hidden", !autoMode);
        els.btnToggleAuto.textContent = state.autoRunning ? "⏸ Duraklat" : "▶ Oto Başlat";

        els.btnNewRound.classList.toggle("hidden", !isFinished);
      }

      // Ödül rozetleri
      renderPrizeSlot(els.prizeCinko1, "1. Çinko", room.claims?.cinko1);
      renderPrizeSlot(els.prizeCinko2, "2. Çinko", room.claims?.cinko2);
      renderPrizeSlot(els.prizeTombala, "Tombala", room.claims?.tombala);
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

  function renderPrizeSlot(slotEl, label, claim) {
    slotEl.classList.toggle("won", Boolean(claim));
    const titleEl = slotEl.querySelector(".prize-title");
    const winEl = slotEl.querySelector(".prize-winner");
    titleEl.textContent = label;
    winEl.textContent = claim ? `🎉 ${claim.player_name}` : "Henüz yok";
  }

  function renderPlayerCard() {
    const room = state.room;
    const me = state.player;
    const drawnSet = new Set(room.drawn_numbers || []);
    const markedSet = new Set(me.marked || []);
    const showHint = Boolean(room.settings?.autoMarkHint);

    const progress = Engine.evaluateCardProgress(
      me.card,
      room.drawn_numbers || [],
      me.marked || [],
      room.claims || {}
    );

    els.cardStats.textContent =
      room.status === "lobby"
        ? "Oyun başlayınca çekilen sayılara dokunarak taş koy"
        : `${progress.validMarkedCount}/15 işaretli • ${progress.remainingCount} kaldı` +
          (progress.missedCount > 0 ? ` (${progress.missedCount} kaçırılmış)` : "");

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
          const isDrawn = drawnSet.has(val);
          btn.className = "t-cell num";
          if (isMarked) btn.classList.add("marked");
          if (showHint && isDrawn && !isMarked) btn.classList.add("hint");

          const span = document.createElement("span");
          span.textContent = String(val);
          btn.appendChild(span);

          btn.setAttribute("aria-label", `Sayı ${val}${isMarked ? " işaretli" : ""}`);
          btn.addEventListener("click", () => handleCellClick(val, btn));
        }

        els.tombalaGrid.appendChild(btn);
      }
    }

    const playing = room.status === "playing";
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
    const players = state.players || [];
    els.playerCountChip.textContent = `${players.length} kişi`;
    els.playerList.innerHTML = "";

    const drawnCount = (state.room?.drawn_numbers || []).length;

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
      const totalWins = (p.score_cinko1 || 0) + (p.score_cinko2 || 0) + (p.score_tombala || 0);
      if (p.is_spectator) {
        subEl.textContent = "Çekilişçi (İzleyici)";
      } else if (drawnCount > 0) {
        const rem = Math.max(0, 15 - (Array.isArray(p.marked) ? p.marked.length : 0));
        subEl.textContent = `${rem} taş kaldı` + (totalWins > 0 ? ` • 🏆 ${p.score_tombala || 0}` : "");
      } else {
        subEl.textContent = totalWins > 0 ? `Skor: ${p.score_tombala || 0} Tombala, ${(p.score_cinko1 || 0) + (p.score_cinko2 || 0)} Çinko` : "Kartı hazır";
      }

      info.appendChild(nameEl);
      info.appendChild(subEl);
      left.appendChild(av);
      left.appendChild(info);

      const badges = document.createElement("div");
      badges.className = "player-badges";

      if (p.is_host) {
        const h = document.createElement("span");
        h.className = "pill pill-host";
        h.textContent = "Kurucu";
        badges.appendChild(h);
      }

      row.appendChild(left);
      row.appendChild(badges);
      els.playerList.appendChild(row);
    });
  }

  /* -------------------- Olay Tepkileri (Ses & Kutlama) -------------------- */

  function handleRoomUpdateFromServer(newRoom) {
    const prevNumber = state.room ? state.room.current_number : null;
    state.room = newRoom;

    // Yeni sayı çekildiyse animasyon + ses + sesli okuma
    if (newRoom.current_number && newRoom.current_number !== prevNumber) {
      els.currentBall.classList.remove("pop");
      void els.currentBall.offsetWidth;
      els.currentBall.classList.add("pop");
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
        els.celebrationBanner.textContent = msg;
        els.celebrationBanner.classList.remove("hidden");
        showToast(msg, "ok");

        if (ev.prize === "tombala") {
          AudioFX.playTombala();
          AudioFX.speakText(`Tombala! Tebrikler ${ev.actor}`);
          launchConfetti(4000);
        } else {
          AudioFX.playCinko();
          AudioFX.speakText(`${label}! Tebrikler ${ev.actor}`);
          launchConfetti(2000);
        }
      } else if (ev.type === "new_round") {
        els.celebrationBanner.classList.add("hidden");
        state.lastSpokenNumber = null;
        showToast(`Tur ${ev.round} başladı! Yeni kartlar dağıtıldı.`, "ok");
      } else if (ev.type === "game_started") {
        els.celebrationBanner.classList.add("hidden");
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
        state.player = updatedMe;
      }
    }
    renderAll();
  }

  /* -------------------- Kullanıcı Etkileşimleri -------------------- */

  async function handleCellClick(num, btnEl) {
    if (!state.room || !state.player) return;
    if (state.room.status !== "playing") {
      showToast("Oyun başladığında sayıları işaretleyebilirsin.");
      return;
    }

    const drawnSet = new Set(state.room.drawn_numbers || []);
    if (!drawnSet.has(num)) {
      AudioFX.playError();
      btnEl.classList.remove("shake");
      void btnEl.offsetWidth;
      btnEl.classList.add("shake");
      showToast(`${num} henüz torbadan çekilmedi!`, "err");
      return;
    }

    const currentMarked = Array.isArray(state.player.marked) ? state.player.marked.slice() : [];
    const idx = currentMarked.indexOf(num);
    if (idx >= 0) {
      currentMarked.splice(idx, 1);
      AudioFX.playUnmark();
    } else {
      currentMarked.push(num);
      AudioFX.playMark();
    }

    // İyimser güncelleme (anında tepki)
    state.player = { ...state.player, marked: currentMarked };
    renderPlayerCard();

    try {
      await RT.updatePlayerMarked(state.player.id, currentMarked);
    } catch (_) {
      showToast("İşaret kaydedilirken bağlantı sorunu oluştu.", "err");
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
    renderAll();
    handleDrawNext();
    state.autoTimer = setInterval(() => {
      if (!state.room || state.room.status !== "playing") {
        stopAutoDraw();
        return;
      }
      handleDrawNext();
    }, sec * 1000);
  }

  function stopAutoDraw() {
    if (state.autoTimer) {
      clearInterval(state.autoTimer);
      state.autoTimer = null;
    }
    state.autoRunning = false;
  }

  async function enterRoom(room, player) {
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
    els.celebrationBanner.classList.add("hidden");

    const players = await RT.fetchPlayers(room.code);
    state.players = players;
    renderAll();

    RT.subscribeToRoom(room.code, {
      onRoomUpdate: handleRoomUpdateFromServer,
      onPlayersUpdate: handlePlayersUpdateFromServer,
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
      const [freshRoom, freshPlayers] = await Promise.all([
        RT.fetchRoom(state.room.code),
        RT.fetchPlayers(state.room.code),
      ]);
      if (freshRoom) handleRoomUpdateFromServer(freshRoom);
      if (freshPlayers) handlePlayersUpdateFromServer(freshPlayers);
    } catch (_) {}
  }

  /* -------------------- Olay Bağlantıları -------------------- */

  function bindEvents() {
    els.tabJoin.addEventListener("click", () => setHomeTab("join"));
    els.tabCreate.addEventListener("click", () => setHomeTab("create"));

    els.inputRoomCode.addEventListener("input", () => {
      els.inputRoomCode.value = RT.normalizeCode(els.inputRoomCode.value);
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

    els.btnCreateRoom.addEventListener("click", async () => {
      els.homeError.textContent = "";
      els.btnCreateRoom.disabled = true;
      try {
        const { room, player } = await RT.createRoom({
          playerName: els.inputPlayerName.value,
          avatarColor: state.selectedColor,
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
        });
        await enterRoom(room, player);
        if (reconnected) {
          showToast("Kaldığın kartla odaya geri döndün!", "ok");
        } else if (room.status === "playing") {
          showToast("Oyun devam ediyor! Çekilen sayıları kartında işaretleyip katılabilirsin.", "ok");
        } else {
          showToast(`Oda ${room.code} katıldın!`, "ok");
        }
      } catch (err) {
        els.homeError.textContent = err.message || "Odaya katılınamadı.";
      } finally {
        els.btnJoinRoom.disabled = false;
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
      stopAutoDraw();
      if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
      RT.unsubscribe();
      const pid = state.player?.id;
      const rcode = state.room?.code;
      const wasHost = isHost();
      clearSession();
      state.room = null;
      state.player = null;
      state.players = [];
      if (pid) RT.leaveRoom(pid, rcode, wasHost).catch(() => {});

      const cleanUrl = new URL(window.location.href);
      cleanUrl.search = "";
      window.history.replaceState({}, "", cleanUrl.toString());

      els.roomView.classList.add("hidden");
      els.homeView.classList.remove("hidden");
      els.resumeBanner.classList.add("hidden");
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

    els.btnStartGame.addEventListener("click", async () => {
      if (!isHost() || !state.room) return;
      const activePlayers = (state.players || []).filter((p) => !p.is_spectator);
      if (activePlayers.length === 0) {
        showToast("Oyunu başlatmak için en az 1 aktif oyuncu gerekli.", "err");
        return;
      }
      els.btnStartGame.disabled = true;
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
        const newCard = Engine.generateTombalaCard();
        const updated = await RT.swapPlayerCard(state.player.id, newCard);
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

    els.btnClaimCinko1.addEventListener("click", () => handleClaim("cinko1"));
    els.btnClaimCinko2.addEventListener("click", () => handleClaim("cinko2"));
    els.btnClaimTombala.addEventListener("click", () => handleClaim("tombala"));

    els.btnToggleBoard.addEventListener("click", () => {
      state.boardVisible = !state.boardVisible;
      els.boardGrid.classList.toggle("hidden", !state.boardVisible);
      els.btnToggleBoard.textContent = state.boardVisible ? "Gizle" : "Göster";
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

    // URL'de ?oda=123456 varsa doğrudan katılma alanını doldur
    const params = new URLSearchParams(window.location.search);
    const urlCode = RT.normalizeCode(params.get("oda"));
    if (urlCode.length === 6) {
      setHomeTab("join");
      els.inputRoomCode.value = urlCode;
      if (!els.inputPlayerName.value) {
        els.inputPlayerName.focus();
      }
    }
  }

  boot();
})();
