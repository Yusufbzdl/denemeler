/**
 * XOX Arena - Supabase Realtime & Veritabanı İstemci Katmanı
 * - Hızlı Eşleşme (1v1 Online)
 * - Takım Lobisi (Mavi vs Kırmızı, 2'nin katları)
 * - Eleme Turnuvası (4 / 8 / 16 kişi, Canlı İzleyici, Botla Doldurma)
 * - WebSocket kopmalarına karşı otomatik yedek (fallback) senkronizasyon
 */
(function (root) {
  "use strict";

  const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

  const TOKEN_KEY = "xox_arena_client_token";
  const NAME_KEY = "xox_arena_player_name";

  let client = null;
  let roomChannel = null;
  let lobbyChannel = null;
  let roomFallbackTimer = null;
  let lobbyFallbackTimer = null;

  function getClient() {
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.");
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      realtime: { params: { eventsPerSecond: 10 } },
    });
    return client;
  }

  function generateUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getClientToken() {
    try {
      let token = localStorage.getItem(TOKEN_KEY);
      if (!token) {
        token = generateUuid();
        localStorage.setItem(TOKEN_KEY, token);
      }
      return token;
    } catch (_) {
      return generateUuid();
    }
  }

  function getSavedName() {
    try {
      return localStorage.getItem(NAME_KEY) || "";
    } catch (_) {
      return "";
    }
  }

  function saveName(name) {
    try {
      localStorage.setItem(NAME_KEY, sanitizeName(name));
    } catch (_) {}
  }

  function sanitizeName(raw) {
    return String(raw || "").trim().replace(/\s+/g, " ").slice(0, 24);
  }

  function validateCleanName(name) {
    if (root.XoxProfanity && typeof root.XoxProfanity.assertCleanName === "function") {
      root.XoxProfanity.assertCleanName(name);
    }
  }

  function validateCleanMessage(msg) {
    if (root.XoxProfanity && typeof root.XoxProfanity.assertCleanMessage === "function") {
      root.XoxProfanity.assertCleanMessage(msg);
    }
  }

  function oneHourAgoIso() {
    return new Date(Date.now() - 60 * 60 * 1000).toISOString();
  }

  async function cleanupOldMessages() {
    try {
      const sb = getClient();
      await sb.from("xox_messages").delete().lt("created_at", oneHourAgoIso());
    } catch (_) {}
  }

  function normalizeCode(raw) {
    return String(raw || "").replace(/\D/g, "").slice(0, 6);
  }

  function generateRoomCode() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function sanitizePassword(raw) {
    const clean = String(raw || "").trim().slice(0, 24);
    return clean.length > 0 ? clean : null;
  }

  async function addSystemMessage(roomId, content) {
    const sb = getClient();
    await sb.from("xox_messages").insert({
      room_id: roomId,
      sender_name: "Sistem",
      sender_team: "unassigned",
      channel: "system",
      content: String(content || "").slice(0, 240),
    });
  }

  async function listOpenRooms() {
    const sb = getClient();
    const cutoff = new Date(Date.now() - 45 * 60 * 1000).toISOString();
    const { data: rooms, error } = await sb
      .from("xox_rooms")
      .select("id, code, mode, status, is_public, password_text, max_players, board_size, win_length, infinity_mode, turn_seconds, created_at")
      .eq("is_public", true)
      .in("status", ["waiting", "playing"])
      .gte("created_at", cutoff)
      .order("created_at", { ascending: false })
      .limit(24);
    if (error) throw error;

    const list = rooms || [];
    if (list.length === 0) return [];

    const ids = list.map((r) => r.id);
    const { data: players } = await sb
      .from("xox_players")
      .select("room_id, id, status, is_bot")
      .in("room_id", ids)
      .neq("status", "left");

    const countMap = {};
    (players || []).forEach((p) => {
      countMap[p.room_id] = (countMap[p.room_id] || 0) + 1;
    });

    return list
      .map((r) => ({
        ...r,
        has_password: Boolean(r.password_text),
        player_count: countMap[r.id] || 0,
      }))
      .filter((r) => r.player_count > 0);
  }

  async function createLobby(options) {
    const sb = getClient();
    const token = getClientToken();
    const name = sanitizeName(options.playerName);
    if (!name) throw new Error("Lütfen bir oyuncu adı girin.");
    validateCleanName(name);
    saveName(name);

    const mode = options.mode || "team";
    const maxPlayers = Number(options.maxPlayers) || (mode === "tournament" ? 4 : 4);
    const cfg = root.XoxEngine.getBoardConfig(options.boardSize || 3, options.winLength);
    const infinityMode = Boolean(options.infinityMode && cfg.size === 3);
    const turnSeconds = Math.max(5, Math.min(120, Number(options.turnSeconds) || 20));
    const isPublic = options.isPublic !== false;
    const passwordText = sanitizePassword(options.password);
    const totalRounds = mode === "tournament" ? Math.round(Math.log2(maxPlayers)) : 1;

    let room = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      const { data, error } = await sb
        .from("xox_rooms")
        .insert({
          code,
          mode,
          status: "waiting",
          is_public: isPublic,
          password_text: passwordText,
          max_players: maxPlayers,
          board_size: cfg.size,
          win_length: cfg.winLength,
          infinity_mode: infinityMode,
          turn_seconds: turnSeconds,
          total_rounds: totalRounds,
        })
        .select()
        .single();
      if (!error && data) {
        room = data;
        break;
      }
    }
    if (!room) throw new Error("Oda oluşturulamadı, lütfen tekrar deneyin.");

    const initialTeam = mode === "team" || mode === "quick_1v1" ? "blue" : "unassigned";
    const { data: player, error: pErr } = await sb
      .from("xox_players")
      .insert({
        room_id: room.id,
        client_token: token,
        name,
        team: initialTeam,
        is_host: true,
        is_ready: true,
        status: "active",
      })
      .select()
      .single();
    if (pErr) throw pErr;

    await sb.from("xox_rooms").update({ host_player_id: player.id }).eq("id", room.id);
    await addSystemMessage(room.id, `${name} odayı kurdu.`);

    return fetchRoomSnapshot(room.id, player.id);
  }

  /**
   * Hızlı Eşleşme (1v1 Online):
   * Bekleyen açık bir 1v1 odası varsa anında katılıp maçı başlatır, yoksa yeni 1v1 odası açar.
   */
  async function quickMatch1v1(options) {
    const sb = getClient();
    const token = getClientToken();
    const name = sanitizeName(options.playerName);
    if (!name) throw new Error("Lütfen bir oyuncu adı girin.");
    validateCleanName(name);
    saveName(name);

    const cfg = root.XoxEngine.getBoardConfig(options.boardSize || 3, options.winLength);
    const infinityMode = Boolean(options.infinityMode && cfg.size === 3);
    const cutoff = new Date(Date.now() - 8 * 60 * 1000).toISOString();

    const { data: candidates } = await sb
      .from("xox_rooms")
      .select("*")
      .eq("mode", "quick_1v1")
      .eq("status", "waiting")
      .eq("is_public", true)
      .is("password_text", null)
      .eq("board_size", cfg.size)
      .eq("infinity_mode", infinityMode)
      .gte("created_at", cutoff)
      .order("created_at", { ascending: true })
      .limit(10);

    for (const cand of candidates || []) {
      const { data: existingPlayers } = await sb
        .from("xox_players")
        .select("*")
        .eq("room_id", cand.id)
        .neq("status", "left");

      const active = existingPlayers || [];
      if (active.length !== 1) continue;
      if (active[0].client_token === token) continue;

      // Bu odaya 2. oyuncu (Kırmızı / O) olarak katıl ve maçı anında başlat!
      const { data: joined, error: jErr } = await sb
        .from("xox_players")
        .upsert(
          {
            room_id: cand.id,
            client_token: token,
            name,
            team: "red",
            is_host: false,
            is_ready: true,
            status: "active",
          },
          { onConflict: "room_id,client_token" }
        )
        .select()
        .single();

      if (jErr || !joined) continue;

      const hostPlayer = active[0];
      const emptyBoard = root.XoxEngine.createEmptyBoard(cand.board_size);
      const deadline = new Date(Date.now() + cand.turn_seconds * 1000).toISOString();

      const { error: mErr } = await sb.from("xox_matches").insert({
        room_id: cand.id,
        match_type: "quick_1v1",
        round_number: 1,
        match_index: 0,
        status: "playing",
        board_size: cand.board_size,
        win_length: cand.win_length,
        infinity_mode: cand.infinity_mode,
        board: emptyBoard,
        move_history: [],
        winning_line: [],
        player_x_id: hostPlayer.id,
        player_o_id: joined.id,
        current_turn_symbol: "X",
        current_turn_player_id: hostPlayer.id,
        turn_deadline_at: deadline,
      });

      if (!mErr) {
        await sb.from("xox_rooms").update({ status: "playing" }).eq("id", cand.id);
        await addSystemMessage(cand.id, `⚡ Eşleşme tamamlandı! ${hostPlayer.name} (X) vs ${name} (O)`);
        return fetchRoomSnapshot(cand.id, joined.id);
      }
    }

    // Açık rakip yok -> yeni 1v1 hızlı eşleşme odası aç ve bekle
    return createLobby({
      playerName: name,
      mode: "quick_1v1",
      maxPlayers: 2,
      boardSize: cfg.size,
      winLength: cfg.winLength,
      infinityMode,
      turnSeconds: options.turnSeconds || 20,
      isPublic: true,
      password: null,
    });
  }

  /**
   * Hızlı 1v1 beklerken kullanıcı "Botla Şimdi Başla" derse anında bot rakip ekler ve maçı başlatır.
   */
  async function startQuickMatchWithBot(roomId, difficulty) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("*").eq("id", roomId).single();
    if (!room || room.status !== "waiting") throw new Error("Oda zaten başlamış.");

    const { data: players } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", roomId)
      .neq("status", "left");

    const host = (players || [])[0];
    if (!host) throw new Error("Oyuncu bulunamadı.");

    const diffLabel = difficulty === "hard" ? "Usta Bot" : difficulty === "easy" ? "Çaylak Bot" : "Orta Bot";
    const { data: bot, error: bErr } = await sb
      .from("xox_players")
      .insert({
        room_id: roomId,
        client_token: generateUuid(),
        name: `🤖 ${diffLabel}`,
        team: "red",
        is_bot: true,
        bot_difficulty: difficulty || "medium",
        is_host: false,
        is_ready: true,
        status: "active",
      })
      .select()
      .single();
    if (bErr) throw bErr;

    const emptyBoard = root.XoxEngine.createEmptyBoard(room.board_size);
    const deadline = new Date(Date.now() + room.turn_seconds * 1000).toISOString();

    const { error: mErr } = await sb.from("xox_matches").insert({
      room_id: roomId,
      match_type: "quick_1v1",
      round_number: 1,
      match_index: 0,
      status: "playing",
      board_size: room.board_size,
      win_length: room.win_length,
      infinity_mode: room.infinity_mode,
      board: emptyBoard,
      move_history: [],
      winning_line: [],
      player_x_id: host.id,
      player_o_id: bot.id,
      current_turn_symbol: "X",
      current_turn_player_id: host.id,
      turn_deadline_at: deadline,
    });
    if (mErr) throw mErr;

    await sb.from("xox_rooms").update({ status: "playing" }).eq("id", roomId);
    await addSystemMessage(roomId, `🤖 ${diffLabel} rakip olarak katıldı. Maç başladı!`);
    return fetchRoomSnapshot(roomId, host.id);
  }

  async function joinRoomByCode(codeRaw, playerName, passwordRaw) {
    const sb = getClient();
    const code = normalizeCode(codeRaw);
    const name = sanitizeName(playerName);
    if (code.length !== 6) throw new Error("Lütfen 6 haneli oda kodunu girin.");
    if (!name) throw new Error("Lütfen bir oyuncu adı girin.");
    validateCleanName(name);
    saveName(name);

    const { data: room, error: rErr } = await sb
      .from("xox_rooms")
      .select("*")
      .eq("code", code)
      .single();
    if (rErr || !room) throw new Error("Bu koda sahip bir oda bulunamadı.");

    if (room.password_text && room.password_text !== sanitizePassword(passwordRaw)) {
      const err = new Error("Oda şifresi hatalı.");
      err.code = "WRONG_PASSWORD";
      throw err;
    }

    const token = getClientToken();
    const { data: existingPlayers } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", room.id)
      .neq("status", "left");

    const list = existingPlayers || [];
    const existingMe = list.find((p) => p.client_token === token);
    if (existingMe) {
      await sb.from("xox_players").update({ name, last_seen_at: new Date().toISOString() }).eq("id", existingMe.id);
      return fetchRoomSnapshot(room.id, existingMe.id);
    }

    // Oda doluysa veya oyun başlamışsa izleyici olarak katılabilir
    let team = "unassigned";
    let status = "active";
    if (room.status !== "waiting" || list.length >= room.max_players) {
      team = "spectator";
      status = "spectating";
    } else if (room.mode === "team") {
      const blueCount = list.filter((p) => p.team === "blue").length;
      const redCount = list.filter((p) => p.team === "red").length;
      team = blueCount <= redCount ? "blue" : "red";
    } else if (room.mode === "quick_1v1") {
      team = "red";
    }

    const { data: joined, error: jErr } = await sb
      .from("xox_players")
      .upsert(
        {
          room_id: room.id,
          client_token: token,
          name,
          team,
          is_host: false,
          is_ready: true,
          status,
        },
        { onConflict: "room_id,client_token" }
      )
      .select()
      .single();
    if (jErr) throw jErr;

    await addSystemMessage(
      room.id,
      status === "spectating" ? `👁️ ${name} izleyici olarak katıldı.` : `${name} lobiye katıldı.`
    );

    // Eğer quick_1v1 odasına 2. kişi kodla katıldıysa otomatik başlat
    if (room.mode === "quick_1v1" && room.status === "waiting" && status === "active" && list.length === 1) {
      const hostPlayer = list[0];
      const emptyBoard = root.XoxEngine.createEmptyBoard(room.board_size);
      const deadline = new Date(Date.now() + room.turn_seconds * 1000).toISOString();
      await sb.from("xox_matches").insert({
        room_id: room.id,
        match_type: "quick_1v1",
        round_number: 1,
        match_index: 0,
        status: "playing",
        board_size: room.board_size,
        win_length: room.win_length,
        infinity_mode: room.infinity_mode,
        board: emptyBoard,
        move_history: [],
        winning_line: [],
        player_x_id: hostPlayer.id,
        player_o_id: joined.id,
        current_turn_symbol: "X",
        current_turn_player_id: hostPlayer.id,
        turn_deadline_at: deadline,
      });
      await sb.from("xox_rooms").update({ status: "playing" }).eq("id", room.id);
    }

    return fetchRoomSnapshot(room.id, joined.id);
  }

  async function setPlayerTeam(roomId, playerId, team) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("max_players, status").eq("id", roomId).single();
    if (!room || room.status !== "waiting") throw new Error("Oyun başladıktan sonra takım değiştirilemez.");

    if (team === "blue" || team === "red") {
      const { data: teamMembers } = await sb
        .from("xox_players")
        .select("id")
        .eq("room_id", roomId)
        .eq("team", team)
        .neq("status", "left");
      const cap = room.max_players / 2;
      if ((teamMembers || []).length >= cap && !(teamMembers || []).some((m) => m.id === playerId)) {
        throw new Error(`${team === "blue" ? "Mavi" : "Kırmızı"} takım dolu (maksimum ${cap} kişi).`);
      }
    }

    const { error } = await sb
      .from("xox_players")
      .update({ team, status: team === "spectator" ? "spectating" : "active" })
      .eq("id", playerId)
      .eq("room_id", roomId);
    if (error) throw error;
  }

  async function autoBalanceRoomTeams(roomId) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("max_players, status").eq("id", roomId).single();
    if (!room || room.status !== "waiting") return;

    const { data: players } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", roomId)
      .neq("status", "left")
      .neq("team", "spectator")
      .order("joined_at", { ascending: true });

    const balanced = root.XoxEngine.balanceTeams(players || [], room.max_players);
    for (const p of balanced) {
      await sb.from("xox_players").update({ team: p.team }).eq("id", p.id);
    }
    await addSystemMessage(roomId, "⚖️ Takımlar otomatik olarak dengelendi.");
  }

  async function fillEmptySlotsWithBots(roomId, difficulty) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("*").eq("id", roomId).single();
    if (!room || room.status !== "waiting") throw new Error("Sadece bekleme aşamasında bot eklenebilir.");

    const { data: players } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", roomId)
      .neq("status", "left")
      .neq("team", "spectator");

    const active = players || [];
    const needed = room.max_players - active.length;
    if (needed <= 0) return;

    const botNames = ["Bot Atlas", "Bot Nova", "Bot Vega", "Bot Orion", "Bot Mira", "Bot Kaan", "Bot Luna", "Bot Ares", "Bot Eko", "Bot Zeta", "Bot Kaya", "Bot Dora", "Bot Mars", "Bot İris", "Bot Kuzey"];
    const half = room.max_players / 2;
    let blueCount = active.filter((p) => p.team === "blue").length;
    let redCount = active.filter((p) => p.team === "red").length;

    const inserts = [];
    for (let i = 0; i < needed; i++) {
      let team = "unassigned";
      if (room.mode === "team") {
        if (blueCount < half && blueCount <= redCount) {
          team = "blue";
          blueCount++;
        } else {
          team = "red";
          redCount++;
        }
      }
      inserts.push({
        room_id: roomId,
        client_token: generateUuid(),
        name: `🤖 ${botNames[i % botNames.length]}`,
        team,
        is_bot: true,
        bot_difficulty: difficulty || "medium",
        is_host: false,
        is_ready: true,
        status: "active",
      });
    }

    const { error } = await sb.from("xox_players").insert(inserts);
    if (error) throw error;
    await addSystemMessage(roomId, `🤖 Boş koltuklar ${needed} bot ile dolduruldu.`);
  }

  async function kickPlayer(roomId, targetPlayerId) {
    const sb = getClient();
    await sb.from("xox_players").delete().eq("id", targetPlayerId).eq("room_id", roomId);
  }

  async function updateRoomSettings(roomId, patch) {
    const sb = getClient();
    const { error } = await sb.from("xox_rooms").update(patch).eq("id", roomId);
    if (error) throw error;
  }

  async function startRoomGame(roomId) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("*").eq("id", roomId).single();
    if (!room) throw new Error("Oda bulunamadı.");

    const { data: players } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", roomId)
      .neq("status", "left")
      .order("joined_at", { ascending: true });

    const list = players || [];
    const deadline = new Date(Date.now() + room.turn_seconds * 1000).toISOString();

    // Eski maçları temizle (tekrar başlatma durumunda)
    await sb.from("xox_matches").delete().eq("room_id", roomId);

    if (room.mode === "team") {
      const blues = list.filter((p) => p.team === "blue" && p.status !== "spectating");
      const reds = list.filter((p) => p.team === "red" && p.status !== "spectating");
      if (blues.length === 0 || reds.length === 0) {
        throw new Error("Başlamak için hem Mavi hem Kırmızı takımda en az 1 oyuncu olmalıdır.");
      }

      const emptyBoard = root.XoxEngine.createEmptyBoard(room.board_size);
      const { error: mErr } = await sb.from("xox_matches").insert({
        room_id: roomId,
        match_type: "team",
        round_number: 1,
        match_index: 0,
        status: "playing",
        board_size: room.board_size,
        win_length: room.win_length,
        infinity_mode: room.infinity_mode,
        board: emptyBoard,
        move_history: [],
        winning_line: [],
        player_x_id: blues[0].id,
        player_o_id: reds[0].id,
        current_turn_symbol: "X",
        current_turn_player_id: blues[0].id,
        blue_cursor: blues.length > 1 ? 1 : 0,
        red_cursor: 0,
        turn_deadline_at: deadline,
      });
      if (mErr) throw mErr;

      await sb
        .from("xox_rooms")
        .update({ status: "playing", winner_team: null, champion_player_id: null })
        .eq("id", roomId);
      await addSystemMessage(roomId, `🔵 Mavi (${blues.length}) vs 🔴 Kırmızı (${reds.length}) Takım Savaşı başladı!`);
      return;
    }

    if (room.mode === "tournament") {
      const contenders = list.filter((p) => p.team !== "spectator" && p.status !== "spectating");
      if (!root.XoxEngine.VALID_TOURNAMENT_SIZES.includes(contenders.length)) {
        throw new Error(`Turnuva başlatmak için tam 4, 8 veya 16 oyuncu gerekir (Şu an: ${contenders.length}). Eksikleri "Botla Doldur" ile tamamlayabilirsiniz.`);
      }

      // Tüm yarışmacıları aktif yap
      await sb
        .from("xox_players")
        .update({ status: "active" })
        .in("id", contenders.map((c) => c.id));

      const bracket = root.XoxEngine.generateTournamentBracket(
        contenders.map((c) => c.id),
        { shuffle: true, boardSize: room.board_size, winLength: room.win_length }
      );

      const matchRows = bracket.matches.map((m) => ({
        room_id: roomId,
        match_type: "tournament",
        round_number: m.roundNumber,
        match_index: m.matchIndex,
        status: m.status,
        board_size: room.board_size,
        win_length: room.win_length,
        infinity_mode: room.infinity_mode,
        board: m.board,
        move_history: [],
        winning_line: [],
        player_x_id: m.playerXId,
        player_o_id: m.playerOId,
        current_turn_symbol: "X",
        current_turn_player_id: m.status === "playing" ? m.playerXId : null,
        turn_deadline_at: m.status === "playing" ? deadline : null,
      }));

      const { error: mErr } = await sb.from("xox_matches").insert(matchRows);
      if (mErr) throw mErr;

      await sb
        .from("xox_rooms")
        .update({
          status: "playing",
          current_round: 1,
          total_rounds: bracket.totalRounds,
          champion_player_id: null,
          winner_team: null,
        })
        .eq("id", roomId);

      await addSystemMessage(roomId, `🏆 ${contenders.length} kişilik Eleme Turnuvası başladı! İlk tur maçları açıldı.`);
    }
  }

  async function rematchQuick1v1(roomId) {
    const sb = getClient();
    const { data: room } = await sb.from("xox_rooms").select("*").eq("id", roomId).single();
    if (!room) throw new Error("Oda bulunamadı.");
    const { data: players } = await sb
      .from("xox_players")
      .select("*")
      .eq("room_id", roomId)
      .neq("status", "left")
      .order("joined_at", { ascending: true });

    const active = players || [];
    if (active.length < 2) throw new Error("Rövanş için 2 oyuncu gerekiyor.");

    await sb.from("xox_matches").delete().eq("room_id", roomId);
    const emptyBoard = root.XoxEngine.createEmptyBoard(room.board_size);
    const deadline = new Date(Date.now() + room.turn_seconds * 1000).toISOString();

    await sb.from("xox_matches").insert({
      room_id: roomId,
      match_type: "quick_1v1",
      round_number: 1,
      match_index: 0,
      status: "playing",
      board_size: room.board_size,
      win_length: room.win_length,
      infinity_mode: room.infinity_mode,
      board: emptyBoard,
      move_history: [],
      winning_line: [],
      player_x_id: active[0].id,
      player_o_id: active[1].id,
      current_turn_symbol: "X",
      current_turn_player_id: active[0].id,
      turn_deadline_at: deadline,
    });
    await sb.from("xox_rooms").update({ status: "playing", champion_player_id: null, winner_team: null }).eq("id", roomId);
    await addSystemMessage(roomId, "🔁 Rövanş maçı başladı!");
  }

  async function returnRoomToLobby(roomId) {
    const sb = getClient();
    await sb.from("xox_matches").delete().eq("room_id", roomId);
    await sb
      .from("xox_players")
      .update({ status: "active" })
      .eq("room_id", roomId)
      .neq("status", "left")
      .neq("team", "spectator");
    await sb
      .from("xox_rooms")
      .update({ status: "waiting", current_round: 1, champion_player_id: null, winner_team: null })
      .eq("id", roomId);
    await addSystemMessage(roomId, "🔄 Yeni oyun için lobiye dönüldü.");
  }

  async function setPlayerSpectating(roomId, playerId) {
    const sb = getClient();
    await sb.from("xox_players").update({ status: "spectating" }).eq("id", playerId).eq("room_id", roomId);
  }

  async function leaveRoom(roomId, playerId) {
    const sb = getClient();
    const { data: me } = await sb.from("xox_players").select("*").eq("id", playerId).single();
    if (!me) return;

    await sb.from("xox_players").update({ status: "left", is_host: false }).eq("id", playerId);
    await addSystemMessage(roomId, `${me.name} odadan ayrıldı.`);

    if (me.is_host) {
      const { data: others } = await sb
        .from("xox_players")
        .select("*")
        .eq("room_id", roomId)
        .eq("is_bot", false)
        .neq("status", "left")
        .order("joined_at", { ascending: true })
        .limit(1);

      if (others && others.length > 0) {
        await sb.from("xox_players").update({ is_host: true }).eq("id", others[0].id);
        await sb.from("xox_rooms").update({ host_player_id: others[0].id }).eq("id", roomId);
        await addSystemMessage(roomId, `👑 Oda kuruculuğu ${others[0].name} oyuncusuna devredildi.`);
      }
    }
  }

  async function makeMove(matchId, actorPlayerId, cellIndex, letter) {
    const sb = getClient();
    const token = getClientToken();
    const { data, error } = await sb.rpc("xox_make_move", {
      p_match_id: matchId,
      p_player_id: actorPlayerId,
      p_client_token: token,
      p_cell_index: cellIndex,
      p_letter: letter === "O" ? "O" : "X",
    });
    if (error) throw error;
    return data;
  }

  async function forceTurnTimeout(matchId) {
    const sb = getClient();
    const { data, error } = await sb.rpc("xox_force_turn_timeout", {
      p_match_id: matchId,
    });
    if (error) throw error;
    return data;
  }

  async function sendMessage(roomId, senderName, senderTeam, channel, content) {
    const sb = getClient();
    const clean = String(content || "").trim().slice(0, 240);
    if (!clean) return;
    validateCleanName(senderName);
    validateCleanMessage(clean);
    const { error } = await sb.from("xox_messages").insert({
      room_id: roomId || null,
      sender_name: sanitizeName(senderName) || "Oyuncu",
      sender_team: senderTeam || "unassigned",
      channel: channel || (roomId ? "room" : "lobby"),
      content: clean,
    });
    if (error) throw error;
    cleanupOldMessages();
  }

  async function fetchLobbyMessages() {
    const sb = getClient();
    cleanupOldMessages();
    const { data } = await sb
      .from("xox_messages")
      .select("*")
      .is("room_id", null)
      .gte("created_at", oneHourAgoIso())
      .order("created_at", { ascending: false })
      .limit(40);
    return (data || []).reverse();
  }

  async function fetchRoomSnapshot(roomId, myPlayerId) {
    const sb = getClient();
    const [rRes, pRes, mRes, msgRes] = await Promise.all([
      sb.from("xox_rooms").select("*").eq("id", roomId).single(),
      sb.from("xox_players").select("*").eq("room_id", roomId).neq("status", "left").order("joined_at", { ascending: true }),
      sb.from("xox_matches").select("*").eq("room_id", roomId).order("round_number", { ascending: true }).order("match_index", { ascending: true }),
      sb.from("xox_messages").select("*").eq("room_id", roomId).gte("created_at", oneHourAgoIso()).order("created_at", { ascending: false }).limit(60),
    ]);

    if (rRes.error) throw rRes.error;
    const players = pRes.data || [];
    const token = getClientToken();
    const me = myPlayerId
      ? players.find((p) => p.id === myPlayerId) || players.find((p) => p.client_token === token)
      : players.find((p) => p.client_token === token);

    return {
      room: rRes.data,
      players,
      matches: mRes.data || [],
      messages: (msgRes.data || []).reverse(),
      me: me || null,
    };
  }

  function unsubscribeRoom() {
    if (roomFallbackTimer) {
      clearInterval(roomFallbackTimer);
      roomFallbackTimer = null;
    }
    if (roomChannel && client) {
      client.removeChannel(roomChannel);
      roomChannel = null;
    }
  }

  function subscribeRoom(roomId, onChange) {
    unsubscribeRoom();
    const sb = getClient();
    let debounceTimer = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        onChange();
      }, 80);
    };

    roomChannel = sb
      .channel(`xox-room-${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "xox_rooms", filter: `id=eq.${roomId}` }, trigger)
      .on("postgres_changes", { event: "*", schema: "public", table: "xox_players", filter: `room_id=eq.${roomId}` }, trigger)
      .on("postgres_changes", { event: "*", schema: "public", table: "xox_matches", filter: `room_id=eq.${roomId}` }, trigger)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "xox_messages", filter: `room_id=eq.${roomId}` }, trigger)
      .subscribe();

    // WebSocket gecikme/kopmalarına karşı yedek senkronizasyon
    roomFallbackTimer = setInterval(() => {
      onChange();
    }, 2500);
  }

  function unsubscribeLobby() {
    if (lobbyFallbackTimer) {
      clearInterval(lobbyFallbackTimer);
      lobbyFallbackTimer = null;
    }
    if (lobbyChannel && client) {
      client.removeChannel(lobbyChannel);
      lobbyChannel = null;
    }
  }

  function subscribeLobby(onChange) {
    unsubscribeLobby();
    const sb = getClient();
    let debounceTimer = null;
    const trigger = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => onChange(), 200);
    };

    lobbyChannel = sb
      .channel("xox-global-lobby")
      .on("postgres_changes", { event: "*", schema: "public", table: "xox_rooms" }, trigger)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "xox_messages" }, trigger)
      .subscribe();

    lobbyFallbackTimer = setInterval(() => onChange(), 6000);
  }

  root.XoxRealtime = {
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    getClientToken,
    getSavedName,
    saveName,
    sanitizeName,
    normalizeCode,
    listOpenRooms,
    createLobby,
    quickMatch1v1,
    startQuickMatchWithBot,
    joinRoomByCode,
    setPlayerTeam,
    autoBalanceRoomTeams,
    fillEmptySlotsWithBots,
    kickPlayer,
    updateRoomSettings,
    startRoomGame,
    rematchQuick1v1,
    returnRoomToLobby,
    setPlayerSpectating,
    leaveRoom,
    makeMove,
    forceTurnTimeout,
    sendMessage,
    fetchLobbyMessages,
    fetchRoomSnapshot,
    subscribeRoom,
    unsubscribeRoom,
    subscribeLobby,
    unsubscribeLobby,
  };
})(window);
