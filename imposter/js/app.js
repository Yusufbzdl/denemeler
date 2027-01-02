/**
 * Kim Bu? — Imposter | Ana İstemci Uygulaması (v2)
 * - Dikey öncelikli ferah mobil & masaüstü düzen
 * - Sıfırlanmayan sabit İpucu Yazma & Imposter Canlı "Tahmin Et" kutuları
 * - Yanıp sönmeyen (cache'li) Gizli Kişi Fotoğraf & Özellik Kartı
 * - Küçülüp büyüyebilen Genel & Oda Sohbeti (+ okunmamış sayacı)
 * - 10 Kategori / 134 Kişi + Sunucu Saat Senkronizasyonu + Akıllı Bot Desteği
 */
(function () {
  "use strict";

  const RT = window.ImposterRealtime;
  const People = window.ImposterPeople;
  const Engine = window.ImposterEngine;
  const Profanity = window.ImposterProfanity;
  const AudioFx = window.ImposterAudio;

  const BOT_NAMES = ["Bot Atlas", "Bot Maya", "Bot Poyraz", "Bot Defne", "Bot Kuzey", "Bot Lina", "Bot Rüzgar", "Bot Nova"];

  const state = {
    profile: RT.loadProfile(),
    roomId: null,
    myPlayerId: null,
    snapshot: null,
    myRoleData: null,
    usedPersonIds: [],
    isCardMasked: false,
    lastKnownStatus: null,
    lastRecordedFinishedRound: null,
    lastRenderedSecretKey: null,
    lastActionRenderKey: null,
    lastTurnKeyForFocus: null,
    currentSecretPersonForHost: null,
    serverOffsetMs: 0,
    timerInterval: null,
    advanceLock: false,
    botTurnLock: false,
    // Sohbet küçültme / büyütme + okunmamış sayacı
    lobbyChatCollapsed: false,
    lobbySeenCount: 0,
    roomChatCollapsed: false,
    roomChatExpanded: false,
    roomSeenCount: 0,
    guessPanelOpen: true,
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    viewHome: $("viewHome"),
    viewRoom: $("viewRoom"),
    topRoomSubtitle: $("topRoomSubtitle"),
    btnHomeNav: $("btnHomeNav"),
    topProfileAvatar: $("topProfileAvatar"),
    topProfileName: $("topProfileName"),
    btnHowToPlay: $("btnHowToPlay"),
    btnProfile: $("btnProfile"),
    btnSound: $("btnSound"),
    btnTheme: $("btnTheme"),
    toastContainer: $("toastContainer"),
    // Home
    homeAvatarDisplay: $("homeAvatarDisplay"),
    btnPickAvatarQuick: $("btnPickAvatarQuick"),
    inputPlayerName: $("inputPlayerName"),
    btnQuickMatch: $("btnQuickMatch"),
    publicCountBadge: $("publicCountBadge"),
    publicRoomsList: $("publicRoomsList"),
    btnRefreshRooms: $("btnRefreshRooms"),
    createRoomName: $("createRoomName"),
    createMaxPlayers: $("createMaxPlayers"),
    createImposterCount: $("createImposterCount"),
    createCategory: $("createCategory"),
    createClueRounds: $("createClueRounds"),
    createClueSeconds: $("createClueSeconds"),
    createVoteSeconds: $("createVoteSeconds"),
    createPassword: $("createPassword"),
    createIsPublic: $("createIsPublic"),
    createShowCategory: $("createShowCategory"),
    createLastChance: $("createLastChance"),
    btnCreateRoom: $("btnCreateRoom"),
    joinRoomCode: $("joinRoomCode"),
    joinRoomPassword: $("joinRoomPassword"),
    btnJoinRoom: $("btnJoinRoom"),
    lobbyChatCard: $("lobbyChatCard"),
    btnToggleLobbyChat: $("btnToggleLobbyChat"),
    lobbyUnreadBadge: $("lobbyUnreadBadge"),
    lobbyChatMessages: $("lobbyChatMessages"),
    lobbyChatForm: $("lobbyChatForm"),
    lobbyChatInput: $("lobbyChatInput"),
    // Room
    roomCodePill: $("roomCodePill"),
    roomCodeText: $("roomCodeText"),
    phasePill: $("phasePill"),
    alivePill: $("alivePill"),
    timerPill: $("timerPill"),
    timerText: $("timerText"),
    btnCopyInvite: $("btnCopyInvite"),
    btnWhatsappInvite: $("btnWhatsappInvite"),
    btnLeaveRoom: $("btnLeaveRoom"),
    stageLobby: $("stageLobby"),
    stageGame: $("stageGame"),
    lobbyPlayerCount: $("lobbyPlayerCount"),
    lobbyPlayersGrid: $("lobbyPlayersGrid"),
    btnAddBot: $("btnAddBot"),
    btnToggleReady: $("btnToggleReady"),
    hostBadgeText: $("hostBadgeText"),
    roomMaxPlayers: $("roomMaxPlayers"),
    roomImposterCount: $("roomImposterCount"),
    roomCategory: $("roomCategory"),
    roomClueRounds: $("roomClueRounds"),
    roomClueSeconds: $("roomClueSeconds"),
    roomVoteSeconds: $("roomVoteSeconds"),
    roomShowCategory: $("roomShowCategory"),
    roomLastChance: $("roomLastChance"),
    roomIsPublic: $("roomIsPublic"),
    startHintText: $("startHintText"),
    btnStartGame: $("btnStartGame"),
    // Game
    elimBanner: $("elimBanner"),
    secretRoleCard: $("secretRoleCard"),
    roleBadge: $("roleBadge"),
    btnTogglePrivacy: $("btnTogglePrivacy"),
    secretCardBody: $("secretCardBody"),
    clueComposerCard: $("clueComposerCard"),
    clueComposerTitle: $("clueComposerTitle"),
    clueCharCount: $("clueCharCount"),
    clueSubmitForm: $("clueSubmitForm"),
    clueInput: $("clueInput"),
    btnSubmitClue: $("btnSubmitClue"),
    clueSpoilerWarn: $("clueSpoilerWarn"),
    imposterGuessCard: $("imposterGuessCard"),
    imposterGuessTitle: $("imposterGuessTitle"),
    imposterGuessHint: $("imposterGuessHint"),
    btnToggleGuessPanel: $("btnToggleGuessPanel"),
    imposterGuessBody: $("imposterGuessBody"),
    imposterGuessForm: $("imposterGuessForm"),
    imposterGuessInput: $("imposterGuessInput"),
    allPeopleDatalist: $("allPeopleDatalist"),
    btnSubmitGuess: $("btnSubmitGuess"),
    actionBanner: $("actionBanner"),
    tableSectionTitle: $("tableSectionTitle"),
    roundProgressBadge: $("roundProgressBadge"),
    tablePlayersGrid: $("tablePlayersGrid"),
    // Room Chat
    roomChatPanel: $("roomChatPanel"),
    roomChatTitle: $("roomChatTitle"),
    roomUnreadBadge: $("roomUnreadBadge"),
    btnExpandRoomChat: $("btnExpandRoomChat"),
    btnToggleRoomChat: $("btnToggleRoomChat"),
    roomChatMessages: $("roomChatMessages"),
    roomChatForm: $("roomChatForm"),
    roomChatInput: $("roomChatInput"),
    // Modals
    modalProfile: $("modalProfile"),
    modalRules: $("modalRules"),
    profileNameInput: $("profileNameInput"),
    btnSaveProfile: $("btnSaveProfile"),
    avatarGrid: $("avatarGrid"),
    profileStatsGrid: $("profileStatsGrid"),
    profileBadgesGrid: $("profileBadgesGrid"),
    profileHistoryList: $("profileHistoryList"),
  };

  // ==================== YARDIMCILAR ====================

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, type) {
    const el = document.createElement("div");
    el.className = "toast " + (type || "");
    el.textContent = msg;
    els.toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  function formatTime(iso) {
    try {
      return new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    } catch (_) {
      return "";
    }
  }

  function serverNowMs() {
    return Date.now() + (state.serverOffsetMs || 0);
  }

  function populateCategorySelect(selectEl) {
    const cats = People.getAllCategories();
    selectEl.innerHTML = cats
      .map((c) => {
        const cnt = c.id === "all" ? People.getAllPeople().length : People.getPeopleByCategory(c.id).length;
        return `<option value="${esc(c.id)}">${c.icon} ${esc(c.label)} (${cnt} kişi)</option>`;
      })
      .join("");
  }

  function populatePeopleDatalist(categoryId) {
    const list = People.getPeopleByCategory(categoryId === "all" ? "all" : categoryId);
    els.allPeopleDatalist.innerHTML = list.map((p) => `<option value="${esc(p.name)}"></option>`).join("");
  }

  function populateImposterOptions(selectEl, playerBasis, currentVal) {
    const maxImp = Engine.maxImpostersForPlayers(playerBasis);
    const chosen = Engine.clampImposterCount(currentVal || selectEl.value, playerBasis);
    selectEl.innerHTML = "";
    for (let i = 1; i <= maxImp; i++) {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = i + " Imposter" + (i === Engine.recommendedImposters(playerBasis) ? " (Önerilen)" : "");
      if (i === chosen) opt.selected = true;
      selectEl.appendChild(opt);
    }
  }

  function ensurePlayerName() {
    const raw = RT.sanitizeName(els.inputPlayerName.value || state.profile.name);
    if (raw.length < 2) {
      showToast("Lütfen en az 2 karakterli bir oyuncu adı girin.", "error");
      els.inputPlayerName.focus();
      return null;
    }
    try {
      Profanity.assertCleanName(raw);
    } catch (e) {
      showToast(e.message, "error");
      els.inputPlayerName.focus();
      return null;
    }
    if (state.profile.name !== raw) {
      state.profile.name = raw;
      RT.saveProfile(state.profile);
      syncProfileUi();
    }
    return raw;
  }

  // ==================== TEMA & SES ====================

  function initThemeAndSound() {
    let theme = "dark";
    try {
      theme = localStorage.getItem("imposter_theme") || "dark";
    } catch (_) {}
    document.documentElement.setAttribute("data-theme", theme);
    els.btnTheme.textContent = theme === "dark" ? "🌙" : "☀️";
    els.btnSound.textContent = AudioFx.isMuted() ? "🔇" : "🔊";
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "dark";
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    els.btnTheme.textContent = next === "dark" ? "🌙" : "☀️";
    try {
      localStorage.setItem("imposter_theme", next);
    } catch (_) {}
  }

  // ==================== SOHBET KÜÇÜLT / BÜYÜT ====================

  function syncChatWidgets() {
    els.lobbyChatCard.classList.toggle("is-collapsed", state.lobbyChatCollapsed);
    els.btnToggleLobbyChat.textContent = state.lobbyChatCollapsed ? "🔼 Aç" : "🔽 Küçült";
    if (!state.lobbyChatCollapsed) {
      els.lobbyUnreadBadge.classList.add("hidden");
    }

    els.roomChatPanel.classList.toggle("is-collapsed", state.roomChatCollapsed);
    els.roomChatPanel.classList.toggle("is-expanded", !state.roomChatCollapsed && state.roomChatExpanded);
    els.btnToggleRoomChat.textContent = state.roomChatCollapsed ? "🔼 Aç" : "🔽 Küçült";
    els.btnExpandRoomChat.textContent = state.roomChatExpanded ? "⤡ Normal" : "⤢ Büyüt";
    els.btnExpandRoomChat.classList.toggle("hidden", state.roomChatCollapsed);
    if (!state.roomChatCollapsed) {
      els.roomUnreadBadge.classList.add("hidden");
    }
  }

  // ==================== PROFİL, İSTATİSTİK & ROZETLER ====================

  function syncProfileUi() {
    els.topProfileAvatar.textContent = state.profile.avatar || "🕵️";
    els.topProfileName.textContent = state.profile.name || "Profil";
    els.homeAvatarDisplay.textContent = state.profile.avatar || "🕵️";
    if (!els.inputPlayerName.value && state.profile.name) {
      els.inputPlayerName.value = state.profile.name;
    }
  }

  function openProfileModal() {
    els.profileNameInput.value = state.profile.name || "";
    els.avatarGrid.innerHTML = Engine.AVATARS.map(
      (av) => `<button type="button" class="avatar-opt ${av === state.profile.avatar ? "active" : ""}" data-avatar="${av}">${av}</button>`
    ).join("");

    const s = state.profile.stats;
    const winRate = s.games > 0 ? Math.round((s.wins / s.games) * 100) : 0;
    els.profileStatsGrid.innerHTML = `
      <div class="stat-box"><div class="stat-val">${s.games}</div><div class="stat-lbl">Toplam Oyun</div></div>
      <div class="stat-box"><div class="stat-val">${s.wins}</div><div class="stat-lbl">Galibiyet</div></div>
      <div class="stat-box"><div class="stat-val">%${winRate}</div><div class="stat-lbl">Kazanma Oranı</div></div>
      <div class="stat-box"><div class="stat-val">${s.bestStreak}</div><div class="stat-lbl">En İyi Seri</div></div>
      <div class="stat-box"><div class="stat-val">${s.villagerWins}</div><div class="stat-lbl">Köylü Zaferi</div></div>
      <div class="stat-box"><div class="stat-val">${s.imposterWins}</div><div class="stat-lbl">Imposter Zaferi</div></div>
      <div class="stat-box"><div class="stat-val">${s.lastChanceSaves}</div><div class="stat-lbl">Doğru Tahmin</div></div>
      <div class="stat-box"><div class="stat-val">${s.totalScore}</div><div class="stat-lbl">Toplam Puan</div></div>
    `;

    const badges = Engine.getEarnedBadges(s);
    els.profileBadgesGrid.innerHTML = badges
      .map(
        (b) => `
      <div class="badge-card ${b.unlocked ? "unlocked" : ""}">
        <div style="font-size:1.5rem">${b.icon}</div>
        <div style="font-weight:800;font-size:0.8rem;margin-top:3px">${esc(b.title)}</div>
        <div style="font-size:0.7rem;color:var(--text-muted)">${esc(b.desc)}</div>
      </div>`
      )
      .join("");

    if (!state.profile.history.length) {
      els.profileHistoryList.innerHTML = `<div class="empty-state">Henüz tamamlanmış maç yok.</div>`;
    } else {
      els.profileHistoryList.innerHTML = state.profile.history
        .map(
          (h) => `
        <div class="history-item">
          <span>${h.won ? "🏆" : "❌"} <strong>${h.role === "imposter" ? "Imposter" : "Köylü"}</strong> • ${esc(h.personName || "Gizli Kişi")}</span>
          <span class="muted-small">${esc(h.date || "")}</span>
        </div>`
        )
        .join("");
    }

    els.modalProfile.classList.remove("hidden");
  }

  function recordMatchStats(room) {
    if (!state.myRoleData || !room || room.status !== "finished") return;
    const roundKey = room.id + ":" + room.game_id + ":" + room.round_number;
    if (state.lastRecordedFinishedRound === roundKey) return;
    state.lastRecordedFinishedRound = roundKey;

    const myRole = state.myRoleData.role;
    const won =
      (room.winner_team === "villagers" && myRole === "villager") ||
      (room.winner_team === "imposters" && myRole === "imposter");

    const s = state.profile.stats;
    s.games += 1;
    if (won) {
      s.wins += 1;
      s.streak += 1;
      if (s.streak > s.bestStreak) s.bestStreak = s.streak;
      if (myRole === "villager") s.villagerWins += 1;
      if (myRole === "imposter") s.imposterWins += 1;
      if (myRole === "imposter" && room.last_chance_guess) s.lastChanceSaves += 1;
      s.totalScore += myRole === "imposter" ? 150 : 100;
      AudioFx.playWin();
    } else {
      s.losses += 1;
      s.streak = 0;
      s.totalScore += 15;
      AudioFx.playLose();
    }

    state.profile.history.unshift({
      won,
      role: myRole,
      personName: room.revealed_person_name || "Gizli Kişi",
      date: new Date().toLocaleDateString("tr-TR"),
    });
    state.profile.history = state.profile.history.slice(0, 15);
    RT.saveProfile(state.profile);
  }

  // ==================== GENEL LOBİ & SOHBET ====================

  async function refreshPublicRooms() {
    try {
      const rooms = await RT.listPublicRooms();
      els.publicCountBadge.textContent = String(rooms.length);
      if (!rooms.length) {
        els.publicRoomsList.innerHTML = `<div class="empty-state">Şu an bekleyen açık lobi yok. Hemen <strong>⚡ Hızlı Eşleşme</strong> ile masa aç!</div>`;
        return;
      }
      els.publicRoomsList.innerHTML = rooms
        .map((r) => {
          const cat = People.getCategoryInfo(r.category);
          return `
          <div class="public-room-item">
            <div class="public-room-meta">
              <span class="public-room-title">${r.has_password ? "🔒 " : "🌐 "}${esc(r.name)}</span>
              <span class="public-room-sub">Kod: <strong>${esc(r.code)}</strong> • ${cat.icon} ${esc(cat.label)} • 🕵️ ${r.imposter_count} • 👥 ${r.player_count}/${r.max_players}</span>
            </div>
            <button type="button" class="btn-primary join-public-btn" data-code="${esc(r.code)}" data-pass="${r.has_password ? "1" : "0"}">Katıl</button>
          </div>`;
        })
        .join("");
    } catch (e) {
      els.publicRoomsList.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
    }
  }

  function renderChatMessages(container, messages, isLobby) {
    if (!messages || !messages.length) {
      container.innerHTML = `<div class="empty-state">${isLobby ? "Henüz mesaj yok. Selam ver veya 6 haneli oda kodunu paylaş!" : "Oda sohbeti burada görünür."}</div>`;
      return;
    }

    const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 65;
    container.innerHTML = messages
      .map((m) => {
        const cls = m.channel === "system" ? "system" : m.channel === "ghost" ? "ghost" : "";
        let bodyHtml = esc(m.content);
        if (isLobby) {
          bodyHtml = bodyHtml.replace(/\b(\d{6})\b/g, `<button type="button" class="chat-code-link" data-code="$1">🔑 $1</button>`);
        }
        const ghostTag = m.channel === "ghost" ? " 👻 [Elenen]" : "";
        return `
        <div class="chat-msg ${cls}">
          <div class="chat-msg-head">
            <span class="chat-sender">${esc(m.sender_avatar || "🕵️")} ${esc(m.sender_name)}${ghostTag}</span>
            <span class="chat-time">${formatTime(m.created_at)}</span>
          </div>
          <div>${bodyHtml}</div>
        </div>`;
      })
      .join("");

    if (wasAtBottom) container.scrollTop = container.scrollHeight;
  }

  async function refreshLobbyChat() {
    try {
      const msgs = await RT.fetchLobbyMessages();
      if (state.lobbyChatCollapsed && msgs.length > state.lobbySeenCount) {
        const diff = msgs.length - state.lobbySeenCount;
        els.lobbyUnreadBadge.textContent = String(diff);
        els.lobbyUnreadBadge.classList.remove("hidden");
      } else {
        state.lobbySeenCount = msgs.length;
      }
      renderChatMessages(els.lobbyChatMessages, msgs, true);
    } catch (_) {}
  }

  function enterHomeView() {
    RT.unsubscribeRoom();
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
    state.roomId = null;
    state.myPlayerId = null;
    state.snapshot = null;
    state.myRoleData = null;
    state.lastKnownStatus = null;
    state.lastRenderedSecretKey = null;
    state.lastActionRenderKey = null;

    els.viewRoom.classList.add("hidden");
    els.viewHome.classList.remove("hidden");
    els.topRoomSubtitle.textContent = "10 Kategori • 134 Kişi • Çok Oyunculu";

    refreshPublicRooms();
    refreshLobbyChat();
    RT.subscribeLobby((kind) => {
      if (kind === "rooms" || kind === "poll") refreshPublicRooms();
      if (kind === "chat" || kind === "poll") refreshLobbyChat();
    });
  }

  // ==================== ODA GÖRÜNÜMÜ & OYUN AKIŞI ====================

  async function enterRoomView(roomId, playerId) {
    RT.unsubscribeLobby();
    state.roomId = roomId;
    state.myPlayerId = playerId;
    state.myRoleData = null;
    state.lastKnownStatus = null;
    state.lastRenderedSecretKey = null;
    state.lastActionRenderKey = null;
    state.lastTurnKeyForFocus = null;
    state.roomSeenCount = 0;

    // Sunucu saat farkını ölç (zamanlayıcı takılmasını önler)
    state.serverOffsetMs = await RT.getServerOffsetMs();

    els.viewHome.classList.add("hidden");
    els.viewRoom.classList.remove("hidden");
    syncChatWidgets();

    await refreshRoom();
    RT.subscribeRoom(roomId, () => refreshRoom());

    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(tickTimer, 1000);
  }

  async function refreshRoom() {
    if (!state.roomId) return;
    try {
      const snap = await RT.fetchRoomSnapshot(state.roomId);
      if (!snap) {
        showToast("Oda kapatıldı.", "error");
        enterHomeView();
        return;
      }

      const amIInRoom = snap.players.some((p) => p.id === state.myPlayerId);
      if (!amIInRoom) {
        showToast("Odadan çıkarıldınız veya bağlantınız sona erdi.", "error");
        enterHomeView();
        return;
      }

      state.snapshot = snap;
      const room = snap.room;

      // Rol verisini oyun fazı değiştiğinde veya ilk kez çek
      if (room.status !== "lobby") {
        if (!state.myRoleData || state.lastKnownStatus === "lobby" || state.lastKnownStatus !== room.status) {
          try {
            state.myRoleData = await RT.getMyRole(state.roomId);
          } catch (_) {}
        }
      } else {
        state.myRoleData = null;
        state.lastRenderedSecretKey = null;
      }

      if (state.lastKnownStatus !== room.status) {
        if (room.status === "role_reveal") {
          AudioFx.playRoleReveal(state.myRoleData && state.myRoleData.role === "imposter");
        } else if (room.status === "clues" && state.lastKnownStatus === "role_reveal") {
          AudioFx.playTurn();
        } else if (room.status === "voting") {
          AudioFx.playVote();
        } else if (room.status === "finished") {
          recordMatchStats(room);
        }
        state.lastKnownStatus = room.status;
      }

      renderRoom();
      maybeRunBotTurn();
    } catch (e) {
      console.error(e);
    }
  }

  async function maybeRunBotTurn() {
    if (!state.snapshot || state.botTurnLock) return;
    const { room, players, votes } = state.snapshot;
    if (room.host_player_id !== state.myPlayerId) return;

    const hasBots = players.some((p) => p.is_bot && p.is_alive);
    if (!hasBots) return;

    let shouldRun = false;
    if (room.status === "clues") {
      const turnP = players.find((p) => p.id === room.current_turn_player_id);
      if (turnP && turnP.is_bot) shouldRun = true;
    } else if (room.status === "voting") {
      const rVotes = votes.filter((v) => v.round_number === room.round_number);
      const unvotedBot = players.some((p) => p.is_bot && p.is_alive && !rVotes.some((v) => v.voter_id === p.id));
      if (unvotedBot) shouldRun = true;
    } else if (room.status === "last_chance") {
      const lcP = players.find((p) => p.id === room.last_chance_player_id);
      if (lcP && lcP.is_bot) shouldRun = true;
    }

    if (!shouldRun) return;
    state.botTurnLock = true;
    setTimeout(async () => {
      try {
        const person = state.currentSecretPersonForHost;
        const botClues = People.getBotCluesForPerson(person);
        await RT.runBotTurn(state.roomId, botClues.villager, botClues.imposter);
        await refreshRoom();
      } catch (_) {
      } finally {
        state.botTurnLock = false;
      }
    }, 1200);
  }

  function tickTimer() {
    if (!state.snapshot || !state.snapshot.room) return;
    const room = state.snapshot.room;
    if (!room.phase_ends_at || room.status === "lobby" || room.status === "finished") {
      els.timerPill.classList.add("hidden");
      return;
    }

    const leftMs = new Date(room.phase_ends_at).getTime() - serverNowMs();
    const secs = Math.max(0, Math.ceil(leftMs / 1000));
    els.timerPill.classList.remove("hidden");
    els.timerText.textContent = String(secs).padStart(2, "0");

    if (secs <= 5 && secs > 0) AudioFx.playAlert();

    if (leftMs <= -350 && !state.advanceLock) {
      state.advanceLock = true;
      RT.advancePhase(state.roomId)
        .then(() => refreshRoom())
        .catch(() => {})
        .finally(() => {
          setTimeout(() => {
            state.advanceLock = false;
          }, 1500);
        });
    }
  }

  function renderRoom() {
    const snap = state.snapshot;
    if (!snap) return;
    const { room, players, clues, votes, messages } = snap;
    const me = players.find((p) => p.id === state.myPlayerId);
    const isHost = room.host_player_id === state.myPlayerId;

    els.roomCodeText.textContent = room.code;
    els.topRoomSubtitle.textContent = `${room.name} • Kod: ${room.code}`;

    const phaseLabels = {
      lobby: "⏳ Lobi",
      role_reveal: "🎭 Rol Dağıtımı",
      clues: `✍️ İpucu Turu ${room.current_clue_round}/${room.total_clue_rounds}`,
      voting: "🗳️ Tartışma & Oylama",
      last_chance: "⚡ Imposter Son Şansı",
      finished: "🏆 Tur Tamamlandı",
    };
    els.phasePill.textContent = phaseLabels[room.status] || room.status;

    const aliveCount = players.filter((p) => p.is_alive).length;
    const revealedImpDead = players.filter((p) => !p.is_alive && p.revealed_role === "imposter").length;
    const approxImpLeft = Math.max(0, room.imposter_count - revealedImpDead);
    if (room.status !== "lobby") {
      els.alivePill.classList.remove("hidden");
      els.alivePill.textContent = `👥 ${aliveCount} Hayatta • 🕵️ ${approxImpLeft} Imposter`;
    } else {
      els.alivePill.classList.add("hidden");
    }

    // Sohbet filtresi + okunmamış sayacı
    const visibleMessages = messages.filter((m) => {
      if (m.channel !== "ghost") return true;
      return room.status === "finished" || room.status === "lobby" || (me && !me.is_alive);
    });
    const isGhostMode = me && !me.is_alive && ["role_reveal", "clues", "voting", "last_chance"].includes(room.status);
    const baseTitle = isGhostMode ? "👻 Hayalet Sohbeti" : "💬 Oda Sohbeti";
    els.roomChatTitle.firstChild.textContent = baseTitle + " ";
    els.roomChatInput.placeholder = isGhostMode ? "Sadece elenenler görebilir..." : "Oda sohbetine yaz...";

    if (state.roomChatCollapsed && visibleMessages.length > state.roomSeenCount) {
      els.roomUnreadBadge.textContent = String(visibleMessages.length - state.roomSeenCount);
      els.roomUnreadBadge.classList.remove("hidden");
    } else {
      state.roomSeenCount = visibleMessages.length;
    }
    renderChatMessages(els.roomChatMessages, visibleMessages, false);

    if (room.status === "lobby") {
      els.stageLobby.classList.remove("hidden");
      els.stageGame.classList.add("hidden");
      renderLobbyStage(room, players, me, isHost);
    } else {
      els.stageLobby.classList.add("hidden");
      els.stageGame.classList.remove("hidden");
      renderGameStage(room, players, clues, votes, me, isHost);
    }
    tickTimer();
  }

  function renderLobbyStage(room, players, me, isHost) {
    els.lobbyPlayerCount.textContent = `${players.length}/${room.max_players}`;
    els.hostBadgeText.textContent = isHost ? "👑 Kurucu Sensin" : "👁️ Sadece Kurucu Düzenler";
    els.btnAddBot.classList.toggle("hidden", !isHost || players.length >= room.max_players);

    if (me) {
      els.btnToggleReady.textContent = me.is_ready ? "✅ Hazırsın" : "⏳ Hazırım De";
      els.btnToggleReady.classList.toggle("ready-on", Boolean(me.is_ready));
    }

    els.lobbyPlayersGrid.innerHTML = players
      .map((p) => {
        const hostCrown = p.id === room.host_player_id ? "👑 " : p.is_bot ? "🤖 " : "";
        const kickBtn =
          isHost && p.id !== state.myPlayerId
            ? `<button type="button" class="btn-mini btn-danger kick-btn" data-pid="${p.id}" title="Lobiden Çıkar">✕</button>`
            : "";
        return `
        <div class="lobby-player-card ${p.id === state.myPlayerId ? "is-me" : ""}">
          <div class="lobby-player-info">
            <span class="player-avatar-lg">${esc(p.avatar)}</span>
            <div style="min-width:0">
              <div class="player-name-trunc">${hostCrown}${esc(p.name)}</div>
              <div class="player-sub-badge">${p.is_ready ? "✅ Hazır" : "⏳ Bekliyor"} • ${p.score}p</div>
            </div>
          </div>
          ${kickBtn}
        </div>`;
      })
      .join("");

    // Ayarları senkronize et (Imposter sayısı gerçek oyuncu veya oda limitine göre net)
    els.roomMaxPlayers.value = String(room.max_players);
    const basis = Math.max(3, players.length >= 3 ? players.length : room.max_players);
    populateImposterOptions(els.roomImposterCount, basis, room.imposter_count);
    els.roomCategory.value = room.category || "all";
    els.roomClueRounds.value = String(room.total_clue_rounds);
    els.roomClueSeconds.value = String(room.clue_seconds);
    els.roomVoteSeconds.value = String(room.vote_seconds);
    els.roomShowCategory.checked = Boolean(room.show_category_to_imposter);
    els.roomLastChance.checked = Boolean(room.allow_last_chance);
    els.roomIsPublic.checked = Boolean(room.is_public);

    document.querySelectorAll(".host-only").forEach((el) => {
      el.disabled = !isHost;
    });

    const canStart = isHost && players.length >= 3;
    els.btnStartGame.classList.toggle("hidden", !isHost);
    els.btnStartGame.disabled = !canStart;
    const effectiveImp = Engine.clampImposterCount(room.imposter_count, Math.max(3, players.length));
    els.startHintText.textContent =
      players.length < 3
        ? `Başlamak için en az ${3 - players.length} oyuncu daha gerekli. (Tek başına denemek için "🤖 Bot Ekle" kullanabilirsin!)`
        : isHost
        ? `${players.length} oyuncu hazır • ${effectiveImp} Imposter ile başlatabilirsin.`
        : "Lobi kurucusunun oyunu başlatması bekleniyor...";
  }

  /**
   * Yanıp sönmeyi (flicker) tamamen önleyen önbellekli Gizli Kişi Kartı.
   * Yalnızca kişi/rol/durum değiştiğinde yeniden çizilir!
   */
  async function renderSecretPersonCard(room) {
    const roleData = state.myRoleData;
    const isFinished = room.status === "finished";
    const personId = isFinished ? room.revealed_person_id : roleData && roleData.person_id;
    const isImposter = roleData && roleData.role === "imposter";

    els.secretRoleCard.classList.toggle("role-villager", !isImposter);
    els.secretRoleCard.classList.toggle("role-imposter", Boolean(isImposter));
    els.secretCardBody.classList.toggle("is-masked", state.isCardMasked && !isFinished);
    els.btnTogglePrivacy.textContent = state.isCardMasked ? "👁️ Göster" : "🙈 Gizle";

    const renderKey = `${room.game_id}:${isFinished}:${isImposter}:${personId}:${roleData ? roleData.category : ""}`;
    if (state.lastRenderedSecretKey === renderKey) return;
    state.lastRenderedSecretKey = renderKey;

    const person = personId ? People.getPersonById(personId) : null;

    if (isFinished && person) {
      els.roleBadge.textContent = "🎭 TURUN GİZLİ KİŞİSİ AÇIKLANDI";
    } else if (isImposter) {
      els.roleBadge.textContent = "🕵️ SEN IMPOSTER'SIN! (Blöf Yap veya İsmi Tahmin Et)";
    } else {
      els.roleBadge.textContent = "🛡️ SEN KÖYLÜSÜN (Ortak Kişiyi Biliyorsun)";
    }

    if (isImposter && !isFinished) {
      const catInfo = roleData.category ? People.getCategoryInfo(roleData.category) : null;
      const fellows = (roleData.fellow_imposters || []).map((f) => `${f.avatar} ${f.name}`).join(", ");
      els.secretCardBody.innerHTML = `
        <div class="imposter-brief">
          <div class="imposter-icon-box">🕵️</div>
          <div>
            <div class="person-name">Gizli Kişiyi Bilmiyorsun!</div>
            <p class="person-bio" style="margin-top:4px">
              Diğer oyuncuların yazdığı özellikleri dikkatle oku, inandırıcı bir ipucu yaz. Kişiyi çözdüğünde aşağıdaki <strong>"🎯 Tahmin Et"</strong> kutusundan doğru bilirsen anında kazanırsın!
            </p>
            <div class="trait-pills" style="margin-top:7px">
              ${catInfo ? `<span class="trait-pill">Kategori: ${catInfo.icon} ${esc(catInfo.label)}</span>` : `<span class="trait-pill">Kategori İpucu: Kapalı</span>`}
              ${fellows ? `<span class="trait-pill">Diğer Imposter: ${esc(fellows)}</span>` : ""}
            </div>
          </div>
        </div>`;
      return;
    }

    if (person) {
      const cat = People.getCategoryInfo(person.category);
      const fallbackUrl = People.buildFallbackSvgDataUrl(person);
      els.secretCardBody.innerHTML = `
        <div class="person-dossier">
          <div class="person-photo-wrap">
            <img id="secretPersonImg" src="${fallbackUrl}" alt="${esc(person.name)}" />
          </div>
          <div class="person-info">
            <div class="person-name-row">
              <span class="person-name">${esc(person.name)}</span>
              <span class="mini-tag">${cat.icon} ${esc(cat.label)}</span>
            </div>
            <div class="person-meta-line">💼 ${esc(person.profession)} • 🎂 ${esc(person.era)} • 📍 ${esc(person.origin)}</div>
            <div class="trait-pills">
              ${person.traits.map((t) => `<span class="trait-pill">✨ ${esc(t)}</span>`).join("")}
            </div>
            <p class="person-bio">${esc(person.bio)}</p>
          </div>
        </div>`;

      const imgUrl = await People.resolvePersonImage(person);
      const imgEl = document.getElementById("secretPersonImg");
      if (imgEl && imgUrl && imgUrl !== fallbackUrl) {
        imgEl.onerror = () => {
          imgEl.src = fallbackUrl;
        };
        imgEl.src = imgUrl;
      }
    } else {
      els.secretCardBody.innerHTML = `<div class="empty-state">Rol kartı hazırlanıyor...</div>`;
    }
  }

  function renderGameStage(room, players, clues, votes, me, isHost) {
    renderSecretPersonCard(room);

    // 1. Eleme sonuç banner'ı
    if (room.last_eliminated_name && room.status !== "finished") {
      const isImpElim = room.last_eliminated_role === "imposter";
      els.elimBanner.classList.remove("hidden");
      els.elimBanner.innerHTML = `<span>${isImpElim ? "🎯" : "😱"} <strong>${esc(room.last_eliminated_name)}</strong> elendi! Gerçek rolü: <strong>${isImpElim ? "IMPOSTER!" : "Köylü"}</strong></span>`;
    } else {
      els.elimBanner.classList.add("hidden");
    }

    // Mevcut oyundaki TÜM turların ipuçları (eleme sonrası önceki ipuçları kaybolmaz!)
    const gameClues = clues.filter((c) => (c.game_id ? c.game_id === room.game_id : c.round_number === room.round_number));
    const roundVotes = votes.filter((v) => v.round_number === room.round_number);
    els.roundProgressBadge.textContent = `Oyun #${room.game_id || 1} • İpucu ${room.current_clue_round}/${room.total_clue_rounds}`;

    // 2. SABİT İPUCU YAZMA KUTUSU (Polling geldiğinde ASLA input'u sıfırlamaz!)
    const isMyTurn = room.status === "clues" && room.current_turn_player_id === state.myPlayerId && me && me.is_alive;
    els.clueComposerCard.classList.toggle("hidden", !isMyTurn);
    if (isMyTurn) {
      const turnKey = `${room.game_id}:${room.round_number}:${room.current_clue_round}:${state.myPlayerId}`;
      if (state.lastTurnKeyForFocus !== turnKey) {
        state.lastTurnKeyForFocus = turnKey;
        els.clueInput.value = "";
        els.clueCharCount.textContent = "0/90";
        els.clueSpoilerWarn.classList.add("hidden");
        AudioFx.playTurn();
        setTimeout(() => els.clueInput.focus(), 60);
      }
    }

    // 3. SABİT IMPOSTER CANLI "TAHMİN ET" KUTUSU (Oyun içinde her an + Son Şansta!)
    const isImposter = state.myRoleData && state.myRoleData.role === "imposter";
    const canGuessLive = isImposter && me && me.is_alive && (room.status === "clues" || room.status === "voting");
    const canGuessLastChance = room.status === "last_chance" && room.last_chance_player_id === state.myPlayerId;
    const showGuessCard = canGuessLive || canGuessLastChance;
    els.imposterGuessCard.classList.toggle("hidden", !showGuessCard);
    if (showGuessCard) {
      populatePeopleDatalist(room.category);
      if (canGuessLastChance) {
        els.imposterGuessTitle.textContent = "⚡ SON ŞANS! Gizli Kişiyi Doğru Bilirsen Oyunu Çalarsın!";
        els.imposterGuessHint.innerHTML = "Yakalandın ama son bir hakkın var! Gizli kişinin adını yaz veya listeden seç.";
        els.imposterGuessBody.classList.remove("hidden");
      } else {
        els.imposterGuessTitle.textContent = "🎯 IMPOSTER TAHMİN ET (Doğru Bilirsen Anında Kazanırsın!)";
        els.imposterGuessHint.innerHTML = "İpuçlarından gizli kişiyi çözdüysen adını yaz veya listeden seç! <strong>Doğru bilirsen anında kazanırsın</strong>; yanlış bilirsen deşifre olup elenirsin.";
        els.imposterGuessBody.classList.toggle("hidden", !state.guessPanelOpen);
      }
    }

    // 4. FAZ DURUM / OYLAMA / PODYUM ALANI (Gereksiz yeniden çizimi önler)
    const myVoteRow = roundVotes.find((v) => v.voter_id === state.myPlayerId);
    const actionKey = [
      room.status,
      room.current_turn_player_id,
      roundVotes.length,
      myVoteRow ? String(myVoteRow.target_id) : "none",
      isHost,
      me ? me.is_alive : false,
      room.winner_team,
      room.last_chance_player_id,
    ].join("|");

    if (state.lastActionRenderKey !== actionKey) {
      state.lastActionRenderKey = actionKey;
      renderActionBanner(room, players, roundVotes, me, isHost);
    }

    // 5. MASA OYUNCULARI & BİRİKEN İPUÇLARI
    const voteCounts = new Map();
    if (room.status === "voting" || room.status === "finished") {
      for (const v of roundVotes) {
        if (v.target_id) voteCounts.set(v.target_id, (voteCounts.get(v.target_id) || 0) + 1);
      }
    }

    els.tablePlayersGrid.innerHTML = players
      .map((p) => {
        const pClues = gameClues.filter((c) => c.player_id === p.id);
        const isTurn = room.status === "clues" && room.current_turn_player_id === p.id;
        const roleTag = p.revealed_role
          ? p.revealed_role === "imposter"
            ? `<span class="mini-tag" style="color:#fca5a5;border-color:#ef4444">🕵️ Imposter</span>`
            : `<span class="mini-tag" style="color:#6ee7b7;border-color:#10b981">🛡️ Köylü</span>`
          : p.is_alive
          ? `<span class="mini-tag">${p.score}p</span>`
          : `<span class="mini-tag">👻 Elendi</span>`;
        const vCount = voteCounts.get(p.id) || 0;
        const voteTag = vCount > 0 ? `<span class="mini-tag" style="color:var(--accent)">🗳️ ${vCount} oy</span>` : "";

        const cluesHtml = pClues.length
          ? pClues.map((c, idx) => `<div class="clue-bubble"><span class="clue-round-tag">#${idx + 1}</span>${esc(c.content)}</div>`).join("")
          : `<div class="muted-small" style="font-style:italic">${isTurn ? "✍️ İpucu yazıyor..." : "Henüz ipucu yok"}</div>`;

        return `
        <div class="seat-card ${isTurn ? "active-turn" : ""} ${!p.is_alive ? "eliminated" : ""}">
          <div class="seat-head">
            <div style="display:flex;align-items:center;gap:6px;min-width:0">
              <span>${esc(p.avatar)}</span>
              <strong class="player-name-trunc">${esc(p.name)}${p.id === state.myPlayerId ? " (Sen)" : ""}</strong>
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap">${voteTag}${roleTag}</div>
          </div>
          <div class="seat-clues">${cluesHtml}</div>
        </div>`;
      })
      .join("");
  }

  function renderActionBanner(room, players, roundVotes, me, isHost) {
    if (room.status === "role_reveal") {
      els.actionBanner.innerHTML = `
        <div class="podium-header">
          <div>
            <strong>🎬 Roller dağıtıldı!</strong>
            <p class="muted-small">Kartını incele; birkaç saniye içinde sırayla ipucu yazma turu başlayacak.</p>
          </div>
          ${isHost ? `<button id="btnSkipReveal" type="button" class="btn-primary btn-glow">⏭️ Hemen İpucu Turuna Geç</button>` : ""}
        </div>`;
      const btnSkip = document.getElementById("btnSkipReveal");
      if (btnSkip) {
        btnSkip.addEventListener("click", async () => {
          try {
            await RT.skipReveal(state.roomId);
            await refreshRoom();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    } else if (room.status === "clues") {
      const turnPlayer = players.find((p) => p.id === room.current_turn_player_id);
      if (room.current_turn_player_id === state.myPlayerId && me && me.is_alive) {
        els.actionBanner.innerHTML = `✍️ Yukarıdaki <strong>İpucu Yaz</strong> kutusundan özelliğini gönder!`;
      } else {
        els.actionBanner.innerHTML = `⏳ <strong>${esc(turnPlayer ? turnPlayer.avatar + " " + turnPlayer.name : "Oyuncu")}</strong> ipucunu yazıyor... Sıra sana gelince üstte yazma kutusu açılacak.`;
      }
    } else if (room.status === "voting") {
      const alivePlayers = players.filter((p) => p.is_alive);
      const myVoteRow = roundVotes.find((v) => v.voter_id === state.myPlayerId);
      if (me && !me.is_alive) {
        els.actionBanner.innerHTML = `👻 Elendiğin için bu oylamada oy kullanamazsın. (${roundVotes.length}/${alivePlayers.length} oy verildi)`;
      } else {
        const buttons = alivePlayers
          .filter((p) => p.id !== state.myPlayerId)
          .map((p) => {
            const sel = myVoteRow && myVoteRow.target_id === p.id ? "selected" : "";
            return `<button type="button" class="vote-btn ${sel}" data-vote-target="${p.id}">${esc(p.avatar)} ${esc(p.name)}</button>`;
          })
          .join("");
        const skipSel = myVoteRow && myVoteRow.target_id === null ? "selected" : "";
        els.actionBanner.innerHTML = `
          <div><strong>🗳️ OYLAMA ZAMANI!</strong> Sence aranızdaki Imposter kim? (${roundVotes.length}/${alivePlayers.length} oy) ${myVoteRow ? "• ✅ Oyun kaydedildi" : ""}</div>
          <div class="vote-grid">
            ${buttons}
            <button type="button" class="vote-btn ${skipSel}" data-vote-target="">🤷 Pas Geç</button>
          </div>`;
        els.actionBanner.querySelectorAll(".vote-btn").forEach((btn) => {
          btn.addEventListener("click", async () => {
            try {
              const target = btn.getAttribute("data-vote-target") || null;
              await RT.castVote(state.roomId, target);
              AudioFx.playVote();
              showToast("Oyunuz kaydedildi!", "success");
              await refreshRoom();
            } catch (err) {
              showToast(err.message, "error");
            }
          });
        });
      }
    } else if (room.status === "last_chance") {
      const impPlayer = players.find((p) => p.id === room.last_chance_player_id);
      if (room.last_chance_player_id === state.myPlayerId) {
        els.actionBanner.innerHTML = `⚡ Yukarıdaki <strong>Son Şans Tahmin Et</strong> kutusundan gizli kişinin adını gönder!`;
      } else {
        els.actionBanner.innerHTML = `⚡ <strong>${esc(impPlayer ? impPlayer.name : "Imposter")}</strong> yakalandı! Şimdi gizli kişiyi tahmin etmeye çalışıyor...`;
      }
    } else if (room.status === "finished") {
      const winTitle = room.winner_team === "villagers" ? "🏆 KÖYLÜLER KAZANDI!" : "🕵️ IMPOSTER'LAR KAZANDI!";
      const hostBtns = isHost
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
             <button id="btnPlayAgainQuick" type="button" class="btn-primary btn-glow">🎬 Hemen Yeni Tur Başlat</button>
             <button id="btnBackToLobby" type="button" class="btn-secondary">⚙️ Ayarlar / Lobiye Dön</button>
           </div>`
        : `<span class="muted-small">Kurucunun yeni turu başlatması bekleniyor...</span>`;
      els.actionBanner.innerHTML = `
        <div class="podium-box">
          <div class="podium-header">
            <div>
              <h3 style="font-size:1.1rem">${winTitle}</h3>
              <p class="muted-small">${esc(room.win_reason || "")}</p>
            </div>
            ${hostBtns}
          </div>
        </div>`;
      const btnAgain = document.getElementById("btnPlayAgainQuick");
      const btnBack = document.getElementById("btnBackToLobby");
      if (btnAgain) btnAgain.addEventListener("click", startNewRoundAsHost);
      if (btnBack) {
        btnBack.addEventListener("click", async () => {
          try {
            await RT.returnToLobby(state.roomId);
            await refreshRoom();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    }
  }

  async function startNewRoundAsHost() {
    if (!state.snapshot) return;
    const room = state.snapshot.room;
    const person = People.pickRandomPerson(room.category, state.usedPersonIds);
    state.currentSecretPersonForHost = person;
    state.usedPersonIds.push(person.id);
    if (state.usedPersonIds.length > 40) state.usedPersonIds.shift();
    try {
      await RT.startRound(state.roomId, person);
      await refreshRoom();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  // ==================== OLAY DİNLEYİCİLERİ ====================

  function bindEvents() {
    // Sekmeler
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        AudioFx.playClick();
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.tab;
        $("tabCreate").classList.toggle("hidden", tab !== "create");
        $("tabJoin").classList.toggle("hidden", tab !== "join");
        $("tabPublic").classList.toggle("hidden", tab !== "public");
        if (tab === "public") refreshPublicRooms();
      });
    });

    els.createMaxPlayers.addEventListener("change", () => {
      populateImposterOptions(els.createImposterCount, Number(els.createMaxPlayers.value));
    });

    // Hızlı Eşleşme
    els.btnQuickMatch.addEventListener("click", async () => {
      const name = ensurePlayerName();
      if (!name) return;
      AudioFx.playClick();
      els.btnQuickMatch.disabled = true;
      try {
        const res = await RT.quickMatch({ playerName: name, avatar: state.profile.avatar });
        showToast("Hızlı lobiye bağlandın! Kod: " + res.code, "success");
        await enterRoomView(res.room_id, res.player_id);
      } catch (e) {
        showToast(e.message, "error");
      } finally {
        els.btnQuickMatch.disabled = false;
      }
    });

    // Oda Kur
    els.btnCreateRoom.addEventListener("click", async () => {
      const name = ensurePlayerName();
      if (!name) return;
      AudioFx.playClick();
      els.btnCreateRoom.disabled = true;
      try {
        const res = await RT.createRoom({
          playerName: name,
          avatar: state.profile.avatar,
          roomName: els.createRoomName.value.trim(),
          isPublic: els.createIsPublic.checked,
          password: els.createPassword.value,
          maxPlayers: Number(els.createMaxPlayers.value),
          imposterCount: Number(els.createImposterCount.value),
          category: els.createCategory.value,
          totalClueRounds: Number(els.createClueRounds.value),
          clueSeconds: Number(els.createClueSeconds.value),
          voteSeconds: Number(els.createVoteSeconds.value),
          showCategoryToImposter: els.createShowCategory.checked,
          allowLastChance: els.createLastChance.checked,
        });
        showToast("Oda kuruldu! Kod: " + res.code, "success");
        await enterRoomView(res.room_id, res.player_id);
      } catch (e) {
        showToast(e.message, "error");
      } finally {
        els.btnCreateRoom.disabled = false;
      }
    });

    // Kodla Katıl
    els.btnJoinRoom.addEventListener("click", async () => {
      const name = ensurePlayerName();
      if (!name) return;
      const code = RT.normalizeCode(els.joinRoomCode.value);
      if (code.length !== 6) return showToast("6 haneli geçerli bir oda kodu girin.", "error");
      AudioFx.playClick();
      els.btnJoinRoom.disabled = true;
      try {
        const res = await RT.joinRoom({
          code,
          playerName: name,
          avatar: state.profile.avatar,
          password: els.joinRoomPassword.value,
        });
        await enterRoomView(res.room_id, res.player_id);
      } catch (e) {
        showToast(e.message, "error");
      } finally {
        els.btnJoinRoom.disabled = false;
      }
    });

    // Açık Lobiden Katıl
    els.publicRoomsList.addEventListener("click", async (e) => {
      const btn = e.target.closest(".join-public-btn");
      if (!btn) return;
      const name = ensurePlayerName();
      if (!name) return;
      const code = btn.dataset.code;
      let pass = null;
      if (btn.dataset.pass === "1") {
        pass = window.prompt("Bu oda şifreli. Oda şifresini girin:");
        if (pass === null) return;
      }
      try {
        const res = await RT.joinRoom({ code, playerName: name, avatar: state.profile.avatar, password: pass });
        await enterRoomView(res.room_id, res.player_id);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    els.btnRefreshRooms.addEventListener("click", refreshPublicRooms);

    // Sabit İpucu Yazma Formu (Canlı karakter + anti-spoiler uyarısı)
    els.clueInput.addEventListener("input", () => {
      const val = els.clueInput.value || "";
      els.clueCharCount.textContent = `${val.length}/90`;
      const myPerson = state.myRoleData && state.myRoleData.person_id ? People.getPersonById(state.myRoleData.person_id) : null;
      const isSpoiler = Boolean(myPerson && Engine.containsSecretPersonName(val, myPerson.name));
      els.clueSpoilerWarn.classList.toggle("hidden", !isSpoiler);
    });

    els.clueSubmitForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.roomId) return;
      const val = String(els.clueInput.value || "").trim();
      if (val.length < 2) return showToast("En az 2 karakterli bir özellik yazın.", "error");
      try {
        Profanity.assertCleanClue(val);
        const myPerson = state.myRoleData && state.myRoleData.person_id ? People.getPersonById(state.myRoleData.person_id) : null;
        if (myPerson && Engine.containsSecretPersonName(val, myPerson.name)) {
          return showToast("Gizli kişinin adını doğrudan yazamazsınız! Özelliğini söyleyin.", "error");
        }
        els.btnSubmitClue.disabled = true;
        await RT.submitClue(state.roomId, val);
        els.clueInput.value = "";
        els.clueCharCount.textContent = "0/90";
        AudioFx.playClue();
        showToast("İpucun masaya eklendi!", "success");
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        els.btnSubmitClue.disabled = false;
      }
    });

    // Sabit Imposter "Tahmin Et" Formu
    els.btnToggleGuessPanel.addEventListener("click", () => {
      state.guessPanelOpen = !state.guessPanelOpen;
      els.imposterGuessBody.classList.toggle("hidden", !state.guessPanelOpen);
    });

    els.imposterGuessForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.roomId) return;
      const txt = String(els.imposterGuessInput.value || "").trim();
      if (txt.length < 2) return showToast("Tahmin için bir kişi adı yazın veya seçin.", "error");
      const matched = People.getAllPeople().find((p) => Engine.isGuessMatchingPerson(txt, p.name));
      els.btnSubmitGuess.disabled = true;
      try {
        const res = await RT.guessPerson(state.roomId, matched ? matched.id : null, txt);
        els.imposterGuessInput.value = "";
        if (res && res.correct) {
          showToast("🎯 DOĞRU TAHMİN! Oyunu kazandın!", "success");
        } else {
          showToast("💥 Yanlış tahmin! Deşifre oldun.", "error");
        }
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        els.btnSubmitGuess.disabled = false;
      }
    });

    // Bot Ekle (Kurucu)
    els.btnAddBot.addEventListener("click", async () => {
      if (!state.roomId || !state.snapshot) return;
      const used = new Set(state.snapshot.players.map((p) => p.name));
      const nextName = BOT_NAMES.find((n) => !used.has(n)) || "Bot " + Math.floor(10 + Math.random() * 89);
      try {
        await RT.addBot(state.roomId, nextName, "🤖");
        AudioFx.playClick();
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Sohbet Küçült / Büyüt
    els.btnToggleLobbyChat.addEventListener("click", () => {
      state.lobbyChatCollapsed = !state.lobbyChatCollapsed;
      if (!state.lobbyChatCollapsed) els.lobbyUnreadBadge.classList.add("hidden");
      syncChatWidgets();
    });

    els.btnToggleRoomChat.addEventListener("click", () => {
      state.roomChatCollapsed = !state.roomChatCollapsed;
      if (!state.roomChatCollapsed) els.roomUnreadBadge.classList.add("hidden");
      syncChatWidgets();
    });

    els.btnExpandRoomChat.addEventListener("click", () => {
      state.roomChatExpanded = !state.roomChatExpanded;
      syncChatWidgets();
    });

    // Genel Lobi Sohbeti
    els.lobbyChatForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = ensurePlayerName();
      if (!name) return;
      const content = els.lobbyChatInput.value.trim();
      if (!content) return;
      try {
        await RT.sendMessage({ roomId: null, senderName: name, senderAvatar: state.profile.avatar, channel: "lobby", content });
        els.lobbyChatInput.value = "";
        refreshLobbyChat();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    els.lobbyChatMessages.addEventListener("click", (e) => {
      const btn = e.target.closest(".chat-code-link");
      if (!btn) return;
      els.joinRoomCode.value = btn.dataset.code;
      document.querySelector('.tab-btn[data-tab="join"]').click();
      els.joinRoomCode.focus();
      showToast("Oda kodu dolduruldu: " + btn.dataset.code, "success");
    });

    // Oda Sohbeti
    els.roomChatForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!state.roomId) return;
      const content = els.roomChatInput.value.trim();
      if (!content) return;
      try {
        await RT.sendMessage({ roomId: state.roomId, content });
        els.roomChatInput.value = "";
        refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Oda İçi Ayarlar (Kurucu)
    const syncHostSettings = async () => {
      if (!state.roomId) return;
      const maxP = Number(els.roomMaxPlayers.value);
      populateImposterOptions(els.roomImposterCount, maxP, Number(els.roomImposterCount.value));
      try {
        await RT.updateSettings(state.roomId, {
          max_players: maxP,
          imposter_count: Number(els.roomImposterCount.value),
          category: els.roomCategory.value,
          total_clue_rounds: Number(els.roomClueRounds.value),
          clue_seconds: Number(els.roomClueSeconds.value),
          vote_seconds: Number(els.roomVoteSeconds.value),
          show_category_to_imposter: els.roomShowCategory.checked,
          allow_last_chance: els.roomLastChance.checked,
          is_public: els.roomIsPublic.checked,
        });
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      }
    };

    [
      els.roomMaxPlayers,
      els.roomImposterCount,
      els.roomCategory,
      els.roomClueRounds,
      els.roomClueSeconds,
      els.roomVoteSeconds,
      els.roomShowCategory,
      els.roomLastChance,
      els.roomIsPublic,
    ].forEach((el) => el.addEventListener("change", syncHostSettings));

    els.btnToggleReady.addEventListener("click", async () => {
      if (!state.roomId) return;
      try {
        AudioFx.playClick();
        await RT.toggleReady(state.roomId);
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    els.lobbyPlayersGrid.addEventListener("click", async (e) => {
      const btn = e.target.closest(".kick-btn");
      if (!btn || !state.roomId) return;
      try {
        await RT.kickPlayer(state.roomId, btn.dataset.pid);
        showToast("Oyuncu lobiden çıkarıldı.");
        await refreshRoom();
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    els.btnStartGame.addEventListener("click", startNewRoundAsHost);

    // Davet, Kod, WhatsApp, Gizlilik, Ayrıl
    els.roomCodePill.addEventListener("click", () => {
      if (!state.snapshot) return;
      navigator.clipboard?.writeText(state.snapshot.room.code).catch(() => {});
      showToast("Oda kodu kopyalandı: " + state.snapshot.room.code, "success");
    });

    els.btnCopyInvite.addEventListener("click", () => {
      if (!state.snapshot) return;
      const code = state.snapshot.room.code;
      const url = `${window.location.origin}${window.location.pathname}?oda=${code}`;
      navigator.clipboard?.writeText(url).catch(() => {});
      showToast("Davet linki kopyalandı! Kod: " + code, "success");
    });

    els.btnWhatsappInvite.addEventListener("click", () => {
      if (!state.snapshot) return;
      const code = state.snapshot.room.code;
      const url = `${window.location.origin}${window.location.pathname}?oda=${code}`;
      const text = `🕵️ Kim Bu? — Imposter oyununa gel!\nOda Kodu: ${code}\nKatıl: ${url}`;
      window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
    });

    els.btnTogglePrivacy.addEventListener("click", () => {
      state.isCardMasked = !state.isCardMasked;
      els.secretCardBody.classList.toggle("is-masked", state.isCardMasked);
      els.btnTogglePrivacy.textContent = state.isCardMasked ? "👁️ Göster" : "🙈 Gizle";
    });

    els.btnLeaveRoom.addEventListener("click", async () => {
      if (!state.roomId) return;
      try {
        await RT.leaveRoom(state.roomId);
      } catch (_) {}
      enterHomeView();
    });

    els.btnHomeNav.addEventListener("click", async () => {
      AudioFx.playClick();
      if (state.roomId) {
        try {
          await RT.leaveRoom(state.roomId);
        } catch (_) {}
        enterHomeView();
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
        refreshPublicRooms();
      }
    });

    els.btnTheme.addEventListener("click", toggleTheme);
    els.btnSound.addEventListener("click", () => {
      const m = AudioFx.toggleMute();
      els.btnSound.textContent = m ? "🔇" : "🔊";
    });
    els.btnHowToPlay.addEventListener("click", () => els.modalRules.classList.remove("hidden"));
    els.btnProfile.addEventListener("click", openProfileModal);
    els.btnPickAvatarQuick.addEventListener("click", openProfileModal);

    document.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", () => {
        const target = $(el.dataset.close);
        if (target) target.classList.add("hidden");
      });
    });

    els.avatarGrid.addEventListener("click", (e) => {
      const btn = e.target.closest(".avatar-opt");
      if (!btn) return;
      state.profile.avatar = btn.dataset.avatar;
      RT.saveProfile(state.profile);
      syncProfileUi();
      els.avatarGrid.querySelectorAll(".avatar-opt").forEach((b) => b.classList.toggle("active", b === btn));
    });

    els.btnSaveProfile.addEventListener("click", () => {
      const clean = RT.sanitizeName(els.profileNameInput.value);
      if (clean.length < 2) return showToast("Oyuncu adı en az 2 karakter olmalıdır.", "error");
      try {
        Profanity.assertCleanName(clean);
      } catch (err) {
        return showToast(err.message, "error");
      }
      state.profile.name = clean;
      RT.saveProfile(state.profile);
      els.inputPlayerName.value = clean;
      syncProfileUi();
      showToast("Profil kaydedildi!", "success");
    });
  }

  // ==================== BAŞLATMA ====================

  function init() {
    initThemeAndSound();
    syncProfileUi();
    populateCategorySelect(els.createCategory);
    populateCategorySelect(els.roomCategory);
    populatePeopleDatalist("all");
    populateImposterOptions(els.createImposterCount, Number(els.createMaxPlayers.value), 1);
    syncChatWidgets();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const inviteCode = RT.normalizeCode(params.get("oda") || params.get("code") || "");
    if (inviteCode.length === 6) {
      els.joinRoomCode.value = inviteCode;
      document.querySelector('.tab-btn[data-tab="join"]').click();
      showToast("Davet kodu hazır: " + inviteCode + " — Adını yazıp katıl!", "success");
    }

    enterHomeView();
  }

  init();
})();
