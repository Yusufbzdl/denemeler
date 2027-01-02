/**
 * Kim Bu? Imposter - Supabase Realtime & Veritabanı İstemci Katmanı
 * - Hızlı Eşleşme, Açık Lobi Listesi, Şifreli/Şifresiz Özel Oda
 * - Rol gizliliği (SECURITY DEFINER RPC ile sadece kendi rolünü alma)
 * - WebSocket kopmalarına karşı otomatik yedek (fallback) senkronizasyon
 * - 1 saatlik otomatik sohbet temizliği + argo doğrulaması
 */
(function (root) {
  "use strict";

  const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

  const TOKEN_KEY = "imposter_client_token";
  const PROFILE_KEY = "imposter_player_profile_v1";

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

  function defaultProfile() {
    return {
      name: "",
      avatar: "🕵️",
      stats: {
        games: 0,
        wins: 0,
        losses: 0,
        villagerWins: 0,
        imposterWins: 0,
        lastChanceSaves: 0,
        streak: 0,
        bestStreak: 0,
        totalScore: 0,
      },
      history: [],
    };
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      const base = defaultProfile();
      return {
        name: String(parsed.name || "").slice(0, 24),
        avatar: parsed.avatar || "🕵️",
        stats: Object.assign(base.stats, parsed.stats || {}),
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 15) : [],
      };
    } catch (_) {
      return defaultProfile();
    }
  }

  function saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (_) {}
  }

  function sanitizeName(raw) {
    return String(raw || "").trim().replace(/\s+/g, " ").slice(0, 24);
  }

  function normalizeCode(raw) {
    return String(raw || "").replace(/\D/g, "").slice(0, 6);
  }

  function oneHourAgoIso() {
    return new Date(Date.now() - 60 * 60 * 1000).toISOString();
  }

  function friendlyError(err) {
    const msg = (err && (err.message || err.error_description || err.details)) || "Beklenmeyen bir hata oluştu.";
    return String(msg).replace(/^ERROR:\s*/i, "");
  }

  async function rpc(fnName, params) {
    const sb = getClient();
    const { data, error } = await sb.rpc(fnName, params || {});
    if (error) throw new Error(friendlyError(error));
    return data;
  }

  // ==================== LOBİ & ODA İŞLEMLERİ ====================

  async function listPublicRooms() {
    const sb = getClient();
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const { data: rooms, error } = await sb
      .from("imposter_rooms")
      .select("id, code, name, is_public, has_password, status, max_players, imposter_count, category, created_at, updated_at")
      .eq("is_public", true)
      .eq("status", "lobby")
      .gte("updated_at", twoHoursAgo)
      .order("updated_at", { ascending: false })
      .limit(20);

    if (error) throw new Error(friendlyError(error));
    if (!rooms || rooms.length === 0) return [];

    const roomIds = rooms.map((r) => r.id);
    const { data: players } = await sb
      .from("imposter_players")
      .select("id, room_id")
      .in("room_id", roomIds)
      .is("left_at", null);

    const countMap = new Map();
    for (const p of players || []) {
      countMap.set(p.room_id, (countMap.get(p.room_id) || 0) + 1);
    }

    return rooms
      .map((r) => Object.assign({}, r, { player_count: countMap.get(r.id) || 0 }))
      .filter((r) => r.player_count > 0);
  }

  async function createRoom(opts) {
    const name = sanitizeName(opts.playerName);
    if (root.ImposterProfanity) {
      root.ImposterProfanity.assertCleanName(name);
      if (opts.roomName) root.ImposterProfanity.assertCleanRoomName(opts.roomName);
    }
    return rpc("imposter_create_room", {
      p_client_token: getClientToken(),
      p_player_name: name,
      p_avatar: opts.avatar || "🕵️",
      p_room_name: opts.roomName || null,
      p_is_public: opts.isPublic !== false,
      p_password: opts.password || null,
      p_max_players: Number(opts.maxPlayers) || 8,
      p_imposter_count: Number(opts.imposterCount) || 1,
      p_category: opts.category || "all",
      p_total_clue_rounds: Number(opts.totalClueRounds) || 2,
      p_clue_seconds: Number(opts.clueSeconds) || 35,
      p_vote_seconds: Number(opts.voteSeconds) || 60,
      p_show_category_to_imposter: opts.showCategoryToImposter !== false,
      p_allow_last_chance: opts.allowLastChance !== false,
    });
  }

  async function joinRoom(opts) {
    const name = sanitizeName(opts.playerName);
    if (root.ImposterProfanity) root.ImposterProfanity.assertCleanName(name);
    return rpc("imposter_join_room", {
      p_code: normalizeCode(opts.code),
      p_client_token: getClientToken(),
      p_player_name: name,
      p_avatar: opts.avatar || "🕵️",
      p_password: opts.password || null,
    });
  }

  async function quickMatch(opts) {
    const name = sanitizeName(opts.playerName);
    if (root.ImposterProfanity) root.ImposterProfanity.assertCleanName(name);
    return rpc("imposter_quick_match", {
      p_client_token: getClientToken(),
      p_player_name: name,
      p_avatar: opts.avatar || "🕵️",
    });
  }

  async function updateSettings(roomId, settings) {
    return rpc("imposter_update_settings", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_max_players: settings.max_players ?? null,
      p_imposter_count: settings.imposter_count ?? null,
      p_category: settings.category ?? null,
      p_total_clue_rounds: settings.total_clue_rounds ?? null,
      p_clue_seconds: settings.clue_seconds ?? null,
      p_vote_seconds: settings.vote_seconds ?? null,
      p_show_category_to_imposter: settings.show_category_to_imposter ?? null,
      p_allow_last_chance: settings.allow_last_chance ?? null,
      p_is_public: settings.is_public ?? null,
    });
  }

  async function toggleReady(roomId) {
    return rpc("imposter_toggle_ready", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  async function leaveRoom(roomId) {
    return rpc("imposter_leave_room", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  async function kickPlayer(roomId, targetPlayerId) {
    return rpc("imposter_kick_player", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_target_player_id: targetPlayerId,
    });
  }

  // ==================== OYUN AKIŞI RPC'LERİ ====================

  async function startRound(roomId, person) {
    return rpc("imposter_start_round", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_person_id: person.id,
      p_person_name: person.name,
      p_person_category: person.category,
    });
  }

  async function getMyRole(roomId) {
    return rpc("imposter_get_my_role", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  async function submitClue(roomId, content) {
    if (root.ImposterProfanity) root.ImposterProfanity.assertCleanClue(content);
    return rpc("imposter_submit_clue", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_content: content,
    });
  }

  async function castVote(roomId, targetPlayerId) {
    return rpc("imposter_cast_vote", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_target_player_id: targetPlayerId || null,
    });
  }

  async function submitLastChance(roomId, personId, guessText) {
    return rpc("imposter_guess_person", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_guess_person_id: personId || null,
      p_guess_text: guessText || null,
    });
  }

  async function guessPerson(roomId, personId, guessText) {
    return rpc("imposter_guess_person", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_guess_person_id: personId || null,
      p_guess_text: guessText || null,
    });
  }

  async function skipReveal(roomId) {
    return rpc("imposter_skip_reveal", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  async function addBot(roomId, botName, botAvatar) {
    return rpc("imposter_add_bot", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_bot_name: botName,
      p_bot_avatar: botAvatar || "🤖",
    });
  }

  async function runBotTurn(roomId, villagerClues, imposterClues) {
    return rpc("imposter_run_bot_turn", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
      p_villager_clues: villagerClues || null,
      p_imposter_clues: imposterClues || null,
    });
  }

  async function getServerOffsetMs() {
    try {
      const t0 = Date.now();
      const serverIso = await rpc("imposter_get_server_time", {});
      const t1 = Date.now();
      const serverMs = new Date(serverIso).getTime();
      if (!Number.isFinite(serverMs)) return 0;
      const clientMid = Math.round((t0 + t1) / 2);
      return serverMs - clientMid;
    } catch (_) {
      return 0;
    }
  }

  async function advancePhase(roomId) {
    return rpc("imposter_advance_phase", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  async function returnToLobby(roomId) {
    return rpc("imposter_return_to_lobby", {
      p_room_id: roomId,
      p_client_token: getClientToken(),
    });
  }

  // ==================== SOHBET & 1 SAATLİK TEMİZLİK ====================

  async function sendMessage(opts) {
    if (root.ImposterProfanity) {
      root.ImposterProfanity.assertCleanMessage(opts.content);
      if (!opts.roomId && opts.senderName) root.ImposterProfanity.assertCleanName(opts.senderName);
    }
    return rpc("imposter_send_message", {
      p_room_id: opts.roomId || null,
      p_client_token: getClientToken(),
      p_sender_name: opts.senderName || null,
      p_sender_avatar: opts.senderAvatar || "🕵️",
      p_channel: opts.channel || (opts.roomId ? "room" : "lobby"),
      p_content: opts.content,
    });
  }

  async function fetchLobbyMessages() {
    const sb = getClient();
    const { data, error } = await sb
      .from("imposter_messages")
      .select("*")
      .is("room_id", null)
      .eq("channel", "lobby")
      .gte("created_at", oneHourAgoIso())
      .order("created_at", { ascending: true })
      .limit(80);
    if (error) throw new Error(friendlyError(error));
    return data || [];
  }

  async function fetchRoomSnapshot(roomId) {
    const sb = getClient();
    const [roomRes, playersRes, cluesRes, votesRes, msgRes] = await Promise.all([
      sb.from("imposter_rooms").select("*").eq("id", roomId).maybeSingle(),
      sb.from("imposter_players").select("*").eq("room_id", roomId).is("left_at", null).order("joined_at", { ascending: true }),
      sb.from("imposter_clues").select("*").eq("room_id", roomId).order("created_at", { ascending: true }),
      sb.from("imposter_votes").select("*").eq("room_id", roomId),
      sb.from("imposter_messages").select("*").eq("room_id", roomId).gte("created_at", oneHourAgoIso()).order("created_at", { ascending: true }).limit(120),
    ]);

    if (roomRes.error) throw new Error(friendlyError(roomRes.error));
    if (!roomRes.data) return null;

    return {
      room: roomRes.data,
      players: playersRes.data || [],
      clues: cluesRes.data || [],
      votes: votesRes.data || [],
      messages: msgRes.data || [],
    };
  }

  // ==================== REALTIME ABONELİKLER & YEDEK SENKRONİZASYON ====================

  function subscribeLobby(onUpdate) {
    unsubscribeLobby();
    const sb = getClient();

    lobbyChannel = sb
      .channel("imposter-lobby-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_rooms" }, () => onUpdate("rooms"))
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_players" }, () => onUpdate("rooms"))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "imposter_messages", filter: "channel=eq.lobby" }, () => onUpdate("chat"))
      .subscribe();

    lobbyFallbackTimer = setInterval(() => onUpdate("poll"), 8000);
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

  function subscribeRoom(roomId, onUpdate) {
    unsubscribeRoom();
    const sb = getClient();

    roomChannel = sb
      .channel("imposter-room-" + roomId)
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_rooms", filter: "id=eq." + roomId }, () => onUpdate("room"))
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_players", filter: "room_id=eq." + roomId }, () => onUpdate("players"))
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_clues", filter: "room_id=eq." + roomId }, () => onUpdate("clues"))
      .on("postgres_changes", { event: "*", schema: "public", table: "imposter_votes", filter: "room_id=eq." + roomId }, () => onUpdate("votes"))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "imposter_messages", filter: "room_id=eq." + roomId }, () => onUpdate("messages"))
      .subscribe();

    // WebSocket kopmalarına karşı 3.5 saniyede bir sessiz yedek senkronizasyon
    roomFallbackTimer = setInterval(() => onUpdate("poll"), 3500);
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

  root.ImposterRealtime = {
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    getClientToken,
    loadProfile,
    saveProfile,
    sanitizeName,
    normalizeCode,
    listPublicRooms,
    createRoom,
    joinRoom,
    quickMatch,
    updateSettings,
    toggleReady,
    leaveRoom,
    kickPlayer,
    startRound,
    getMyRole,
    submitClue,
    castVote,
    submitLastChance,
    guessPerson,
    skipReveal,
    addBot,
    runBotTurn,
    getServerOffsetMs,
    advancePhase,
    returnToLobby,
    sendMessage,
    fetchLobbyMessages,
    fetchRoomSnapshot,
    subscribeLobby,
    unsubscribeLobby,
    subscribeRoom,
    unsubscribeRoom,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
