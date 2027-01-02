/**
 * XOX Arena - Ana Uygulama Kontrolcüsü (Gerçek X-O-X Puanlama & X/O Harf Seçimi)
 */
(function () {
  "use strict";

  const Engine = window.XoxEngine;
  const RT = window.XoxRealtime;
  const AudioFX = window.XoxAudio;
  const Profanity = window.XoxProfanity;

  const STATS_KEY = "xox_arena_profile_v2";
  const THEME_KEY = "xox_arena_theme_v2";
  const RECONNECT_KEY = "xox_arena_last_room_v1";
  const TUTORIAL_SEEN_KEY = "xox_arena_tutorial_seen";

  const state = {
    view: "home", // home | room | solo
    activeSubpanel: null, // null | 'bot' | 'online' | 'friends'
    friendsTab: "create", // 'create' | 'join' | 'chat'
    botBoardSize: 5,
    quickBoardSize: 5,
    createMode: "team", // team | tournament
    selectedLetter: "X", // Oyuncunun koymak için seçtiği harf: 'X' | 'O'
    roomId: null,
    myPlayerId: null,
    snapshot: null,
    selectedMatchId: null,
    chatChannel: "room", // room | team
    eliminatedPromptShownFor: null,
    lastResultNotifiedKey: null,
    moveBusy: false,
    botBusyKeys: new Set(),
    timeoutBusyKeys: new Set(),
    timerInterval: null,
    landscapeOverride: null, // null (auto) | true (force) | false (off)
    isTypingInput: false,
    lastLandscapeActive: false,
    lastTickKey: null,
    tut: {
      step: 1, // 1 | 2 | 3 (done)
      letter: "O",
      board: ["X", null, "X", null, null, null, null, null, null],
      scoredLines: [],
    },
    // Solo (yerel bot) durumu
    solo: {
      boardSize: 5,
      difficulty: "medium",
      board: [],
      moveHistory: [],
      scoredLines: [],
      blueScore: 0,
      redScore: 0,
      comboStreak: 0,
      status: "playing",
      winner: null,
      turnSide: "blue",
      botThinking: false,
    },
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg, type) {
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type || ""}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function setSelectedLetter(letter) {
    const clean = letter === "O" ? "O" : "X";
    state.selectedLetter = clean;
    document.querySelectorAll(".letter-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.letter === clean);
    });
  }

  /* ---------------- PROFİL, İSTATİSTİK & KONFETİ ---------------- */
  function defaultProfile() {
    return {
      avatar: "🦊",
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      totalXox: 0,
      bestSingleMove: 0,
      totalBonuses: 0,
      totalExtraTurns: 0,
      streak: 0,
      bestStreak: 0,
      tournamentWins: 0,
      teamGames: 0,
      history: [],
    };
  }

  function recordMovePerformance(pointsGained, comboBonus) {
    if (!pointsGained || pointsGained <= 0) return;
    const p = loadProfile();
    p.totalExtraTurns = (p.totalExtraTurns || 0) + 1;
    if (pointsGained > (p.bestSingleMove || 0)) {
      p.bestSingleMove = pointsGained;
    }
    if (comboBonus > 0) {
      p.totalBonuses = (p.totalBonuses || 0) + comboBonus;
    }
    saveProfile(p);
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) {
        return { ...defaultProfile(), ...JSON.parse(raw) };
      }
    } catch (_) {}
    return defaultProfile();
  }

  function saveProfile(p) {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(p));
    } catch (_) {}
    renderProfileSummary();
  }

  function recordMatchResult(opts) {
    const p = loadProfile();
    const outcome = opts.outcome; // 'win' | 'loss' | 'draw'
    const myScore = Number(opts.myScore) || 0;
    const oppScore = Number(opts.oppScore) || 0;
    const modeLabel = opts.modeLabel || "X-O-X";

    p.games += 1;
    p.totalXox += myScore;
    if (opts.mode === "team") p.teamGames += 1;

    if (outcome === "win") {
      p.wins += 1;
      p.streak += 1;
      if (p.streak > p.bestStreak) p.bestStreak = p.streak;
      if (opts.mode === "tournament") p.tournamentWins += 1;
    } else if (outcome === "loss") {
      p.losses += 1;
      p.streak = 0;
    } else {
      p.draws += 1;
    }

    p.history = [
      {
        mode: modeLabel,
        outcome,
        score: `${myScore} - ${oppScore}`,
        at: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
      },
      ...(Array.isArray(p.history) ? p.history : []),
    ].slice(0, 10);

    saveProfile(p);
  }

  function renderProfileSummary() {
    const p = loadProfile();
    const avatarEl = $("topbarAvatar");
    const nameEl = $("topbarNameLabel");
    if (avatarEl) avatarEl.textContent = p.avatar || "🦊";
    if (nameEl) {
      const saved = RT.getSavedName();
      nameEl.textContent = saved ? saved : "Profilim";
    }
  }

  function showScorePop(elId, points, side, comboBonus, prefixLabel) {
    const el = $(elId);
    if (!el || !points) return;
    const prefix = prefixLabel ? `${prefixLabel} ` : "";
    const text = comboBonus > 0 ? `${prefix}+${points} 🔥5x` : `${prefix}+${points}`;
    el.textContent = text;
    el.className = `score-pop ${side === "red" ? "red" : "blue"}`;
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => el.classList.add("hidden"), 1050);
  }

  /* ---------------- TOMBALA TARZI OTOMATİK YATAY EKRAN (KLAVYE & BİLDİRİM DOSTU) ---------------- */
  function isActiveGameScreen() {
    if (state.view === "solo") return true;
    if (state.view === "room" && state.snapshot && state.snapshot.room && state.snapshot.room.status !== "waiting") {
      return true;
    }
    return false;
  }

  async function tryNativeLandscapeLock(shouldLock) {
    try {
      const isMobile = Math.min(window.screen.width, window.screen.height) <= 900;
      if (!isMobile) return;
      if (shouldLock) {
        // Android Chrome'da tam ekran + orientation lock hem ekranı hem sistem klavyesini gerçek yatay yapar!
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        if (screen.orientation && typeof screen.orientation.lock === "function") {
          await screen.orientation.lock("landscape").catch(() => {});
        }
      } else {
        if (screen.orientation && typeof screen.orientation.unlock === "function") {
          screen.orientation.unlock();
        }
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      }
    } catch (_) {}
  }

  function syncLandscapeMode(forceRedraw) {
    const inGame = isActiveGameScreen();
    document.body.classList.toggle("in-game", inGame);
    const isPortraitViewport = window.innerHeight > window.innerWidth;
    const isMobileWidth = Math.min(window.innerWidth, window.innerHeight) <= 860;
    const rotBtn = $("rotateToggleBtn");
    if (rotBtn) rotBtn.classList.toggle("hidden", !inGame);

    let shouldForce = false;
    // Oyun yataydayken mesaj yazarken de yatay kalır (dikeye zıplayıp bozmaz)
    if (inGame && isMobileWidth && isPortraitViewport) {
      shouldForce = state.landscapeOverride === null ? true : Boolean(state.landscapeOverride);
    }

    const changed = shouldForce !== state.lastLandscapeActive;
    state.lastLandscapeActive = shouldForce;

    if (changed || forceRedraw) {
      document.body.classList.toggle("force-landscape", shouldForce);
      requestAnimationFrame(() => {
        setTimeout(() => {
          ["xoxBoard", "soloBoard"].forEach((id) => {
            const b = $(id);
            if (b && b._svgEl && b._lastScoredLines) {
              drawScoreLines(b, b._svgEl, b._lastScoredLines);
            }
          });
        }, 40);
      });
    }
  }

  /* ---------------- YARIM KALAN ODAYA DÖNÜŞ (RECONNECT) ---------------- */
  function saveReconnectRoom(room, playerId) {
    if (!room || !room.id) return;
    try {
      localStorage.setItem(
        RECONNECT_KEY,
        JSON.stringify({ roomId: room.id, code: room.code, playerId, savedAt: Date.now() })
      );
    } catch (_) {}
  }

  function clearReconnectRoom() {
    try {
      localStorage.removeItem(RECONNECT_KEY);
    } catch (_) {}
    $("reconnectBanner")?.classList.add("hidden");
  }

  async function checkReconnectAvailable() {
    try {
      const raw = localStorage.getItem(RECONNECT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || !saved.roomId || Date.now() - saved.savedAt > 30 * 60 * 1000) {
        clearReconnectRoom();
        return;
      }
      const snap = await RT.fetchRoomSnapshot(saved.roomId, saved.playerId);
      if (!snap || !snap.room || snap.room.status === "finished" || !snap.me) {
        clearReconnectRoom();
        return;
      }
      $("reconnectText").textContent = `🔄 Oda #${snap.room.code} hâlâ aktif. Kaldığın yerden devam et!`;
      $("reconnectBanner").classList.remove("hidden");
      $("reconnectJoinBtn").onclick = () => {
        $("reconnectBanner").classList.add("hidden");
        enterRoom(snap);
      };
    } catch (_) {
      clearReconnectRoom();
    }
  }

  /* ---------------- 20 SANİYELİK ETKİLEŞİMLİ ÖĞRETİCİ ---------------- */
  function resetTutorial() {
    state.tut = {
      step: 1,
      letter: "O",
      board: ["X", null, "X", null, null, null, null, null, null],
      scoredLines: [],
    };
    renderTutorial();
  }

  function openTutorial() {
    resetTutorial();
    $("tutorialModal").classList.remove("hidden");
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
    } catch (_) {}
  }

  function renderTutorial() {
    const t = state.tut;
    document.querySelectorAll("#tutLetterPicker .letter-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tutLetter === t.letter);
    });

    const targetIdx = t.step === 1 ? 1 : t.step === 2 ? 5 : -1;
    if (t.step === 1) {
      $("tutStepBadge").textContent = "Adım 1 / 2";
      $("tutInstruction").innerHTML = "Burada herkes hem <b>X</b> hem <b>O</b> koyabilir! <b>O</b> seçili; şimdi parlayan <b>üst orta kareye</b> bas ve ilk X-O-X'ini yap.";
      $("tutFeedback").textContent = "";
      $("tutDoneActions").style.display = "none";
    } else if (t.step === 2) {
      $("tutStepBadge").textContent = "Adım 2 / 2 • Ekstra Hamle!";
      $("tutInstruction").innerHTML = "Harika! <b>+1 puan</b> aldığın için sıra yine sende! Şimdi <b>X</b> seçili; parlayan <b>orta sağ kareye</b> bas!";
      $("tutDoneActions").style.display = "none";
    } else {
      $("tutStepBadge").textContent = "✅ Tamamlandı!";
      $("tutInstruction").innerHTML = "Tebrikler! <b>X-O-X</b> yaptıkça oynamaya devam edersin; tek seride her <b>5 X-O-X</b> için <b>+1 bonus puan</b> kazanırsın. Tahta dolduğunda en çok puan alan kazanır!";
      $("tutDoneActions").style.display = "grid";
    }

    const boardEl = $("tutBoard");
    const svgEl = $("tutBoardLines");
    boardEl.dataset.renderKey = "";
    renderBoardElement(
      boardEl,
      svgEl,
      3,
      t.board,
      t.scoredLines,
      t.step !== 3,
      handleTutorialCellClick,
      -1
    );

    if (targetIdx >= 0 && boardEl.children[targetIdx]) {
      boardEl.children[targetIdx].classList.add("tut-target");
    }
  }

  function handleTutorialCellClick(idx) {
    const t = state.tut;
    if (t.step === 1) {
      if (idx !== 1 || t.letter !== "O") {
        $("tutFeedback").textContent = "💡 Önce O harfini seçip parlayan üst orta kareye bas!";
        return;
      }
      t.board[1] = "O";
      t.board[4] = "O"; // 2. adım için dikey kurulum (1=O, 4=O değil -> 1=O, 4=O olmaz; 1='O' zaten üstte, 4='O' ortada olursa X-O-X için 1='X' gerekir. Daha net: 3='X', 4='O' hazır koyalım ve 5'e X koyduralım!)
      // Düzeltilmiş 2. adım kurulumu: 2. satırda 3='X', 4='O' koyup 5'e 'X' koyduralım!
      t.board[4] = null;
      t.board[3] = "X";
      t.board[4] = "O";
      t.scoredLines.push({ cells: [0, 1, 2], side: "blue" });
      AudioFX.playNotify();
      $("tutFeedback").textContent = "🔥 +1 X-O-X! Tekrar sıra sende!";
      t.step = 2;
      t.letter = "X";
      renderTutorial();
      // 2. adım hedefini 5 olarak vurgula
      const bEl = $("tutBoard");
      if (bEl.children[7]) bEl.children[7].classList.remove("tut-target");
      if (bEl.children[5]) bEl.children[5].classList.add("tut-target");
      $("tutInstruction").innerHTML = "Harika! <b>+1 puan</b> aldığın için sıra yine sende! Şimdi <b>X</b> seçili; parlayan <b>orta sağ kareye</b> bas!";
      return;
    }

    if (t.step === 2) {
      if (idx !== 5 || t.letter !== "X") {
        $("tutFeedback").textContent = "💡 X harfini seçip parlayan orta sağ kareye bas!";
        return;
      }
      t.board[5] = "X";
      t.scoredLines.push({ cells: [3, 4, 5], side: "blue" });
      AudioFX.playWin();
      $("tutFeedback").textContent = "🏆 +1 X-O-X daha! Artık hazırsın!";
      t.step = 3;
      renderTutorial();
    }
  }

  /* ---------------- ANA EKRAN ALT PANELLERİ ---------------- */
  function openSubpanel(name) {
    state.activeSubpanel = state.activeSubpanel === name ? null : name;
    $("panelBot").classList.toggle("hidden", state.activeSubpanel !== "bot");
    $("panelOnline").classList.toggle("hidden", state.activeSubpanel !== "online");
    $("panelFriends").classList.toggle("hidden", state.activeSubpanel !== "friends");

    $("menuBotBtn").classList.toggle("active", state.activeSubpanel === "bot");
    $("menuOnlineBtn").classList.toggle("active", state.activeSubpanel === "online");
    $("menuFriendsBtn").classList.toggle("active", state.activeSubpanel === "friends");

    if (state.activeSubpanel === "friends") {
      refreshLobbyData();
    }
  }

  function switchFriendsTab(tabName) {
    state.friendsTab = tabName;
    document.querySelectorAll("#friendsTabs .friends-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.ftab === tabName);
    });
    $("ftabCreate").classList.toggle("hidden", tabName !== "create");
    $("ftabJoin").classList.toggle("hidden", tabName !== "join");
    $("ftabChat").classList.toggle("hidden", tabName !== "chat");
    if (tabName === "join" || tabName === "chat") {
      refreshLobbyData();
    }
  }

  function renderProfileModal() {
    const p = loadProfile();
    $("profileAvatarPreview").textContent = p.avatar || "🦊";
    $("profileNameInput").value = RT.getSavedName() || $("playerNameInput").value || "";

    document.querySelectorAll("#avatarPicker .avatar-opt").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.avatar === p.avatar);
    });

    const winRate = p.games > 0 ? Math.round((p.wins / p.games) * 100) : 0;
    $("pStatGames").textContent = String(p.games);
    $("pStatWins").textContent = String(p.wins);
    $("pStatLosses").textContent = String(p.losses);
    $("pStatDraws").textContent = String(p.draws);
    $("pStatWinRate").textContent = `${winRate}%`;
    $("pStatTotalXox").textContent = String(p.totalXox || 0);
    if ($("pStatBestMove")) $("pStatBestMove").textContent = String(p.bestSingleMove || 0);
    if ($("pStatBonuses")) $("pStatBonuses").textContent = String(p.totalBonuses || 0);
    if ($("pStatExtraTurns")) $("pStatExtraTurns").textContent = String(p.totalExtraTurns || 0);
    $("pStatStreak").textContent = String(p.streak || 0);
    $("pStatBestStreak").textContent = String(p.bestStreak || 0);

    const badges = [
      { icon: "🥇", label: "İlk Zafer", ok: p.wins >= 1 },
      { icon: "🔥", label: "3'lü Seri", ok: p.bestStreak >= 3 },
      { icon: "🎯", label: "X-O-X Ustası (25+)", ok: p.totalXox >= 25 },
      { icon: "🔵🔴", label: "Takım Oyuncusu", ok: p.teamGames >= 1 },
      { icon: "👑", label: "Turnuva Şampiyonu", ok: p.tournamentWins >= 1 },
    ];
    $("profileBadges").innerHTML = badges
      .map(
        (b) =>
          `<span class="badge-chip ${b.ok ? "unlocked" : "locked"}">${b.icon} ${b.label}</span>`
      )
      .join("");

    const histEl = $("profileHistoryList");
    if (!p.history || p.history.length === 0) {
      histEl.innerHTML = `<li class="empty-state">Henüz tamamlanan maç yok. İlk maçını oyna!</li>`;
    } else {
      histEl.innerHTML = p.history
        .map((h) => {
          const resLabel = h.outcome === "win" ? "Kazandın" : h.outcome === "loss" ? "Kaybettin" : "Berabere";
          return `
            <li class="history-item">
              <span>${escapeHtml(h.mode)} • <b>${escapeHtml(h.score)}</b></span>
              <span>
                <span class="history-res ${h.outcome}">${resLabel}</span>
                <small style="color:var(--muted);margin-left:6px;">${escapeHtml(h.at)}</small>
              </span>
            </li>
          `;
        })
        .join("");
    }
  }

  function launchConfetti() {
    const layer = $("confettiLayer");
    if (!layer) return;
    const colors = ["#38bdf8", "#fb7185", "#fbbf24", "#34d399", "#a78bfa"];
    for (let i = 0; i < 42; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = `${Math.random() * 0.45}s`;
      piece.style.transform = `rotate(${Math.random() * 360}deg)`;
      layer.appendChild(piece);
      setTimeout(() => piece.remove(), 2600);
    }
  }

  function initTheme() {
    // Tüm uygulama tutarlı Yeşil Kara Tahta & Tebeşir konseptinde çalışır
    document.documentElement.setAttribute("data-theme", "chalk");
  }

  /* ---------------- GÖRÜNÜM GEÇİŞİ ---------------- */
  function switchView(nextView) {
    state.view = nextView;
    $("homeView").classList.toggle("active", nextView === "home");
    $("roomView").classList.toggle("active", nextView === "room");
    $("soloView").classList.toggle("active", nextView === "solo");

    if (nextView === "home") {
      state.landscapeOverride = null;
      tryNativeLandscapeLock(false);
      RT.unsubscribeRoom();
      stopTimerLoop();
      state.roomId = null;
      state.snapshot = null;
      state.selectedMatchId = null;
      $("eliminatedModal").classList.add("hidden");
      refreshLobbyData();
      RT.subscribeLobby(() => {
        if (state.view === "home") refreshLobbyData();
      });
    } else {
      RT.unsubscribeLobby();
    }
    syncLandscapeMode();
  }

  function getPlayerNameOrWarn() {
    const name = RT.sanitizeName($("playerNameInput").value);
    if (!name) {
      showToast("Lütfen önce bir oyuncu adı girin.", "error");
      $("playerNameInput").focus();
      return null;
    }
    try {
      if (Profanity) Profanity.assertCleanName(name);
    } catch (err) {
      showToast(err.message, "error");
      $("playerNameInput").focus();
      return null;
    }
    RT.saveName(name);
    return name;
  }

  /* ---------------- LOBİ KURMA AYARLARI ---------------- */
  function populateMaxPlayersSelect() {
    const sel = $("createMaxPlayers");
    sel.innerHTML = "";
    if (state.createMode === "team") {
      Engine.VALID_TEAM_SIZES.forEach((n) => {
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = `${n} Kişi (${n / 2}v${n / 2})`;
        if (n === 4) opt.selected = true;
        sel.appendChild(opt);
      });
    } else {
      Engine.VALID_TOURNAMENT_SIZES.forEach((n) => {
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = `${n} Kişi`;
        if (n === 4) opt.selected = true;
        sel.appendChild(opt);
      });
    }
  }

  /* ---------------- ANA EKRAN VERİLERİ ---------------- */
  async function refreshLobbyData() {
    try {
      const [rooms, msgs] = await Promise.all([RT.listOpenRooms(), RT.fetchLobbyMessages()]);
      renderOpenRooms(rooms);
      renderChatList($("lobbyChatMessages"), msgs);
    } catch (err) {
      console.warn("Lobi verisi alınamadı:", err);
    }
  }

  function getModeLabel(mode) {
    if (mode === "quick_1v1") return "⚡ Hızlı 1v1";
    if (mode === "team") return "🔵🔴 Takım Savaşı";
    if (mode === "tournament") return "🏆 Turnuva";
    return mode;
  }

  function renderOpenRooms(rooms) {
    const box = $("openRoomsList");
    if (!rooms || rooms.length === 0) {
      box.innerHTML = `<div class="empty-state">Şu an açık oda yok. Hemen yukarıdan bir lobi kur veya Hızlı Eşleşme başlat!</div>`;
      return;
    }
    box.innerHTML = rooms
      .map((r) => {
        const statusText = r.status === "waiting" ? "Bekliyor" : "Oynanıyor (İzlenebilir)";
        const lockIcon = r.has_password ? "🔒 " : "";
        return `
          <div class="room-item">
            <div class="room-item-info">
              <div class="room-item-title">
                <span>${lockIcon}${getModeLabel(r.mode)}</span>
                <span class="pill">#${escapeHtml(r.code)}</span>
              </div>
              <div class="room-item-sub">
                ${r.board_size}×${r.board_size} X-O-X • ${r.player_count}/${r.max_players} Kişi • ${statusText}
              </div>
            </div>
            <button class="btn btn-primary btn-sm" type="button" data-join-code="${escapeHtml(r.code)}" data-has-pass="${r.has_password ? "1" : "0"}">
              ${r.status === "waiting" ? "Katıl" : "İzle"}
            </button>
          </div>
        `;
      })
      .join("");
  }

  function renderChatList(container, messages) {
    if (!messages || messages.length === 0) {
      container.innerHTML = `<div class="empty-state">Henüz mesaj yok.</div>`;
      return;
    }
    const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 48;
    container.innerHTML = messages
      .map((m) => {
        if (m.channel === "system") {
          return `<div class="chat-msg system">${escapeHtml(m.content)}</div>`;
        }
        const teamCls = m.sender_team === "blue" ? "blue" : m.sender_team === "red" ? "red" : "";
        const tag = m.channel === "blue" ? "[Mavi] " : m.channel === "red" ? "[Kırmızı] " : "";
        return `<div class="chat-msg"><span class="sender ${teamCls}">${escapeHtml(tag + m.sender_name)}:</span>${escapeHtml(m.content)}</div>`;
      })
      .join("");
    if (wasAtBottom) {
      container.scrollTop = container.scrollHeight;
    }
  }

  /* ---------------- ODA AKIŞI & SENKRONİZASYON ---------------- */
  async function enterRoom(snapshot) {
    state.roomId = snapshot.room.id;
    state.myPlayerId = snapshot.me ? snapshot.me.id : null;
    state.snapshot = snapshot;
    state.selectedMatchId = null;
    state.eliminatedPromptShownFor = null;
    state.lastResultNotifiedKey = null;
    state.chatChannel = "room";

    switchView("room");
    saveReconnectRoom(snapshot.room, state.myPlayerId);
    renderRoomState();
    startTimerLoop();

    RT.subscribeRoom(state.roomId, async () => {
      if (state.view !== "room" || !state.roomId) return;
      try {
        const fresh = await RT.fetchRoomSnapshot(state.roomId, state.myPlayerId);
        state.snapshot = fresh;
        if (fresh.me) state.myPlayerId = fresh.me.id;
        renderRoomState();
      } catch (err) {
        console.warn("Oda güncellenemedi:", err);
      }
    });
  }

  function findPlayerById(players, id) {
    return (players || []).find((p) => p.id === id) || null;
  }

  function pickDisplayedMatch(snap) {
    const matches = snap.matches || [];
    if (matches.length === 0) return null;
    if (snap.room.mode !== "tournament") return matches[0];

    const me = snap.me;
    if (me && me.status === "active") {
      const myPlaying = matches.find(
        (m) => m.status === "playing" && (m.player_x_id === me.id || m.player_o_id === me.id)
      );
      if (myPlaying && (!state.selectedMatchId || !matches.some((x) => x.id === state.selectedMatchId))) {
        state.selectedMatchId = myPlaying.id;
        return myPlaying;
      }
    }

    if (state.selectedMatchId) {
      const chosen = matches.find((m) => m.id === state.selectedMatchId);
      if (chosen) return chosen;
    }

    const playing = matches.filter((m) => m.status === "playing");
    if (playing.length > 0) {
      const m = playing[playing.length - 1];
      state.selectedMatchId = m.id;
      return m;
    }
    const last = matches[matches.length - 1];
    state.selectedMatchId = last.id;
    return last;
  }

  function renderRoomState() {
    const snap = state.snapshot;
    if (!snap || !snap.room) return;
    const { room, players, matches, messages, me } = snap;

    $("roomModeBadge").textContent = getModeLabel(room.mode);
    $("roomModeBadge").className = `pill ${
      room.mode === "tournament" ? "pill-gold" : room.mode === "quick_1v1" ? "pill-cyan" : "pill-red"
    }`;
    $("roomCodeText").textContent = room.code;
    $("roomBoardInfo").textContent = `${room.board_size}×${room.board_size} X-O-X`;
    const activeCount = players.filter((p) => p.team !== "spectator").length;
    $("roomPlayersCount").textContent = `${activeCount} / ${room.max_players} Oyuncu`;

    const isWaiting = room.status === "waiting";
    $("waitingStage").classList.toggle("hidden", !isWaiting);
    $("gameStage").classList.toggle("hidden", isWaiting);

    if (isWaiting) {
      state.eliminatedPromptShownFor = null;
      state.lastResultNotifiedKey = null;
      $("eliminatedModal").classList.add("hidden");
      renderWaitingStage(snap);
    } else {
      renderGameStage(snap);
    }
    syncLandscapeMode();

    const canTeamChat = room.mode === "team" && me && (me.team === "blue" || me.team === "red");
    $("teamChatTabBtn").classList.toggle("hidden", !canTeamChat);
    if (!canTeamChat && state.chatChannel === "team") {
      state.chatChannel = "room";
    }
    document.querySelectorAll("#roomChatTabs .chat-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.channel === state.chatChannel);
    });

    const filteredMessages = messages.filter((m) => {
      if (state.chatChannel === "team" && canTeamChat) {
        return m.channel === me.team;
      }
      return m.channel === "room" || m.channel === "system";
    });
    renderChatList($("roomChatMessages"), filteredMessages);

    if (
      room.mode === "tournament" &&
      room.status === "playing" &&
      me &&
      me.status === "eliminated" &&
      state.eliminatedPromptShownFor !== room.id
    ) {
      state.eliminatedPromptShownFor = room.id;
      AudioFX.playLose();
      $("eliminatedModal").classList.remove("hidden");
    }

    scheduleBotMovesIfNeeded(snap);
  }

  function renderWaitingStage(snap) {
    const { room, players, me } = snap;
    const isHost = Boolean(me && me.is_host);

    $("quickWaitPanel").classList.toggle("hidden", room.mode !== "quick_1v1");
    $("teamLobbyPanel").classList.toggle("hidden", room.mode !== "team");
    $("tournamentLobbyPanel").classList.toggle("hidden", room.mode !== "tournament");

    if (room.mode === "team") {
      $("teamHostBar").classList.toggle("hidden", !isHost);
      $("lobbyBoardSelect").value = String(room.board_size);

      const half = room.max_players / 2;
      const blues = players.filter((p) => p.team === "blue");
      const reds = players.filter((p) => p.team === "red");
      const isBalanced = blues.length === half && reds.length === half;

      const blueCapEl = $("blueCapText");
      const redCapEl = $("redCapText");
      blueCapEl.textContent = `${blues.length} / ${half}`;
      redCapEl.textContent = `${reds.length} / ${half}`;
      blueCapEl.className = `team-cap ${blues.length > half ? "over" : blues.length === half ? "ready" : ""}`;
      redCapEl.className = `team-cap ${reds.length > half ? "over" : reds.length === half ? "ready" : ""}`;

      // Eş değişimi rahat yapılsın diye lobide her takıma geçiş serbest!
      $("joinBlueBtn").disabled = Boolean(me && me.team === "blue");
      $("joinRedBtn").disabled = Boolean(me && me.team === "red");

      const noticeEl = $("teamBalanceNotice");
      if (noticeEl) {
        noticeEl.classList.toggle("ready", isBalanced);
        noticeEl.textContent = isBalanced
          ? `✅ Takımlar dengeli (${half}v${half}) — Oyun başlamaya hazır!`
          : `⚠️ Başlamak için her takımda tam ${half} kişi olmalı (Mavi: ${blues.length}/${half}, Kırmızı: ${reds.length}/${half})`;
      }

      $("bluePlayersList").innerHTML = renderLobbyPlayerItems(blues, me, isHost);
      $("redPlayersList").innerHTML = renderLobbyPlayerItems(reds, me, isHost);
      $("startTeamGameBtn").disabled = !isBalanced;
    }

    if (room.mode === "tournament") {
      $("tournamentHostBar").classList.toggle("hidden", !isHost);
      const contenders = players.filter((p) => p.team !== "spectator");
      $("tournamentSlotInfo").textContent = `Katılımcılar: ${contenders.length} / ${room.max_players}`;
      $("tournamentPlayersList").innerHTML = renderLobbyPlayerItems(contenders, me, isHost);
      $("startTournamentBtn").disabled = !Engine.VALID_TOURNAMENT_SIZES.includes(contenders.length);
    }
  }

  function renderLobbyPlayerItems(list, me, isHost) {
    if (!list.length) {
      return `<li class="empty-state">Henüz kimse yok</li>`;
    }
    return list
      .map((p) => {
        const isMe = me && p.id === me.id;
        const badge = p.is_host ? "👑 " : "";
        const kickBtn =
          isHost && !isMe
            ? `<button class="btn btn-ghost btn-xs" type="button" data-kick-id="${p.id}" title="Çıkar">✕</button>`
            : "";
        return `
          <li class="player-item ${isMe ? "is-me" : ""}">
            <span>${badge}${escapeHtml(p.name)}${isMe ? " (Sen)" : ""}</span>
            ${kickBtn}
          </li>
        `;
      })
      .join("");
  }

  function renderGameStage(snap) {
    const { room, players, matches, me } = snap;
    const match = pickDisplayedMatch(snap);

    const isTourn = room.mode === "tournament";
    $("bracketSection").classList.toggle("hidden", !isTourn);
    if (isTourn) {
      renderBracketTree(room, matches, players, match ? match.id : null);
    }

    const isSpectating = Boolean(
      !me ||
        me.status === "spectating" ||
        me.status === "eliminated" ||
        (match &&
          room.mode !== "team" &&
          match.player_x_id !== me.id &&
          match.player_o_id !== me.id)
    );
    $("spectatorBanner").classList.toggle("hidden", !isSpectating);

    renderActiveRoster(room, players, match, me);

    if (!match) return;

    if (room.mode === "team") {
      $("sideXName").textContent = "Mavi Takım";
      $("sideOName").textContent = "Kırmızı Takım";
      $("matchRoundBadge").textContent = "TAKIM SAVAŞI";
    } else {
      const px = findPlayerById(players, match.player_x_id);
      const po = findPlayerById(players, match.player_o_id);
      $("sideXName").textContent = px ? px.name : "Bekleniyor";
      $("sideOName").textContent = po ? po.name : "Bekleniyor";
      $("matchRoundBadge").textContent = isTourn
        ? Engine.getRoundLabel(match.round_number, room.total_rounds)
        : "1v1 X-O-X";
    }

    // Canlı X-O-X Skorları
    $("sideXScore").textContent = String(match.blue_score || 0);
    $("sideOScore").textContent = String(match.red_score || 0);

    $("sideXBox").classList.toggle("active-turn", match.status === "playing" && match.current_turn_symbol === "X");
    $("sideOBox").classList.toggle("active-turn", match.status === "playing" && match.current_turn_symbol === "O");

    const turnPlayer = findPlayerById(players, match.current_turn_player_id);
    const isMyTurn = Boolean(
      match.status === "playing" &&
        me &&
        me.status === "active" &&
        match.current_turn_player_id === me.id
    );

    $("onlineLetterPicker").classList.toggle("hidden", isSpectating || match.status !== "playing");

    // Canlı 5'li seri göstergesi (Online)
    const comboEl = $("onlineComboBadge");
    if (comboEl) {
      const cStreak = Number(match.combo_streak) || 0;
      comboEl.classList.toggle("hidden", match.status !== "playing" || cStreak <= 0);
      if (cStreak > 0) {
        const mod = cStreak % 5 === 0 ? 5 : cStreak % 5;
        comboEl.textContent = `🔥 ${mod}/5`;
      }
    }

    if (match.status === "playing") {
      if (isMyTurn) {
        $("turnStatusText").textContent = "🎯 Senin sıran!";
      } else {
        const who = turnPlayer ? turnPlayer.name : match.current_turn_symbol === "X" ? "Mavi" : "Kırmızı";
        const tieNote = match.tie_breaker_count > 0 ? ` • 🔥#${match.tie_breaker_count}` : "";
        $("turnStatusText").textContent = `⏳ ${who}${tieNote}`;
      }
    } else if (match.status === "waiting") {
      $("turnStatusText").textContent = "⏳ Rakip bekleniyor";
    } else {
      $("turnStatusText").textContent = `🏁 ${match.blue_score || 0} - ${match.red_score || 0}`;
    }

    const lastMoveIdx =
      Array.isArray(match.move_history) && match.move_history.length > 0
        ? match.move_history[match.move_history.length - 1].idx
        : -1;

    renderBoardElement(
      $("xoxBoard"),
      $("xoxBoardLines"),
      match.board_size || 5,
      match.board,
      match.scored_lines || [],
      isMyTurn && match.status === "playing",
      (idx) => handleOnlineCellClick(match, idx),
      lastMoveIdx
    );

    renderMatchResultBar(room, match, players, me);
    updateTimerDisplay();
  }

  function renderBracketTree(room, matches, players, selectedId) {
    const tree = $("bracketTree");
    const byRound = {};
    matches.forEach((m) => {
      if (!byRound[m.round_number]) byRound[m.round_number] = [];
      byRound[m.round_number].push(m);
    });

    let html = "";
    for (let r = 1; r <= room.total_rounds; r++) {
      const list = byRound[r] || [];
      const label = Engine.getRoundLabel(r, room.total_rounds);
      html += `<div class="bracket-round"><div class="bracket-round-title">${escapeHtml(label)}</div>`;
      list.forEach((m) => {
        const px = findPlayerById(players, m.player_x_id);
        const po = findPlayerById(players, m.player_o_id);
        const xWin = m.winner_player_id && m.winner_player_id === m.player_x_id;
        const oWin = m.winner_player_id && m.winner_player_id === m.player_o_id;
        const statusLabel =
          m.status === "playing" ? "🟢 Canlı" : m.status === "finished" ? "Bitti" : "⏳ Bekliyor";
        html += `
          <div class="bracket-match ${m.status} ${m.id === selectedId ? "selected" : ""}" data-match-id="${m.id}">
            <div class="bm-row ${xWin ? "winner" : ""}">
              <span>🔵 ${escapeHtml(px ? px.name : "TBD")}</span>
              <span>${m.blue_score || 0} ${xWin ? "🏆" : ""}</span>
            </div>
            <div class="bm-row ${oWin ? "winner" : ""}">
              <span>🔴 ${escapeHtml(po ? po.name : "TBD")}</span>
              <span>${m.red_score || 0} ${oWin ? "🏆" : ""}</span>
            </div>
            <div class="bm-status">${statusLabel}</div>
          </div>
        `;
      });
      html += `</div>`;
    }
    tree.innerHTML = html;
  }

  function renderActiveRoster(room, players, match, me) {
    const blueListEl = $("activeBlueList");
    const redListEl = $("activeRedList");
    if (!blueListEl || !redListEl) return;

    let bluePlayers = [];
    let redPlayers = [];

    if (room.mode === "team") {
      bluePlayers = players.filter((p) => p.team === "blue" && p.status !== "left");
      redPlayers = players.filter((p) => p.team === "red" && p.status !== "left");
    } else if (match) {
      const px = findPlayerById(players, match.player_x_id);
      const po = findPlayerById(players, match.player_o_id);
      if (px) bluePlayers = [px];
      if (po) redPlayers = [po];
    }

    const renderList = (arr) =>
      arr
        .map((p) => {
          const isTurn = match && match.status === "playing" && match.current_turn_player_id === p.id;
          const isMe = me && p.id === me.id;
          return `
            <li class="player-item ${isMe ? "is-me" : ""} ${isTurn ? "is-turn" : ""}">
              <span>${escapeHtml(p.name)}${isMe ? " (Sen)" : ""}</span>
              <small>${isTurn ? "🎯" : ""}</small>
            </li>
          `;
        })
        .join("");

    blueListEl.innerHTML = renderList(bluePlayers);
    redListEl.innerHTML = renderList(redPlayers);
  }

  /* Transform (90° döndürme) etkisinden bağımsız yerel offset koordinatları! */
  function drawChalkGrid(boardEl, n) {
    if (!boardEl || !boardEl.parentElement) return;
    const gridSvg = boardEl.parentElement.querySelector(".board-grid-svg");
    if (!gridSvg) return;

    const stageEl = boardEl.parentElement;
    const stageW = stageEl.offsetWidth;
    const stageH = stageEl.offsetHeight;
    if (stageW <= 0 || stageH <= 0) return;

    gridSvg.setAttribute("viewBox", `0 0 ${stageW.toFixed(2)} ${stageH.toFixed(2)}`);

    const cellNodes = boardEl.children;
    if (cellNodes.length < n * n) return;

    const bx = boardEl.offsetLeft + boardEl.clientLeft;
    const by = boardEl.offsetTop + boardEl.clientTop;
    const first = cellNodes[0];
    const last = cellNodes[n * n - 1];

    const xStart = bx + first.offsetLeft + 4;
    const xEnd = bx + last.offsetLeft + last.offsetWidth - 4;
    const yStart = by + first.offsetTop + 4;
    const yEnd = by + last.offsetTop + last.offsetHeight - 4;
    const strokeW = Math.max(2.6, Math.min(4.6, first.offsetWidth * 0.055));

    const lines = [];
    for (let c = 1; c < n; c++) {
      const x = bx + cellNodes[c].offsetLeft;
      lines.push(
        `<line class="chalk-grid-line" x1="${x.toFixed(2)}" y1="${yStart.toFixed(2)}" x2="${x.toFixed(2)}" y2="${yEnd.toFixed(2)}" stroke-width="${strokeW.toFixed(2)}" />`
      );
    }
    for (let row = 1; row < n; row++) {
      const y = by + cellNodes[row * n].offsetTop;
      lines.push(
        `<line class="chalk-grid-line" x1="${xStart.toFixed(2)}" y1="${y.toFixed(2)}" x2="${xEnd.toFixed(2)}" y2="${y.toFixed(2)}" stroke-width="${strokeW.toFixed(2)}" />`
      );
    }
    gridSvg.innerHTML = lines.join("");
  }

  function drawScoreLines(boardEl, svgEl, scoredLines) {
    if (!boardEl || !svgEl) return;
    const n = Number(boardEl.style.getPropertyValue("--board-size")) || 5;
    drawChalkGrid(boardEl, n);
    const lines = Array.isArray(scoredLines) ? scoredLines : [];
    const stageEl = boardEl.parentElement;
    if (!stageEl) return;

    const stageW = stageEl.offsetWidth;
    const stageH = stageEl.offsetHeight;
    if (stageW <= 0 || stageH <= 0) return;

    svgEl.setAttribute("viewBox", `0 0 ${stageW.toFixed(2)} ${stageH.toFixed(2)}`);

    const cellNodes = boardEl.children;
    const bx = boardEl.offsetLeft + boardEl.clientLeft;
    const by = boardEl.offsetTop + boardEl.clientTop;
    const firstCell = cellNodes[0];
    const strokeW = firstCell ? Math.max(3.5, Math.min(8, firstCell.offsetWidth * 0.11)) : 5;

    svgEl.innerHTML = lines
      .map((ln) => {
        if (!ln || !Array.isArray(ln.cells) || ln.cells.length < 3) return "";
        const firstEl = cellNodes[ln.cells[0]];
        const lastEl = cellNodes[ln.cells[ln.cells.length - 1]];
        if (!firstEl || !lastEl) return "";

        const x1 = bx + firstEl.offsetLeft + firstEl.offsetWidth / 2;
        const y1 = by + firstEl.offsetTop + firstEl.offsetHeight / 2;
        const x2 = bx + lastEl.offsetLeft + lastEl.offsetWidth / 2;
        const y2 = by + lastEl.offsetTop + lastEl.offsetHeight / 2;
        const cls = ln.side === "red" ? "red" : "blue";
        return `<line class="score-line ${cls}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke-width="${strokeW.toFixed(2)}" />`;
      })
      .join("");
  }

  function renderBoardElement(boardEl, svgEl, size, boardData, scoredLines, canPlay, onClickCell, lastMoveIdx) {
    const n = Number(size) || 5;
    const cells = Array.isArray(boardData) ? boardData : Engine.createEmptyBoard(n);
    const lines = Array.isArray(scoredLines) ? scoredLines : [];
    const preview = canPlay ? state.selectedLetter : "";

    const renderKey = JSON.stringify([n, cells, lines, canPlay, lastMoveIdx, preview]);
    if (boardEl.dataset.renderKey === renderKey) {
      return;
    }
    boardEl.dataset.renderKey = renderKey;
    boardEl._lastScoredLines = lines;
    boardEl._svgEl = svgEl;

    const cellColorMap = {};
    lines.forEach((ln) => {
      if (!ln || !Array.isArray(ln.cells)) return;
      ln.cells.forEach((cIdx) => {
        cellColorMap[cIdx] = ln.side === "red" ? "red" : "blue";
      });
    });

    boardEl.style.setProperty("--board-size", String(n));
    boardEl.innerHTML = "";

    const total = n * n;
    for (let i = 0; i < total; i++) {
      const val = cells[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "xox-cell";
      if ((i + 1) % n === 0) btn.classList.add("no-right");
      if (i >= total - n) btn.classList.add("no-bottom");
      if (val === "X" || val === "O") {
        btn.classList.add(val === "X" ? "cell-x" : "cell-o");
        const span = document.createElement("span");
        span.className = "cell-glyph";
        span.textContent = val;
        btn.appendChild(span);
      } else if (canPlay) {
        btn.dataset.preview = preview;
      }
      if (cellColorMap[i] === "blue") btn.classList.add("cell-scored-blue");
      else if (cellColorMap[i] === "red") btn.classList.add("cell-scored-red");
      if (i === lastMoveIdx) btn.classList.add("cell-last-move");

      btn.disabled = !canPlay || val !== null;
      if (!btn.disabled) {
        btn.addEventListener("click", () => onClickCell(i));
      }
      boardEl.appendChild(btn);
    }

    // Gerçek DOM kare merkezlerinden milimetrik SVG çizgileri çiz
    requestAnimationFrame(() => drawScoreLines(boardEl, svgEl, lines));
  }

  function renderMatchResultBar(room, match, players, me) {
    const bar = $("matchResultBar");
    const head = $("resultHeadline");
    const sub = $("resultSubtext");
    const actions = $("resultActions");

    const showBar = room.status === "finished" || match.status === "finished";
    bar.classList.toggle("hidden", !showBar);
    if (!showBar) return;

    const isHost = Boolean(me && me.is_host);
    const resultKey = `${room.id}:${match.id}:${room.status}:${match.status}`;
    const diff = Math.abs((match.blue_score || 0) - (match.red_score || 0));
    const scoreStr = diff > 0
      ? `Skor: ${match.blue_score || 0} - ${match.red_score || 0} (+${diff} fark)`
      : `Skor: ${match.blue_score || 0} - ${match.red_score || 0}`;

    if (room.status === "finished") {
      if (room.mode === "team") {
        if (room.winner_team === "blue") {
          head.textContent = "🔵 MAVİ TAKIM KAZANDI!";
          sub.textContent = `${scoreStr} — Harika takım oyunu!`;
        } else if (room.winner_team === "red") {
          head.textContent = "🔴 KIRMIZI TAKIM KAZANDI!";
          sub.textContent = `${scoreStr} — Harika takım oyunu!`;
        } else {
          head.textContent = "🤝 BERABERE!";
          sub.textContent = `${scoreStr} — İki takım da eşit X-O-X yaptı.`;
        }
        if (state.lastResultNotifiedKey !== resultKey) {
          state.lastResultNotifiedKey = resultKey;
          const iWon = me && me.team === room.winner_team;
          if (room.winner_team === "draw") AudioFX.playDraw();
          else if (iWon) {
            AudioFX.playWin();
            launchConfetti();
          } else AudioFX.playLose();
          if (me && (me.team === "blue" || me.team === "red")) {
            recordMatchResult({
              mode: "team",
              modeLabel: "🔵🔴 Takım Savaşı",
              outcome: room.winner_team === "draw" ? "draw" : iWon ? "win" : "loss",
              myScore: me.team === "blue" ? match.blue_score : match.red_score,
              oppScore: me.team === "blue" ? match.red_score : match.blue_score,
            });
          }
        }
      } else {
        const champ = findPlayerById(players, room.champion_player_id);
        if (champ) {
          head.textContent =
            room.mode === "tournament"
              ? `👑 TURNUVA ŞAMPİYONU: ${champ.name}!`
              : `🏆 KAZANAN: ${champ.name}!`;
          sub.textContent =
            room.mode === "tournament"
              ? `${room.max_players} kişilik eleme turnuvasının zirvesi!`
              : `${scoreStr} — Rövanş için tek tıkla tekrar başla.`;
          if (state.lastResultNotifiedKey !== resultKey) {
            state.lastResultNotifiedKey = resultKey;
            const iWon = Boolean(me && me.id === champ.id);
            if (iWon) {
              AudioFX.playWin();
              launchConfetti();
            } else AudioFX.playLose();
            if (me && me.team !== "spectator") {
              const iAmX = match.player_x_id === me.id;
              recordMatchResult({
                mode: room.mode,
                modeLabel: getModeLabel(room.mode),
                outcome: iWon ? "win" : "loss",
                myScore: iAmX ? match.blue_score : match.red_score,
                oppScore: iAmX ? match.red_score : match.blue_score,
              });
            }
          }
        } else {
          head.textContent = "🤝 BERABERE!";
          sub.textContent = `${scoreStr} — Eşit X-O-X puanı!`;
          if (state.lastResultNotifiedKey !== resultKey) {
            state.lastResultNotifiedKey = resultKey;
            AudioFX.playDraw();
            if (me && me.team !== "spectator") {
              recordMatchResult({
                mode: room.mode,
                modeLabel: getModeLabel(room.mode),
                outcome: "draw",
                myScore: match.blue_score || 0,
                oppScore: match.red_score || 0,
              });
            }
          }
        }
      }

      actions.innerHTML = "";
      if (room.mode === "quick_1v1") {
        const btnRematch = document.createElement("button");
        btnRematch.className = "btn btn-primary";
        btnRematch.textContent = "🔁 Rövanş Oyna";
        btnRematch.onclick = async () => {
          try {
            await RT.rematchQuick1v1(room.id);
            showToast("Rövanş başladı!", "success");
          } catch (e) {
            showToast(e.message, "error");
          }
        };
        actions.appendChild(btnRematch);
      } else if (isHost) {
        const btnLobby = document.createElement("button");
        btnLobby.className = "btn btn-gold";
        btnLobby.textContent = "🔄 Yeni Oyun İçin Lobiye Dön";
        btnLobby.onclick = async () => {
          try {
            await RT.returnRoomToLobby(room.id);
          } catch (e) {
            showToast(e.message, "error");
          }
        };
        actions.appendChild(btnLobby);
      }
      const btnHome = document.createElement("button");
      btnHome.className = "btn btn-ghost";
      btnHome.textContent = "🏠 Ana Ekran";
      btnHome.onclick = handleLeaveRoom;
      actions.appendChild(btnHome);
    } else if (match.status === "finished" && room.mode === "tournament") {
      const w = findPlayerById(players, match.winner_player_id);
      head.textContent = w ? `✅ Bu Maçı ${w.name} Kazandı! (${scoreStr})` : "Maç Tamamlandı";
      sub.textContent = "Üst tur eşleşmesi hazır olduğunda otomatik başlayacak. Diğer canlı maçlara ağaçtan tıklayabilirsin.";
      actions.innerHTML = "";
    }
  }

  /* ---------------- HAMLE & BOT & ZAMANLAYICI ---------------- */
  async function handleOnlineCellClick(match, idx) {
    if (state.moveBusy || !state.snapshot || !state.snapshot.me) return;
    state.moveBusy = true;
    try {
      const chosenLetter = state.selectedLetter === "O" ? "O" : "X";
      AudioFX.playMove(chosenLetter);
      const res = await RT.makeMove(match.id, state.snapshot.me.id, idx, chosenLetter);
      if (res && res.ok === false) {
        showToast(res.error || "Hamle yapılamadı.", "error");
      } else if (res && res.status === "tie_breaker") {
        showToast("Skor berabere! Ani ölüm tekrar maçı başladı!", "success");
      } else if (res && (res.total_points > 0 || res.points_gained > 0)) {
        AudioFX.playNotify();
        const pts = res.total_points || res.points_gained;
        const side = res.side || (match.current_turn_symbol === "X" ? "blue" : "red");
        recordMovePerformance(res.points_gained || pts, res.combo_bonus || 0);
        showScorePop("onlineScorePop", pts, side, res.combo_bonus || 0);
      }
      const fresh = await RT.fetchRoomSnapshot(state.roomId, state.myPlayerId);
      state.snapshot = fresh;
      renderRoomState();
    } catch (err) {
      showToast(err.message || "Hamle gönderilemedi.", "error");
    } finally {
      state.moveBusy = false;
    }
  }

  function scheduleBotMovesIfNeeded(snap) {
    const { room, players, matches, me } = snap;
    if (!me || me.is_bot || room.status !== "playing") return;

    const humanPlayers = players.filter((p) => !p.is_bot && p.status !== "left");
    const executor = humanPlayers.find((p) => p.is_host) || humanPlayers[0];
    if (!executor || executor.id !== me.id) return;

    matches.forEach((m) => {
      if (m.status !== "playing" || !m.current_turn_player_id) return;
      const actor = findPlayerById(players, m.current_turn_player_id);
      if (!actor || !actor.is_bot) return;

      const moveCount = Array.isArray(m.move_history) ? m.move_history.length : 0;
      const key = `${m.id}:${moveCount}:${m.tie_breaker_count}:${m.current_turn_player_id}`;
      if (state.botBusyKeys.has(key)) return;
      state.botBusyKeys.add(key);

      setTimeout(async () => {
        try {
          if (state.view !== "room" || !state.snapshot) return;
          const move = Engine.computeBotMove(
            { board: m.board, boardSize: m.board_size },
            actor.bot_difficulty || "medium"
          );
          if (move && move.idx >= 0) {
            await RT.makeMove(m.id, actor.id, move.idx, move.letter);
            const fresh = await RT.fetchRoomSnapshot(state.roomId, state.myPlayerId);
            state.snapshot = fresh;
            renderRoomState();
          }
        } catch (err) {
          console.warn("Bot hamlesi atlandı:", err);
        } finally {
          setTimeout(() => state.botBusyKeys.delete(key), 1000);
        }
      }, 600);
    });
  }

  function startTimerLoop() {
    stopTimerLoop();
    state.timerInterval = setInterval(updateTimerDisplay, 300);
  }

  function stopTimerLoop() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    const snap = state.snapshot;
    if (!snap || state.view !== "room" || snap.room.status !== "playing") return;
    const match = pickDisplayedMatch(snap);
    if (!match || match.status !== "playing" || !match.turn_deadline_at) {
      $("turnTimerText").textContent = "--";
      $("turnTimerText").classList.remove("danger");
      $("timerFill").style.width = "0%";
      return;
    }

    const totalMs = (snap.room.turn_seconds || 20) * 1000;
    const leftMs = Math.max(0, new Date(match.turn_deadline_at).getTime() - Date.now());
    const leftSec = Math.ceil(leftMs / 1000);
    const pct = Math.max(0, Math.min(100, (leftMs / totalMs) * 100));

    $("turnTimerText").textContent = `${leftSec}s`;
    $("turnTimerText").classList.toggle("danger", leftSec <= 5);
    $("timerFill").style.width = `${pct}%`;

    // Son 5 saniyede hafif sesli uyarı
    if (leftSec > 0 && leftSec <= 5) {
      const tickKey = `${match.id}:${match.turn_deadline_at}:${leftSec}`;
      if (state.lastTickKey !== tickKey) {
        state.lastTickKey = tickKey;
        AudioFX.playTick();
      }
    }

    if (leftMs <= 0) {
      const tKey = `${match.id}:${match.turn_deadline_at}`;
      if (!state.timeoutBusyKeys.has(tKey)) {
        state.timeoutBusyKeys.add(tKey);
        RT.forceTurnTimeout(match.id)
          .then(() => RT.fetchRoomSnapshot(state.roomId, state.myPlayerId))
          .then((fresh) => {
            state.snapshot = fresh;
            renderRoomState();
          })
          .catch(() => {})
          .finally(() => {
            setTimeout(() => state.timeoutBusyKeys.delete(tKey), 2000);
          });
      }
    }
  }

  async function handleLeaveRoom() {
    clearReconnectRoom();
    if (state.roomId && state.myPlayerId) {
      try {
        await RT.leaveRoom(state.roomId, state.myPlayerId);
      } catch (_) {}
    }
    switchView("home");
  }

  /* ---------------- TEK OYUNCULU (YEREL BOT) MODU ---------------- */
  function startSoloBotGame() {
    const rawName = RT.sanitizeName($("playerNameInput").value);
    if (rawName && Profanity && Profanity.containsProfanity(rawName)) {
      showToast("Oyuncu adında argo veya uygunsuz ifadeler kullanılamaz.", "error");
      $("playerNameInput").focus();
      return;
    }
    const name = rawName || "Sen";
    const diff = $("soloBotDiff").value || "medium";
    const cfg = Engine.getBoardConfig(state.botBoardSize);

    state.solo.boardSize = cfg.size;
    state.solo.difficulty = diff;
    state.solo.board = Engine.createEmptyBoard(cfg.size);
    state.solo.moveHistory = [];
    state.solo.scoredLines = [];
    state.solo.blueScore = 0;
    state.solo.redScore = 0;
    state.solo.comboStreak = 0;
    state.solo.status = "playing";
    state.solo.winner = null;
    state.solo.turnSide = "blue";
    state.solo.botThinking = false;

    const diffText = diff === "hard" ? "Yenilmez Bot" : diff === "easy" ? "Çaylak Bot" : "Orta Bot";
    $("soloModeInfo").textContent = `${cfg.size}×${cfg.size} X-O-X • ${diffText}`;
    $("soloPlayerLabel").textContent = name;
    $("soloBotLabel").textContent = `🤖 ${diffText}`;

    switchView("solo");
    tryNativeLandscapeLock(true);
    renderSoloGame();
  }

  function renderSoloGame() {
    const s = state.solo;
    $("soloBlueScore").textContent = String(s.blueScore);
    $("soloRedScore").textContent = String(s.redScore);
    $("soloSideX").classList.toggle("active-turn", s.status === "playing" && s.turnSide === "blue");
    $("soloSideO").classList.toggle("active-turn", s.status === "playing" && s.turnSide === "red");

    // Canlı 5'li seri göstergesi (Solo)
    const soloComboEl = $("soloComboBadge");
    if (soloComboEl) {
      const sc = Number(s.comboStreak) || 0;
      soloComboEl.classList.toggle("hidden", s.status !== "playing" || sc <= 0);
      if (sc > 0) {
        const mod = sc % 5 === 0 ? 5 : sc % 5;
        soloComboEl.textContent = `🔥 ${mod}/5`;
      }
    }

    if (s.status === "playing") {
      $("soloTurnText").textContent = s.turnSide === "blue" ? "🎯 Senin sıran!" : "🤖 Bot oynuyor...";
    } else if (s.status === "won") {
      $("soloTurnText").textContent = `🏁 ${s.blueScore} - ${s.redScore}`;
    } else {
      $("soloTurnText").textContent = `🤝 ${s.blueScore} - ${s.redScore}`;
    }

    const lastSoloIdx =
      s.moveHistory.length > 0 ? s.moveHistory[s.moveHistory.length - 1].idx : -1;

    renderBoardElement(
      $("soloBoard"),
      $("soloBoardLines"),
      s.boardSize,
      s.board,
      s.scoredLines,
      s.status === "playing" && s.turnSide === "blue" && !s.botThinking,
      handleSoloCellClick,
      lastSoloIdx
    );

    const bar = $("soloResultBar");
    if (s.status !== "playing") {
      bar.classList.remove("hidden");
      $("soloResultHeadline").textContent =
        s.status === "draw"
          ? `🤝 Berabere! (${s.blueScore} - ${s.redScore})`
          : s.winner === "blue"
          ? `🏆 Kazandın! (${s.blueScore} - ${s.redScore})`
          : `🤖 Bot Kazandı! (${s.blueScore} - ${s.redScore})`;
    } else {
      bar.classList.add("hidden");
    }
  }

  function runSoloBotTurn() {
    const s = state.solo;
    if (state.view !== "solo" || s.status !== "playing" || s.turnSide !== "red") {
      s.botThinking = false;
      renderSoloGame();
      return;
    }

    s.botThinking = true;
    renderSoloGame();

    setTimeout(() => {
      if (state.view !== "solo" || s.status !== "playing") return;
      const botMove = Engine.computeBotMove(s, s.difficulty);
      if (botMove && botMove.idx >= 0) {
        const bRes = Engine.applyMove(s, botMove.idx, botMove.letter, "red");
        if (bRes.ok) {
          AudioFX.playMove(botMove.letter);
          Object.assign(s, {
            board: bRes.board,
            moveHistory: bRes.moveHistory,
            scoredLines: bRes.scoredLines,
            blueScore: bRes.blueScore,
            redScore: bRes.redScore,
            comboStreak: bRes.comboStreak,
            status: bRes.status,
            winner: bRes.winner,
            turnSide: bRes.turnSide,
          });
          if (bRes.totalPoints > 0 && s.status === "playing") {
            showScorePop("soloScorePop", bRes.totalPoints, "red", bRes.comboBonus || 0, "Bot");
          }
          if (s.status === "won") {
            s.botThinking = false;
            if (s.winner === "blue") {
              AudioFX.playWin();
              launchConfetti();
              recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "win", myScore: s.blueScore, oppScore: s.redScore });
            } else {
              AudioFX.playLose();
              recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "loss", myScore: s.blueScore, oppScore: s.redScore });
            }
            renderSoloGame();
            return;
          } else if (s.status === "draw") {
            s.botThinking = false;
            AudioFX.playDraw();
            recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "draw", myScore: s.blueScore, oppScore: s.redScore });
            renderSoloGame();
            return;
          }
          // Bot puan aldıysa ekstra turu da oynasın!
          if (s.turnSide === "red" && s.status === "playing") {
            renderSoloGame();
            runSoloBotTurn();
            return;
          }
        }
      }
      s.botThinking = false;
      renderSoloGame();
    }, 450);
  }

  function handleSoloCellClick(idx) {
    const s = state.solo;
    if (s.status !== "playing" || s.turnSide !== "blue" || s.botThinking) return;

    const letter = state.selectedLetter === "O" ? "O" : "X";
    const res = Engine.applyMove(s, idx, letter, "blue");
    if (!res.ok) return;

    AudioFX.playMove(letter);
    Object.assign(s, {
      board: res.board,
      moveHistory: res.moveHistory,
      scoredLines: res.scoredLines,
      blueScore: res.blueScore,
      redScore: res.redScore,
      comboStreak: res.comboStreak,
      status: res.status,
      winner: res.winner,
      turnSide: res.turnSide,
    });

    if (res.totalPoints > 0 && s.status === "playing") {
      AudioFX.playNotify();
      recordMovePerformance(res.pointsGained, res.comboBonus || 0);
      showScorePop("soloScorePop", res.totalPoints, "blue", res.comboBonus || 0);
    }

    if (s.status !== "playing") {
      if (s.status === "won") {
        if (s.winner === "blue") {
          AudioFX.playWin();
          launchConfetti();
          recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "win", myScore: s.blueScore, oppScore: s.redScore });
        } else {
          AudioFX.playLose();
          recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "loss", myScore: s.blueScore, oppScore: s.redScore });
        }
      } else {
        AudioFX.playDraw();
        recordMatchResult({ mode: "solo", modeLabel: "🤖 Tek Oyunculu", outcome: "draw", myScore: s.blueScore, oppScore: s.redScore });
      }
      renderSoloGame();
      return;
    }

    renderSoloGame();
    if (s.turnSide === "red") {
      runSoloBotTurn();
    }
  }

  /* ---------------- OLAY BAĞLANTILARI ---------------- */
  function bindEvents() {
    const toggleSoundAll = () => {
      const m = AudioFX.toggleMute();
      const icon = m ? "🔇" : "🔊";
      $("soundToggleBtn").textContent = icon;
      if ($("roomSoundBtn")) $("roomSoundBtn").textContent = icon;
    };
    $("soundToggleBtn").addEventListener("click", toggleSoundAll);
    $("roomSoundBtn")?.addEventListener("click", toggleSoundAll);
    const initSoundIcon = AudioFX.isMuted() ? "🔇" : "🔊";
    $("soundToggleBtn").textContent = initSoundIcon;
    if ($("roomSoundBtn")) $("roomSoundBtn").textContent = initSoundIcon;

    // Profil & Kurallar Modalları
    $("openProfileBtn").addEventListener("click", () => {
      renderProfileModal();
      $("profileModal").classList.remove("hidden");
    });
    $("closeProfileBtn").addEventListener("click", () => $("profileModal").classList.add("hidden"));
    $("profileModal").addEventListener("click", (e) => {
      if (e.target === $("profileModal")) $("profileModal").classList.add("hidden");
    });

    $("avatarPicker").addEventListener("click", (e) => {
      const btn = e.target.closest(".avatar-opt");
      if (!btn) return;
      const p = loadProfile();
      p.avatar = btn.dataset.avatar;
      saveProfile(p);
      renderProfileModal();
      AudioFX.playNotify();
    });

    $("saveProfileNameBtn").addEventListener("click", () => {
      const clean = RT.sanitizeName($("profileNameInput").value);
      if (!clean) {
        showToast("Lütfen geçerli bir oyuncu adı girin.", "error");
        return;
      }
      try {
        if (Profanity) Profanity.assertCleanName(clean);
      } catch (err) {
        showToast(err.message, "error");
        return;
      }
      RT.saveName(clean);
      $("playerNameInput").value = clean;
      renderProfileSummary();
      showToast("Profil adın güncellendi!", "success");
    });

    $("resetStatsBtn").addEventListener("click", () => {
      if (!window.confirm("Tüm istatistiklerin ve maç geçmişin sıfırlansın mı?")) return;
      const currentAvatar = loadProfile().avatar;
      const fresh = defaultProfile();
      fresh.avatar = currentAvatar;
      saveProfile(fresh);
      renderProfileModal();
      showToast("İstatistikler sıfırlandı.", "success");
    });

    $("rulesModalBtn").addEventListener("click", () => $("rulesModal").classList.remove("hidden"));
    $("closeRulesBtn").addEventListener("click", () => $("rulesModal").classList.add("hidden"));
    $("rulesModal").addEventListener("click", (e) => {
      if (e.target === $("rulesModal")) $("rulesModal").classList.add("hidden");
    });

    // 20 sn Etkileşimli Öğretici
    $("tutorialModalBtn").addEventListener("click", openTutorial);
    $("homeTutorialCta").addEventListener("click", openTutorial);
    $("closeTutorialBtn").addEventListener("click", () => $("tutorialModal").classList.add("hidden"));
    $("tutorialModal").addEventListener("click", (e) => {
      if (e.target === $("tutorialModal")) $("tutorialModal").classList.add("hidden");
    });
    $("tutLetterPicker").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tut-letter]");
      if (!btn) return;
      state.tut.letter = btn.dataset.tutLetter;
      renderTutorial();
      if (state.tut.step === 2) {
        const bEl = $("tutBoard");
        if (bEl.children[7]) bEl.children[7].classList.remove("tut-target");
        if (bEl.children[5]) bEl.children[5].classList.add("tut-target");
      }
    });
    $("tutReplayBtn").addEventListener("click", resetTutorial);
    $("tutStartPlayBtn").addEventListener("click", () => {
      $("tutorialModal").classList.add("hidden");
      openSubpanel("bot");
    });

    // Ana Menü 3 Büyük Buton + Alt Panel Kapatma + Arkadaş Sekmeleri
    $("menuBotBtn").addEventListener("click", () => openSubpanel("bot"));
    $("menuOnlineBtn").addEventListener("click", () => openSubpanel("online"));
    $("menuFriendsBtn").addEventListener("click", () => openSubpanel("friends"));
    document.querySelectorAll("[data-close-subpanel]").forEach((btn) => {
      btn.addEventListener("click", () => openSubpanel(null));
    });
    $("friendsTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ftab]");
      if (!btn) return;
      switchFriendsTab(btn.dataset.ftab);
    });
    $("reconnectDismissBtn").addEventListener("click", clearReconnectRoom);

    // Bot tahta boyutu seçimi
    $("botBoardGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#botBoardGroup .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.botBoardSize = Number(btn.dataset.board) || 5;
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        $("profileModal").classList.add("hidden");
        $("rulesModal").classList.add("hidden");
        $("tutorialModal").classList.add("hidden");
      }
    });

    const toggleRotateAll = () => {
      const active = document.body.classList.contains("force-landscape") || Boolean(document.fullscreenElement);
      state.landscapeOverride = !active;
      tryNativeLandscapeLock(!active);
      syncLandscapeMode(true);
    };
    $("rotateToggleBtn")?.addEventListener("click", toggleRotateAll);
    $("roomRotateBtn")?.addEventListener("click", toggleRotateAll);
    $("soloRotateBtn")?.addEventListener("click", toggleRotateAll);

    // Oyun başlatma butonlarına kullanıcı dokunuşuyla (user gesture) gerçek sistem yatay kilidi dene
    ["startTeamGameBtn", "startTournamentBtn", "startQuickBotBtn", "quickMatchBtn"].forEach((id) => {
      $(id)?.addEventListener("click", () => {
        if (state.landscapeOverride !== false) tryNativeLandscapeLock(true);
      });
    });

    window.addEventListener("resize", () => {
      syncLandscapeMode(true);
    });

    $("brandHomeBtn").addEventListener("click", () => {
      if (state.view === "room") handleLeaveRoom();
      else switchView("home");
    });

    // X / O Harf Seçicileri (Hem Online hem Solo)
    ["onlineLetterPicker", "soloLetterPicker"].forEach((id) => {
      $(id).addEventListener("click", (e) => {
        const btn = e.target.closest(".letter-btn");
        if (!btn) return;
        setSelectedLetter(btn.dataset.letter);
        if (state.view === "room") renderRoomState();
        if (state.view === "solo") renderSoloGame();
      });
    });

    // Klavye kısayolu: X veya O tuşuna basınca harfi değiştir
    document.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (state.view !== "room" && state.view !== "solo") return;
      const k = String(e.key || "").toUpperCase();
      if (k === "X" || k === "O") {
        setSelectedLetter(k);
        if (state.view === "room") renderRoomState();
        if (state.view === "solo") renderSoloGame();
      }
    });

    // Hızlı mod tahta seçimi
    $("quickBoardGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#quickBoardGroup .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.quickBoardSize = Number(btn.dataset.board) || 5;
    });

    // Hızlı 1v1 Online Eşleşme
    $("quickMatchBtn").addEventListener("click", async () => {
      const name = getPlayerNameOrWarn();
      if (!name) return;
      const btn = $("quickMatchBtn");
      btn.disabled = true;
      btn.textContent = "⚡ Eşleşme aranıyor...";
      try {
        const snap = await RT.quickMatch1v1({
          playerName: name,
          boardSize: state.quickBoardSize,
          infinityMode: false,
          turnSeconds: 15,
        });
        AudioFX.playNotify();
        await enterRoom(snap);
      } catch (err) {
        showToast(err.message || "Hızlı eşleşme başlatılamadı.", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "⚡ Hızlı 1v1 Eşleş (Online)";
      }
    });

    // Tek Başına Botla Oyna
    $("playSoloBotBtn").addEventListener("click", startSoloBotGame);
    $("soloRestartBtn").addEventListener("click", startSoloBotGame);
    $("soloPlayAgainBtn").addEventListener("click", startSoloBotGame);
    $("soloExitBtn").addEventListener("click", () => switchView("home"));
    $("soloBackHomeBtn").addEventListener("click", () => switchView("home"));

    // Lobi kurma sekmeleri (Takım vs Turnuva)
    $("createModeTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".mode-tab");
      if (!tab) return;
      document.querySelectorAll("#createModeTabs .mode-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.createMode = tab.dataset.mode;
      populateMaxPlayersSelect();
    });

    // Lobi Oluştur
    $("createLobbyBtn").addEventListener("click", async () => {
      const name = getPlayerNameOrWarn();
      if (!name) return;
      const btn = $("createLobbyBtn");
      btn.disabled = true;
      try {
        const snap = await RT.createLobby({
          playerName: name,
          mode: state.createMode,
          maxPlayers: Number($("createMaxPlayers").value),
          boardSize: Number($("createBoardSize").value),
          infinityMode: false,
          turnSeconds: Number($("createTurnSeconds").value),
          password: $("createRoomPassword").value,
          isPublic: true,
        });
        AudioFX.playNotify();
        showToast(`Lobi kuruldu! Oda kodu: ${snap.room.code}`, "success");
        await enterRoom(snap);
      } catch (err) {
        showToast(err.message || "Lobi kurulamadı.", "error");
      } finally {
        btn.disabled = false;
      }
    });

    // Kodla Katıl
    $("joinCodeForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = getPlayerNameOrWarn();
      if (!name) return;
      try {
        const snap = await RT.joinRoomByCode($("joinCodeInput").value, name, $("joinPassInput").value);
        AudioFX.playNotify();
        await enterRoom(snap);
      } catch (err) {
        showToast(err.message || "Odaya katılınamadı.", "error");
      }
    });

    // Açık odalar listesinden katıl
    $("openRoomsList").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-join-code]");
      if (!btn) return;
      const name = getPlayerNameOrWarn();
      if (!name) return;
      const code = btn.dataset.joinCode;
      let pass = null;
      if (btn.dataset.hasPass === "1") {
        pass = window.prompt(`#${code} şifreli oda. Lütfen şifreyi girin:`);
        if (pass === null) return;
      }
      try {
        const snap = await RT.joinRoomByCode(code, name, pass);
        AudioFX.playNotify();
        await enterRoom(snap);
      } catch (err) {
        showToast(err.message || "Odaya katılınamadı.", "error");
      }
    });

    $("refreshRoomsBtn").addEventListener("click", refreshLobbyData);

    // Genel lobi sohbeti
    $("lobbyChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = getPlayerNameOrWarn();
      if (!name) return;
      const input = $("lobbyChatInput");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      try {
        await RT.sendMessage(null, name, "unassigned", "lobby", text);
        await refreshLobbyData();
      } catch (err) {
        showToast(err.message || "Mesaj gönderilemedi.", "error");
      }
    });

    // Oda içi paylaşım & çıkış
    $("copyCodeBtn").addEventListener("click", () => {
      if (!state.snapshot) return;
      navigator.clipboard?.writeText(state.snapshot.room.code).then(() => {
        showToast("Oda kodu kopyalandı!", "success");
      });
    });

    $("shareLinkBtn").addEventListener("click", () => {
      if (!state.snapshot) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${state.snapshot.room.code}`;
      navigator.clipboard?.writeText(url).then(() => {
        showToast("Davet linki kopyalandı!", "success");
      });
    });

    $("shareWhatsappBtn").addEventListener("click", () => {
      if (!state.snapshot) return;
      const code = state.snapshot.room.code;
      const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
      const text = encodeURIComponent(`🎮 XOX Arena'da seni bekliyorum! Oda Kodu: ${code} — Katılmak için tıkla: ${url}`);
      window.open(`https://wa.me/?text=${text}`, "_blank", "noopener");
    });

    $("leaveRoomBtn").addEventListener("click", handleLeaveRoom);
    $("spectatorLeaveBtn").addEventListener("click", handleLeaveRoom);

    // Hızlı 1v1 beklerken botla başla
    $("startQuickBotBtn").addEventListener("click", async () => {
      if (!state.roomId) return;
      try {
        const snap = await RT.startQuickMatchWithBot(state.roomId, $("quickWaitBotDiff").value);
        state.snapshot = snap;
        renderRoomState();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Takım seçimi & Kurucu aksiyonları
    $("joinBlueBtn").addEventListener("click", async () => {
      try {
        await RT.setPlayerTeam(state.roomId, state.myPlayerId, "blue");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("joinRedBtn").addEventListener("click", async () => {
      try {
        await RT.setPlayerTeam(state.roomId, state.myPlayerId, "red");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("lobbyBoardSelect").addEventListener("change", async () => {
      const size = Number($("lobbyBoardSelect").value);
      const cfg = Engine.getBoardConfig(size);
      try {
        await RT.updateRoomSettings(state.roomId, {
          board_size: cfg.size,
          win_length: 3,
          infinity_mode: false,
        });
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("autoBalanceBtn").addEventListener("click", async () => {
      try {
        await RT.autoBalanceRoomTeams(state.roomId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("teamFillBotsBtn").addEventListener("click", async () => {
      try {
        await RT.fillEmptySlotsWithBots(state.roomId, "medium");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("tournFillBotsBtn").addEventListener("click", async () => {
      try {
        await RT.fillEmptySlotsWithBots(state.roomId, "medium");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("startTeamGameBtn").addEventListener("click", async () => {
      try {
        await RT.startRoomGame(state.roomId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("startTournamentBtn").addEventListener("click", async () => {
      try {
        await RT.startRoomGame(state.roomId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("waitingStage").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-kick-id]");
      if (!btn) return;
      try {
        await RT.kickPlayer(state.roomId, btn.dataset.kickId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("bracketTree").addEventListener("click", (e) => {
      const card = e.target.closest("[data-match-id]");
      if (!card) return;
      state.selectedMatchId = card.dataset.matchId;
      renderRoomState();
    });

    $("elimWatchBtn").addEventListener("click", async () => {
      $("eliminatedModal").classList.add("hidden");
      if (state.roomId && state.myPlayerId) {
        await RT.setPlayerSpectating(state.roomId, state.myPlayerId).catch(() => {});
      }
      if (state.snapshot) {
        const live = (state.snapshot.matches || []).find((m) => m.status === "playing");
        if (live) state.selectedMatchId = live.id;
        renderRoomState();
      }
      showToast("Canlı izleyici moduna geçildi. Ağaçtan istediğin maçı seçebilirsin!", "success");
    });

    $("elimLeaveBtn").addEventListener("click", () => {
      $("eliminatedModal").classList.add("hidden");
      handleLeaveRoom();
    });

    $("roomChatTabs").addEventListener("click", (e) => {
      const tab = e.target.closest(".chat-tab");
      if (!tab) return;
      state.chatChannel = tab.dataset.channel;
      renderRoomState();
    });

    $("quickEmojis").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-emoji]");
      if (!btn || !state.snapshot || !state.snapshot.me) return;
      const me = state.snapshot.me;
      const ch = state.chatChannel === "team" && (me.team === "blue" || me.team === "red") ? me.team : "room";
      await RT.sendMessage(state.roomId, me.name, me.team, ch, btn.dataset.emoji).catch(() => {});
    });

    $("roomChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.snapshot || !state.snapshot.me) return;
      const input = $("roomChatInput");
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      const me = state.snapshot.me;
      const ch = state.chatChannel === "team" && (me.team === "blue" || me.team === "red") ? me.team : "room";
      await RT.sendMessage(state.roomId, me.name, me.team, ch, text).catch((err) => {
        showToast((err && err.message) || "Mesaj gönderilemedi.", "error");
      });
    });
  }

  function init() {
    initTheme();
    renderProfileSummary();
    populateMaxPlayersSelect();
    setSelectedLetter("X");
    bindEvents();

    const saved = RT.getSavedName();
    if (saved) $("playerNameInput").value = saved;

    const params = new URLSearchParams(window.location.search);
    const inviteCode = RT.normalizeCode(params.get("room"));
    if (inviteCode.length === 6) {
      $("joinCodeInput").value = inviteCode;
      openSubpanel("friends");
      switchFriendsTab("join");
      showToast(`Oda #${inviteCode} davet linkiyle açıldı. Adını yazıp "Katıl"a bas!`, "success");
    } else {
      checkReconnectAvailable();
    }

    switchView("home");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
