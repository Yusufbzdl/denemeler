/**
 * XOX Arena - Ana Uygulama Kontrolcüsü
 */
(function () {
  "use strict";

  const Engine = window.XoxEngine;
  const RT = window.XoxRealtime;
  const AudioFX = window.XoxAudio;

  const STATS_KEY = "xox_arena_stats_v1";
  const THEME_KEY = "xox_arena_theme";

  const state = {
    view: "home", // home | room | solo
    quickBoardSize: 3,
    quickInfinity: false,
    createMode: "team", // team | tournament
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
    // Solo (yerel bot) durumu
    solo: {
      boardSize: 3,
      winLength: 3,
      infinityMode: false,
      difficulty: "medium",
      board: [],
      moveHistory: [],
      winningLine: [],
      status: "playing",
      turnSymbol: "X",
      playerWins: 0,
      botWins: 0,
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

  /* ---------------- İSTATİSTİK & TEMA ---------------- */
  function loadStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { wins: 0, games: 0 };
  }

  function recordStat(won) {
    const s = loadStats();
    s.games = (s.games || 0) + 1;
    if (won) s.wins = (s.wins || 0) + 1;
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify(s));
    } catch (_) {}
    renderStats();
  }

  function renderStats() {
    const s = loadStats();
    $("statWins").textContent = s.wins || 0;
    $("statGames").textContent = s.games || 0;
  }

  function initTheme() {
    let theme = "dark";
    try {
      theme = localStorage.getItem(THEME_KEY) || "dark";
    } catch (_) {}
    document.documentElement.setAttribute("data-theme", theme);
    $("themeToggleBtn").textContent = theme === "dark" ? "🌙" : "☀️";
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    $("themeToggleBtn").textContent = next === "dark" ? "🌙" : "☀️";
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_) {}
  }

  /* ---------------- GÖRÜNÜM GEÇİŞİ ---------------- */
  function switchView(nextView) {
    state.view = nextView;
    $("homeView").classList.toggle("active", nextView === "home");
    $("roomView").classList.toggle("active", nextView === "room");
    $("soloView").classList.toggle("active", nextView === "solo");

    if (nextView === "home") {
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
  }

  function getPlayerNameOrWarn() {
    const name = RT.sanitizeName($("playerNameInput").value);
    if (!name) {
      showToast("Lütfen önce bir oyuncu adı girin.", "error");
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
        opt.textContent = `${n} Kişi (${n / 2}v${n / 2} Mavi vs Kırmızı)`;
        if (n === 4) opt.selected = true;
        sel.appendChild(opt);
      });
    } else {
      Engine.VALID_TOURNAMENT_SIZES.forEach((n) => {
        const opt = document.createElement("option");
        opt.value = String(n);
        const rounds = Math.log2(n);
        opt.textContent = `${n} Kişi (${rounds} Tur Eleme)`;
        if (n === 4) opt.selected = true;
        sel.appendChild(opt);
      });
    }
  }

  function updateInfinityCheckboxVisibility() {
    const size = Number($("createBoardSize").value);
    const wrap = $("createInfinityWrap");
    if (size === 3) {
      wrap.style.display = "flex";
    } else {
      wrap.style.display = "none";
      $("createInfinityCheck").checked = false;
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
        const infTag = r.infinity_mode ? " • ♾️ Sonsuz" : "";
        return `
          <div class="room-item">
            <div class="room-item-info">
              <div class="room-item-title">
                <span>${lockIcon}${getModeLabel(r.mode)}</span>
                <span class="pill">#${escapeHtml(r.code)}</span>
              </div>
              <div class="room-item-sub">
                ${r.board_size}×${r.board_size} (${r.win_length}'lü${infTag}) • ${r.player_count}/${r.max_players} Kişi • ${statusText}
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
    // Eğer kullanıcı elenmediyse ve aktif/oynanan bir maçı varsa önce onu göster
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

    // Varsayılan: devam eden son tur maçı veya final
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

    // Üst şerit
    $("roomModeBadge").textContent = getModeLabel(room.mode);
    $("roomModeBadge").className = `pill ${
      room.mode === "tournament" ? "pill-gold" : room.mode === "quick_1v1" ? "pill-cyan" : "pill-red"
    }`;
    $("roomCodeText").textContent = room.code;
    $("roomBoardInfo").textContent = `${room.board_size}×${room.board_size} (${room.win_length}'lü)${room.infinity_mode ? " • ♾️" : ""}`;
    const activeCount = players.filter((p) => p.team !== "spectator").length;
    $("roomPlayersCount").textContent = `${activeCount} / ${room.max_players} Oyuncu`;

    // Bekleme mi, oyun mu?
    const isWaiting = room.status === "waiting";
    $("waitingStage").classList.toggle("hidden", !isWaiting);
    $("gameStage").classList.toggle("hidden", isWaiting);

    if (isWaiting) {
      renderWaitingStage(snap);
    } else {
      renderGameStage(snap);
    }

    // Takım sohbeti sekmesi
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

    // Turnuva elenme modalı kontrolü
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

    // Bot sırası geldiyse otomatik oynat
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

      $("blueCapText").textContent = `${blues.length} / ${half}`;
      $("redCapText").textContent = `${reds.length} / ${half}`;
      $("joinBlueBtn").disabled = Boolean(me && me.team === "blue") || blues.length >= half;
      $("joinRedBtn").disabled = Boolean(me && me.team === "red") || reds.length >= half;

      $("bluePlayersList").innerHTML = renderLobbyPlayerItems(blues, me, isHost);
      $("redPlayersList").innerHTML = renderLobbyPlayerItems(reds, me, isHost);
      $("startTeamGameBtn").disabled = blues.length === 0 || reds.length === 0;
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

    // Turnuva ağacı
    const isTourn = room.mode === "tournament";
    $("bracketSection").classList.toggle("hidden", !isTourn);
    if (isTourn) {
      renderBracketTree(room, matches, players, match ? match.id : null);
    }

    // İzleyici şeridi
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

    // Sağ oyuncu/takım listesi
    renderActiveRoster(room, players, match, me);

    if (!match) return;

    // Maç başlığı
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
        : "1v1";
    }

    $("sideXBox").classList.toggle("active-turn", match.status === "playing" && match.current_turn_symbol === "X");
    $("sideOBox").classList.toggle("active-turn", match.status === "playing" && match.current_turn_symbol === "O");

    // Sıra metni
    const turnPlayer = findPlayerById(players, match.current_turn_player_id);
    const isMyTurn = Boolean(
      match.status === "playing" &&
        me &&
        me.status === "active" &&
        match.current_turn_player_id === me.id
    );

    if (match.status === "playing") {
      if (isMyTurn) {
        $("turnStatusText").textContent = `🎯 SENİN SIRAN! (${match.current_turn_symbol})`;
      } else {
        const who = turnPlayer ? turnPlayer.name : match.current_turn_symbol === "X" ? "Mavi" : "Kırmızı";
        const tieNote = match.tie_breaker_count > 0 ? ` • 🔥 Ani Ölüm #${match.tie_breaker_count}` : "";
        $("turnStatusText").textContent = `⏳ Sıra: ${who} (${match.current_turn_symbol})${tieNote}`;
      }
    } else if (match.status === "waiting") {
      $("turnStatusText").textContent = "⏳ Üst tur rakibi bekleniyor...";
    } else {
      $("turnStatusText").textContent = "🏁 Maç tamamlandı";
    }

    // Tahtayı çiz
    renderBoardElement($("xoxBoard"), match, isMyTurn, (idx) => handleOnlineCellClick(match, idx));

    // Maç / Oda sonu barı
    renderMatchResultBar(room, match, players, me);

    // Timer anlık güncelle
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
              <span><b class="sym-x">X</b> ${escapeHtml(px ? px.name : "TBD")}</span>
              <span>${xWin ? "🏆" : ""}</span>
            </div>
            <div class="bm-row ${oWin ? "winner" : ""}">
              <span><b class="sym-o">O</b> ${escapeHtml(po ? po.name : "TBD")}</span>
              <span>${oWin ? "🏆" : ""}</span>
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
    const title = $("activeRosterTitle");
    const listEl = $("activeRosterList");
    if (room.mode === "team") {
      title.textContent = "🔵🔴 Takım Sırası";
    } else if (room.mode === "tournament") {
      title.textContent = "🏆 Turnuva Oyuncuları";
    } else {
      title.textContent = "⚔️ Oyuncular";
    }

    listEl.innerHTML = players
      .map((p) => {
        const isTurn = match && match.status === "playing" && match.current_turn_player_id === p.id;
        const isMe = me && p.id === me.id;
        const teamIcon = p.team === "blue" ? "🔵 " : p.team === "red" ? "🔴 " : p.team === "spectator" ? "👁️ " : "";
        const statusBadge =
          room.champion_player_id === p.id
            ? "👑 Şampiyon"
            : p.status === "eliminated"
            ? "Elendi"
            : p.status === "spectating"
            ? "İzliyor"
            : isTurn
            ? "🎯 Sırada"
            : "";
        return `
          <li class="player-item ${isMe ? "is-me" : ""} ${isTurn ? "is-turn" : ""} ${p.status === "eliminated" ? "eliminated" : ""}">
            <span>${teamIcon}${escapeHtml(p.name)}${isMe ? " (Sen)" : ""}</span>
            <small>${statusBadge}</small>
          </li>
        `;
      })
      .join("");
  }

  function renderBoardElement(boardEl, match, canPlay, onClickCell) {
    const size = match.board_size || 3;
    const cells = Array.isArray(match.board) ? match.board : Engine.createEmptyBoard(size);
    const winSet = new Set(Array.isArray(match.winning_line) ? match.winning_line : []);
    const expiringIdx =
      match.status === "playing"
        ? Engine.getExpiringCell(match.move_history, match.current_turn_symbol, match.infinity_mode, size)
        : -1;

    boardEl.style.setProperty("--board-size", String(size));
    boardEl.innerHTML = "";

    const total = size * size;
    for (let i = 0; i < total; i++) {
      const val = cells[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "xox-cell";
      if (val === "X") {
        btn.classList.add("cell-x");
        btn.textContent = "X";
      } else if (val === "O") {
        btn.classList.add("cell-o");
        btn.textContent = "O";
      }
      if (winSet.has(i)) btn.classList.add("cell-win");
      if (i === expiringIdx) btn.classList.add("cell-expiring");

      btn.disabled = !canPlay || val !== null || match.status !== "playing";
      if (!btn.disabled) {
        btn.addEventListener("click", () => onClickCell(i));
      }
      boardEl.appendChild(btn);
    }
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

    if (room.status === "finished") {
      if (room.mode === "team") {
        if (room.winner_team === "blue") {
          head.textContent = "🔵 MAVİ TAKIM KAZANDI!";
          sub.textContent = "Harika takım oyunu!";
        } else if (room.winner_team === "red") {
          head.textContent = "🔴 KIRMIZI TAKIM KAZANDI!";
          sub.textContent = "Harika takım oyunu!";
        } else {
          head.textContent = "🤝 BERABERE!";
          sub.textContent = "İki takım da harika savundu.";
        }
        if (state.lastResultNotifiedKey !== resultKey) {
          state.lastResultNotifiedKey = resultKey;
          const iWon = me && me.team === room.winner_team;
          if (room.winner_team === "draw") AudioFX.playDraw();
          else if (iWon) AudioFX.playWin();
          else AudioFX.playLose();
          if (me && (me.team === "blue" || me.team === "red")) recordStat(iWon);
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
              : "Rövanş için tek tıkla tekrar başlayabilirsin.";
          if (state.lastResultNotifiedKey !== resultKey) {
            state.lastResultNotifiedKey = resultKey;
            const iWon = Boolean(me && me.id === champ.id);
            if (iWon) AudioFX.playWin();
            else AudioFX.playLose();
            if (me && me.team !== "spectator") recordStat(iWon);
          }
        } else {
          head.textContent = "🤝 BERABERE!";
          sub.textContent = "Kimse üstünlük kuramadı.";
          if (state.lastResultNotifiedKey !== resultKey) {
            state.lastResultNotifiedKey = resultKey;
            AudioFX.playDraw();
            if (me && me.team !== "spectator") recordStat(false);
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
      head.textContent = w ? `✅ Bu Maçı ${w.name} Kazandı!` : "Maç Tamamlandı";
      sub.textContent = "Üst tur eşleşmesi hazır olduğunda otomatik başlayacak. Diğer canlı maçlara ağaçtan tıklayabilirsin.";
      actions.innerHTML = "";
    }
  }

  /* ---------------- HAMLE & BOT & ZAMANLAYICI ---------------- */
  async function handleOnlineCellClick(match, idx) {
    if (state.moveBusy || !state.snapshot || !state.snapshot.me) return;
    state.moveBusy = true;
    try {
      AudioFX.playMove(match.current_turn_symbol);
      const res = await RT.makeMove(match.id, state.snapshot.me.id, idx);
      if (res && res.ok === false) {
        showToast(res.error || "Hamle yapılamadı.", "error");
      } else if (res && res.status === "tie_breaker") {
        showToast("Berabere! Ani ölüm tekrar maçı başladı!", "success");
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

    // Bot hamlelerini oda kurucusu (veya kurucu yoksa en eski insan oyuncu) yürütür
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
          const idx = Engine.computeBotMove(
            {
              board: m.board,
              boardSize: m.board_size,
              winLength: m.win_length,
              infinityMode: m.infinity_mode,
              moveHistory: m.move_history,
            },
            m.current_turn_symbol,
            actor.bot_difficulty || "medium"
          );
          if (idx >= 0) {
            await RT.makeMove(m.id, actor.id, idx);
            const fresh = await RT.fetchRoomSnapshot(state.roomId, state.myPlayerId);
            state.snapshot = fresh;
            renderRoomState();
          }
        } catch (err) {
          console.warn("Bot hamlesi atlandı:", err);
        } finally {
          setTimeout(() => state.botBusyKeys.delete(key), 1200);
        }
      }, 650);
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

    // Süre dolduysa sunucuya bildir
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
    if (state.roomId && state.myPlayerId) {
      try {
        await RT.leaveRoom(state.roomId, state.myPlayerId);
      } catch (_) {}
    }
    switchView("home");
  }

  /* ---------------- TEK OYUNCULU (YEREL BOT) MODU ---------------- */
  function startSoloBotGame() {
    const name = RT.sanitizeName($("playerNameInput").value) || "Sen";
    const diff = $("soloBotDiff").value || "medium";
    const cfg = Engine.getBoardConfig(state.quickBoardSize);

    state.solo.boardSize = cfg.size;
    state.solo.winLength = cfg.winLength;
    state.solo.infinityMode = Boolean(state.quickInfinity && cfg.size === 3);
    state.solo.difficulty = diff;
    state.solo.board = Engine.createEmptyBoard(cfg.size);
    state.solo.moveHistory = [];
    state.solo.winningLine = [];
    state.solo.status = "playing";
    state.solo.turnSymbol = "X";
    state.solo.botThinking = false;

    const diffText = diff === "hard" ? "Yenilmez Bot" : diff === "easy" ? "Çaylak Bot" : "Orta Bot";
    $("soloModeInfo").textContent = `${cfg.size}×${cfg.size} (${cfg.winLength}'lü)${state.solo.infinityMode ? " • ♾️ Sonsuz" : ""} • ${diffText}`;
    $("soloPlayerLabel").textContent = name;
    $("soloBotLabel").textContent = `🤖 ${diffText}`;

    switchView("solo");
    renderSoloGame();
  }

  function renderSoloGame() {
    const s = state.solo;
    $("soloScoreBadge").textContent = `${s.playerWins} - ${s.botWins}`;
    $("soloSideX").classList.toggle("active-turn", s.status === "playing" && s.turnSymbol === "X");
    $("soloSideO").classList.toggle("active-turn", s.status === "playing" && s.turnSymbol === "O");

    if (s.status === "playing") {
      $("soloTurnText").textContent = s.turnSymbol === "X" ? "🎯 Senin sıran (X)" : "🤖 Bot düşünüyor...";
    } else if (s.status === "won") {
      $("soloTurnText").textContent = s.winningLine.length ? "🏁 Maç bitti!" : "";
    } else {
      $("soloTurnText").textContent = "🤝 Berabere!";
    }

    renderBoardElement(
      $("soloBoard"),
      {
        board: s.board,
        board_size: s.boardSize,
        win_length: s.winLength,
        infinity_mode: s.infinityMode,
        move_history: s.moveHistory,
        winning_line: s.winningLine,
        status: s.status,
        current_turn_symbol: s.turnSymbol,
      },
      s.status === "playing" && s.turnSymbol === "X" && !s.botThinking,
      handleSoloCellClick
    );

    const bar = $("soloResultBar");
    if (s.status !== "playing") {
      bar.classList.remove("hidden");
      $("soloResultHeadline").textContent =
        s.status === "draw"
          ? "🤝 Berabere!"
          : s.winner === "X"
          ? "🏆 Kazandın!"
          : "🤖 Bot Kazandı!";
    } else {
      bar.classList.add("hidden");
    }
  }

  function handleSoloCellClick(idx) {
    const s = state.solo;
    if (s.status !== "playing" || s.turnSymbol !== "X" || s.botThinking) return;

    const res = Engine.applyMove(s, idx, "X");
    if (!res.ok) return;
    AudioFX.playMove("X");
    Object.assign(s, {
      board: res.board,
      moveHistory: res.moveHistory,
      winningLine: res.winningLine,
      status: res.status,
      winner: res.winner,
      turnSymbol: res.turnSymbol,
    });

    if (s.status !== "playing") {
      if (s.status === "won") {
        s.playerWins++;
        AudioFX.playWin();
        recordStat(true);
      } else {
        AudioFX.playDraw();
        recordStat(false);
      }
      renderSoloGame();
      return;
    }

    s.botThinking = true;
    renderSoloGame();

    setTimeout(() => {
      if (state.view !== "solo" || s.status !== "playing") return;
      const botIdx = Engine.computeBotMove(s, "O", s.difficulty);
      s.botThinking = false;
      if (botIdx >= 0) {
        const bRes = Engine.applyMove(s, botIdx, "O");
        if (bRes.ok) {
          AudioFX.playMove("O");
          Object.assign(s, {
            board: bRes.board,
            moveHistory: bRes.moveHistory,
            winningLine: bRes.winningLine,
            status: bRes.status,
            winner: bRes.winner,
            turnSymbol: bRes.turnSymbol,
          });
          if (s.status === "won") {
            s.botWins++;
            AudioFX.playLose();
            recordStat(false);
          } else if (s.status === "draw") {
            AudioFX.playDraw();
            recordStat(false);
          }
        }
      }
      renderSoloGame();
    }, 420);
  }

  /* ---------------- OLAY BAĞLANTILARI ---------------- */
  function bindEvents() {
    $("themeToggleBtn").addEventListener("click", toggleTheme);
    $("soundToggleBtn").addEventListener("click", () => {
      const m = AudioFX.toggleMute();
      $("soundToggleBtn").textContent = m ? "🔇" : "🔊";
    });
    $("soundToggleBtn").textContent = AudioFX.isMuted() ? "🔇" : "🔊";

    $("brandHomeBtn").addEventListener("click", () => {
      if (state.view === "room") handleLeaveRoom();
      else switchView("home");
    });

    // Hızlı mod tahta seçimi
    $("quickBoardGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn) return;
      document.querySelectorAll("#quickBoardGroup .seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.quickBoardSize = Number(btn.dataset.board) || 3;
      state.quickInfinity = btn.dataset.inf === "1";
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
          infinityMode: state.quickInfinity,
          turnSeconds: 20,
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

    $("createBoardSize").addEventListener("change", updateInfinityCheckboxVisibility);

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
          infinityMode: $("createInfinityCheck").checked,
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
        showToast("Mesaj gönderilemedi.", "error");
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
          win_length: cfg.winLength,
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

    // Lobiden oyuncu/bot çıkarma
    $("waitingStage").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-kick-id]");
      if (!btn) return;
      try {
        await RT.kickPlayer(state.roomId, btn.dataset.kickId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Turnuva ağacında maç seçip izleme
    $("bracketTree").addEventListener("click", (e) => {
      const card = e.target.closest("[data-match-id]");
      if (!card) return;
      state.selectedMatchId = card.dataset.matchId;
      renderRoomState();
    });

    // Elenen oyuncu modal butonları
    $("elimWatchBtn").addEventListener("click", async () => {
      $("eliminatedModal").classList.add("hidden");
      if (state.roomId && state.myPlayerId) {
        await RT.setPlayerSpectating(state.roomId, state.myPlayerId).catch(() => {});
      }
      // Devam eden başka bir maça odaklan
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

    // Oda içi sohbet & hızlı emojiler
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
      await RT.sendMessage(state.roomId, me.name, me.team, ch, text).catch(() => {
        showToast("Mesaj gönderilemedi.", "error");
      });
    });
  }

  function init() {
    initTheme();
    renderStats();
    populateMaxPlayersSelect();
    updateInfinityCheckboxVisibility();
    bindEvents();

    const saved = RT.getSavedName();
    if (saved) $("playerNameInput").value = saved;

    // URL'de ?room=123456 varsa otomatik doldur
    const params = new URLSearchParams(window.location.search);
    const inviteCode = RT.normalizeCode(params.get("room"));
    if (inviteCode.length === 6) {
      $("joinCodeInput").value = inviteCode;
      showToast(`Oda #${inviteCode} davet linkiyle açıldı. Adını yazıp "Katıl"a bas!`, "success");
    }

    switchView("home");
  }

  document.addEventListener("DOMContentLoaded", init);
})();
