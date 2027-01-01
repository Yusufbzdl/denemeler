/**
 * Tombala Supabase Realtime & Veritabanı Katmanı
 * - Oda yönetimi (açık/özel, şifreli oda, hızlı oyun)
 * - Oyuncu yönetimi (benzersiz kart, hazır durumu, host devri, oyuncu çıkarma)
 * - Canlı senkronizasyon + WebSocket kopmalarına karşı otomatik yedek (fallback) senkronizasyon
 */
(function (root) {
  "use strict";

  const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

  let client = null;
  let activeChannel = null;
  let lobbyChannel = null;
  let roomFallbackTimer = null;
  let lobbyFallbackTimer = null;
  let roomSubscribed = false;
  let lobbySubscribed = false;

  function getClient() {
    if (client) return client;
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      throw new Error("Supabase kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.");
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
    return client;
  }

  function normalizeCode(raw) {
    return String(raw || "").replace(/\D/g, "").slice(0, 6);
  }

  function sanitizeName(raw) {
    return String(raw || "").trim().replace(/\s+/g, " ").slice(0, 24);
  }

  function sanitizePassword(raw) {
    const clean = String(raw || "").trim().slice(0, 20);
    return clean.length > 0 ? clean : null;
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

  function generateUniqueCardForRoom(existingPlayers) {
    const existingKeys = new Set(
      (existingPlayers || []).map((p) => JSON.stringify(p.card || []))
    );
    for (let i = 0; i < 20; i++) {
      const card = root.TombalaEngine.generateTombalaCard();
      if (!existingKeys.has(JSON.stringify(card))) return card;
    }
    return root.TombalaEngine.generateTombalaCard();
  }

  async function fetchRoom(roomCode) {
    const code = normalizeCode(roomCode);
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_rooms")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function fetchPlayers(roomCode) {
    const code = normalizeCode(roomCode);
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_players")
      .select("*")
      .eq("room_code", code)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function findQuickPlayRoom() {
    const sb = getClient();
    const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data, error } = await sb
      .from("tombala_rooms")
      .select("*")
      .eq("status", "lobby")
      .eq("is_public", true)
      .is("room_password", null)
      .gte("updated_at", cutoff)
      .order("created_at", { ascending: true })
      .limit(12);
    if (error) throw error;
    if (!data || data.length === 0) return null;

    // 8 kişilik Hızlı Eşleş lobilerini önceliklendir; 8 kişi dolmamış ilk aktif odaya al
    for (const room of data) {
      const players = await fetchPlayers(room.code);
      const maxP = Number(room.settings?.maxPlayers || 8);
      const cap = maxP > 0 ? Math.min(maxP, 8) : 8;
      if (players.length > 0 && players.length < cap) {
        return room;
      }
    }
    return null;
  }

  async function createRoom({ playerName, avatarColor, settings, isPublic, roomPassword }) {
    const sb = getClient();
    const name = sanitizeName(playerName);
    if (!name) throw new Error("Lütfen bir oyuncu adı girin.");
    if (root.TombalaProfanity) root.TombalaProfanity.assertCleanName(name);

    const hostId = generateUuid();
    const cleanPass = sanitizePassword(roomPassword);
    const publicFlag = cleanPass ? false : isPublic !== false;

    const defaultSettings = {
      drawMode: "manual",
      autoIntervalSec: 5,
      allowCardSwap: true,
      hostPlays: true,
      autoMarkHint: false,
      bagCycle: 1,
      isPaused: false,
      maxPlayers: 0,
      ...(settings || {}),
    };

    let createdRoom = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = root.TombalaEngine.generateRoomCode();
      const { data, error } = await sb
        .from("tombala_rooms")
        .insert({
          code,
          host_id: hostId,
          status: "lobby",
          round_number: 1,
          is_public: publicFlag,
          room_password: cleanPass,
          settings: defaultSettings,
          drawn_numbers: [],
          current_number: null,
          claims: { cinko1: null, cinko2: null, tombala: null },
          last_event: {
            type: "room_created",
            actor: name,
            at: new Date().toISOString(),
          },
        })
        .select("*")
        .single();

      if (!error && data) {
        createdRoom = data;
        break;
      }
      if (error && error.code !== "23505") {
        throw error;
      }
    }

    if (!createdRoom) {
      throw new Error("Benzersiz oda kodu oluşturulamadı. Lütfen tekrar deneyin.");
    }

    const card = root.TombalaEngine.generateTombalaCard();
    const { data: player, error: pErr } = await sb
      .from("tombala_players")
      .insert({
        id: hostId,
        room_code: createdRoom.code,
        name,
        avatar_color: avatarColor || "crimson",
        is_host: true,
        is_spectator: !defaultSettings.hostPlays,
        is_ready: true,
        card,
        marked: [],
      })
      .select("*")
      .single();

    if (pErr) throw pErr;

    return { room: createdRoom, player };
  }

  async function joinRoom({ roomCode, playerName, avatarColor, existingPlayerId, password }) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    if (code.length !== 6) {
      throw new Error("Oda numarası 6 haneli rakam olmalıdır.");
    }

    const room = await fetchRoom(code);
    if (!room) {
      throw new Error("Bu oda numarası bulunamadı. Kodu kontrol edip tekrar deneyin.");
    }

    // Daha önce bu odada kayıtlı oyuncu varsa kaldığı yerden devam et (reconnect)
    if (existingPlayerId) {
      const { data: existing } = await sb
        .from("tombala_players")
        .select("*")
        .eq("id", existingPlayerId)
        .eq("room_code", code)
        .maybeSingle();

      if (existing) {
        await sb
          .from("tombala_players")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", existing.id);
        return { room, player: existing, reconnected: true };
      }
    }

    // Şifreli oda kontrolü
    if (room.room_password) {
      const entered = sanitizePassword(password);
      if (!entered) {
        const err = new Error("Bu oda şifreli. Lütfen oda şifresini gir.");
        err.code = "PASSWORD_REQUIRED";
        throw err;
      }
      if (entered !== room.room_password) {
        const err = new Error("Oda şifresi hatalı. Tekrar deneyin.");
        err.code = "PASSWORD_INVALID";
        throw err;
      }
    }

    const name = sanitizeName(playerName);
    if (!name) throw new Error("Lütfen bir oyuncu adı girin.");
    if (root.TombalaProfanity) root.TombalaProfanity.assertCleanName(name);

    const existingPlayers = await fetchPlayers(code);
    const maxPlayers = Number(room.settings?.maxPlayers || 0);
    if (maxPlayers > 0 && existingPlayers.length >= maxPlayers) {
      throw new Error(`Bu oda dolu (${existingPlayers.length}/${maxPlayers}).`);
    }
    const card = generateUniqueCardForRoom(existingPlayers);

    const { data: player, error } = await sb
      .from("tombala_players")
      .insert({
        room_code: code,
        name,
        avatar_color: avatarColor || "cobalt",
        is_host: false,
        is_spectator: false,
        is_ready: false,
        card,
        marked: [],
      })
      .select("*")
      .single();

    if (error) throw error;
    return { room, player, reconnected: false };
  }

  async function updateRoomSettings(roomCode, settings, hostPlayerId) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    const { data, error } = await sb
      .from("tombala_rooms")
      .update({ settings })
      .eq("code", code)
      .select("*")
      .single();
    if (error) throw error;

    if (hostPlayerId && typeof settings.hostPlays === "boolean") {
      await sb
        .from("tombala_players")
        .update({ is_spectator: !settings.hostPlays })
        .eq("id", hostPlayerId);
    }
    return data;
  }

  async function togglePlayerReady(playerId, isReady) {
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_players")
      .update({ is_ready: Boolean(isReady), last_seen_at: new Date().toISOString() })
      .eq("id", playerId)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function kickPlayer(roomCode, targetPlayerId, targetName, actorName) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    await sb.from("tombala_players").delete().eq("id", targetPlayerId).eq("room_code", code);
    await sb
      .from("tombala_rooms")
      .update({
        last_event: {
          type: "player_kicked",
          target_id: targetPlayerId,
          target_name: targetName,
          actor: actorName,
          at: new Date().toISOString(),
        },
      })
      .eq("code", code);
  }

  async function togglePauseGame(roomCode, paused, actorName) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    const freshRoom = await fetchRoom(code);
    if (!freshRoom || freshRoom.status !== "playing") return null;

    const nextSettings = { ...(freshRoom.settings || {}), isPaused: Boolean(paused) };
    const { data, error } = await sb
      .from("tombala_rooms")
      .update({
        settings: nextSettings,
        last_event: {
          type: paused ? "game_paused" : "game_resumed",
          actor: actorName,
          at: new Date().toISOString(),
        },
      })
      .eq("code", code)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function startGame(roomCode, actorName) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    const freshRoom = await fetchRoom(code);
    const nextSettings = { ...(freshRoom?.settings || {}), isPaused: false };

    const { data, error } = await sb
      .from("tombala_rooms")
      .update({
        status: "playing",
        settings: nextSettings,
        last_event: {
          type: "game_started",
          actor: actorName,
          at: new Date().toISOString(),
        },
      })
      .eq("code", code)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function drawNumber(roomCode) {
    const sb = getClient();
    const code = normalizeCode(roomCode);

    for (let attempt = 0; attempt < 3; attempt++) {
      const freshRoom = await fetchRoom(code);
      if (!freshRoom || freshRoom.status !== "playing") return null;
      if (freshRoom.settings?.isPaused) return null;

      const currentDrawn = Array.isArray(freshRoom.drawn_numbers) ? freshRoom.drawn_numbers : [];
      const currentSettings = freshRoom.settings || {};
      const currentCycle = Number(currentSettings.bagCycle || 1);

      let updatedDrawn;
      let next;
      let nextSettings = currentSettings;
      let eventPayload;

      if (currentDrawn.length >= 90) {
        const nextCycle = currentCycle + 1;
        next = root.TombalaEngine.drawNextNumber([]);
        updatedDrawn = [next];
        nextSettings = { ...currentSettings, bagCycle: nextCycle };
        eventPayload = {
          type: "bag_refilled",
          cycle: nextCycle,
          number: next,
          total: 1,
          at: new Date().toISOString(),
        };
      } else {
        next = root.TombalaEngine.drawNextNumber(currentDrawn);
        if (next === null) return null;
        updatedDrawn = [...currentDrawn, next];
        eventPayload = {
          type: "number_drawn",
          number: next,
          total: updatedDrawn.length,
          cycle: currentCycle,
          at: new Date().toISOString(),
        };
      }

      const { data, error } = await sb
        .from("tombala_rooms")
        .update({
          drawn_numbers: updatedDrawn,
          current_number: next,
          status: "playing",
          settings: nextSettings,
          last_event: eventPayload,
        })
        .eq("code", code)
        .eq("updated_at", freshRoom.updated_at)
        .select("*");

      if (error) throw error;
      if (Array.isArray(data) && data.length > 0) {
        return data[0];
      }
      // Başka bir eşzamanlı güncelleme (örn. Çinko bildirimi) olduysa taze odayla yeniden dene
    }
    return null;
  }

  async function swapPlayerCard(playerId, roomCode) {
    const sb = getClient();
    const existingPlayers = roomCode ? await fetchPlayers(roomCode) : [];
    const newCard = generateUniqueCardForRoom(existingPlayers);
    const { data, error } = await sb
      .from("tombala_players")
      .update({ card: newCard, marked: [], last_seen_at: new Date().toISOString() })
      .eq("id", playerId)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function updatePlayerMarked(playerId, marked) {
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_players")
      .update({ marked, last_seen_at: new Date().toISOString() })
      .eq("id", playerId)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function claimPrize({ roomCode, player, type }) {
    const sb = getClient();
    const code = normalizeCode(roomCode);

    for (let attempt = 0; attempt < 3; attempt++) {
      const freshRoom = await fetchRoom(code);
      if (!freshRoom || freshRoom.status !== "playing") {
        return { ok: false, reason: "Oyun şu an aktif değil." };
      }

      const claims = freshRoom.claims || { cinko1: null, cinko2: null, tombala: null };
      if (claims[type]) {
        return { ok: false, reason: "Bu ödül az önce başka bir oyuncu tarafından kazanıldı." };
      }

      const progress = root.TombalaEngine.evaluateCardProgress(
        player.card,
        freshRoom.drawn_numbers,
        player.marked,
        claims,
        freshRoom.settings?.bagCycle || 1
      );

      const eligible =
        (type === "cinko1" && progress.canClaimCinko1) ||
        (type === "cinko2" && progress.canClaimCinko2) ||
        (type === "tombala" && progress.canClaimTombala);

      if (!eligible) {
        return {
          ok: false,
          reason: "Kartındaki çekilmiş ve işaretlenmiş sayılar henüz bu ödül için yeterli değil.",
        };
      }

      const claimRecord = {
        player_id: player.id,
        player_name: player.name,
        avatar_color: player.avatar_color,
        number: freshRoom.current_number,
        claimed_at: new Date().toISOString(),
      };

      const nextClaims = { ...claims, [type]: claimRecord };
      const nextStatus = type === "tombala" ? "finished" : freshRoom.status;

      const { data, error: roomErr } = await sb
        .from("tombala_rooms")
        .update({
          claims: nextClaims,
          status: nextStatus,
          last_event: {
            type: "prize_claimed",
            prize: type,
            actor: player.name,
            player_id: player.id,
            at: new Date().toISOString(),
          },
        })
        .eq("code", code)
        .eq("updated_at", freshRoom.updated_at)
        .select("*");

      if (roomErr) throw roomErr;
      const updatedRoom = Array.isArray(data) && data.length > 0 ? data[0] : null;
      if (!updatedRoom) {
        // Eşzamanlı sayı çekimi olduysa taze odayla otomatik yeniden dene
        continue;
      }

      const scorePatch = {};
      if (type === "cinko1") scorePatch.score_cinko1 = (player.score_cinko1 || 0) + 1;
      if (type === "cinko2") scorePatch.score_cinko2 = (player.score_cinko2 || 0) + 1;
      if (type === "tombala") scorePatch.score_tombala = (player.score_tombala || 0) + 1;

      await sb.from("tombala_players").update(scorePatch).eq("id", player.id);

      return { ok: true, room: updatedRoom, claim: claimRecord };
    }

    return { ok: false, reason: "Oda durumu az önce güncellendi, lütfen tekrar dene." };
  }

  async function startNewRound(roomCode, currentPlayers, actorName) {
    const sb = getClient();
    const code = normalizeCode(roomCode);
    const freshRoom = await fetchRoom(code);
    if (!freshRoom) throw new Error("Oda bulunamadı.");

    // Önce oda durumunu lobiye çek ki kart güncelleme trigger'ı izin versin
    const resetSettings = { ...(freshRoom.settings || {}), bagCycle: 1, isPaused: false };
    const { data, error } = await sb
      .from("tombala_rooms")
      .update({
        status: "lobby",
        round_number: (freshRoom.round_number || 1) + 1,
        settings: resetSettings,
        drawn_numbers: [],
        current_number: null,
        claims: { cinko1: null, cinko2: null, tombala: null },
        last_event: {
          type: "new_round",
          actor: actorName,
          round: (freshRoom.round_number || 1) + 1,
          at: new Date().toISOString(),
        },
      })
      .eq("code", code)
      .select("*")
      .single();

    if (error) throw error;

    // Benzersiz yeni kartlar dağıt ve hazır durumunu sıfırla
    const usedCards = [];
    const updates = (currentPlayers || []).map((p) => {
      const card = generateUniqueCardForRoom(usedCards);
      usedCards.push({ card });
      return sb
        .from("tombala_players")
        .update({
          card,
          marked: [],
          is_ready: Boolean(p.is_host),
        })
        .eq("id", p.id);
    });
    await Promise.all(updates);

    return data;
  }

  async function leaveRoom(playerId, roomCode, wasHost) {
    if (!playerId) return;
    const sb = getClient();
    await sb.from("tombala_players").delete().eq("id", playerId);

    if (wasHost && roomCode) {
      const remaining = await fetchPlayers(roomCode);
      if (remaining.length > 0) {
        const nextHost = remaining[0];
        await sb.from("tombala_rooms").update({ host_id: nextHost.id }).eq("code", normalizeCode(roomCode));
        await sb.from("tombala_players").update({ is_host: true, is_ready: true }).eq("id", nextHost.id);
      }
    }
  }

  async function touchPlayer(playerId) {
    if (!playerId) return;
    const sb = getClient();
    await sb
      .from("tombala_players")
      .update({ last_seen_at: new Date().toISOString() })
      .eq("id", playerId);
  }

  async function fetchMessages(roomCode) {
    const code = normalizeCode(roomCode);
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_messages")
      .select("*")
      .eq("room_code", code)
      .order("created_at", { ascending: true })
      .limit(80);
    if (error) throw error;
    return data || [];
  }

  async function sendMessage({ roomCode, player, body }) {
    const code = normalizeCode(roomCode);
    const clean = String(body || "").trim().slice(0, 200);
    if (!clean) return null;
    if (root.TombalaProfanity) root.TombalaProfanity.assertCleanMessage(clean);
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_messages")
      .insert({
        room_code: code,
        player_id: player.id,
        player_name: player.name,
        avatar_color: player.avatar_color || "crimson",
        body: clean,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  async function fetchLobbyMessages() {
    const sb = getClient();
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data, error } = await sb
      .from("tombala_lobby_messages")
      .select("*")
      .gte("created_at", oneHourAgo)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return (data || []).reverse();
  }

  async function sendLobbyMessage({ playerName, avatarColor, body }) {
    const name = sanitizeName(playerName);
    if (!name) throw new Error("Mesaj göndermek için önce oyuncu adını gir.");
    if (root.TombalaProfanity) root.TombalaProfanity.assertCleanName(name);
    const clean = String(body || "").trim().slice(0, 200);
    if (!clean) return null;
    if (root.TombalaProfanity) root.TombalaProfanity.assertCleanMessage(clean);
    const sb = getClient();
    const { data, error } = await sb
      .from("tombala_lobby_messages")
      .insert({
        player_name: name,
        avatar_color: avatarColor || "crimson",
        body: clean,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }

  function unsubscribeLobbyChat() {
    lobbySubscribed = false;
    if (lobbyFallbackTimer) {
      clearInterval(lobbyFallbackTimer);
      lobbyFallbackTimer = null;
    }
    if (lobbyChannel) {
      try {
        getClient().removeChannel(lobbyChannel);
      } catch (_) {}
      lobbyChannel = null;
    }
  }

  function subscribeToLobbyChat(onMessage, onFullSync) {
    unsubscribeLobbyChat();
    const sb = getClient();
    lobbyChannel = sb
      .channel("tombala-global-lobby-chat")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "tombala_lobby_messages",
        },
        (payload) => {
          if (payload.new && onMessage) onMessage(payload.new);
        }
      )
      .subscribe((status) => {
        lobbySubscribed = status === "SUBSCRIBED";
        if (lobbySubscribed && onFullSync) {
          fetchLobbyMessages().then(onFullSync).catch(() => {});
        }
      });

    // WebSocket gecikirse veya koparsa mesajların %100 görünmesi için hafif yedek senkronizasyon
    lobbyFallbackTimer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (onFullSync) {
        fetchLobbyMessages().then(onFullSync).catch(() => {});
      }
    }, 4500);

    return lobbyChannel;
  }

  function unsubscribe() {
    roomSubscribed = false;
    if (roomFallbackTimer) {
      clearInterval(roomFallbackTimer);
      roomFallbackTimer = null;
    }
    if (activeChannel) {
      try {
        getClient().removeChannel(activeChannel);
      } catch (_) {}
      activeChannel = null;
    }
  }

  function subscribeToRoom(roomCode, handlers) {
    unsubscribe();
    const sb = getClient();
    const code = normalizeCode(roomCode);

    const runFullSync = async () => {
      try {
        const [room, players, msgs] = await Promise.all([
          fetchRoom(code),
          fetchPlayers(code),
          fetchMessages(code),
        ]);
        if (room && handlers.onRoomUpdate) handlers.onRoomUpdate(room);
        if (players && handlers.onPlayersUpdate) handlers.onPlayersUpdate(players);
        if (msgs && handlers.onMessagesSync) handlers.onMessagesSync(msgs);
      } catch (_) {}
    };

    activeChannel = sb
      .channel(`tombala-room-${code}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tombala_rooms",
          filter: `code=eq.${code}`,
        },
        (payload) => {
          if (payload.new && handlers.onRoomUpdate) {
            handlers.onRoomUpdate(payload.new);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tombala_players",
          filter: `room_code=eq.${code}`,
        },
        async () => {
          try {
            const players = await fetchPlayers(code);
            if (handlers.onPlayersUpdate) handlers.onPlayersUpdate(players);
          } catch (_) {}
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "tombala_messages",
          filter: `room_code=eq.${code}`,
        },
        (payload) => {
          if (payload.new && handlers.onMessageReceived) {
            handlers.onMessageReceived(payload.new);
          }
        }
      )
      .subscribe((status) => {
        roomSubscribed = status === "SUBSCRIBED";
        if (handlers.onStatusChange) handlers.onStatusChange(status);
        if (roomSubscribed) {
          runFullSync();
        }
      });

    // WebSocket geçici düşerse veya mobil ağ değişirse hiçbir mesaj / sayı kaçmasın
    roomFallbackTimer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (!roomSubscribed) {
        runFullSync();
      } else if (handlers.onMessagesSync) {
        // Oda sohbetini her 5 sn'de bir güvenceye al
        fetchMessages(code).then(handlers.onMessagesSync).catch(() => {});
      }
    }, 5000);

    return activeChannel;
  }

  root.TombalaRealtime = {
    normalizeCode,
    sanitizeName,
    sanitizePassword,
    fetchRoom,
    fetchPlayers,
    findQuickPlayRoom,
    createRoom,
    joinRoom,
    updateRoomSettings,
    togglePlayerReady,
    kickPlayer,
    togglePauseGame,
    startGame,
    drawNumber,
    swapPlayerCard,
    updatePlayerMarked,
    claimPrize,
    startNewRound,
    leaveRoom,
    touchPlayer,
    fetchMessages,
    sendMessage,
    fetchLobbyMessages,
    sendLobbyMessage,
    subscribeToLobbyChat,
    unsubscribeLobbyChat,
    subscribeToRoom,
    unsubscribe,
  };
})(window);
