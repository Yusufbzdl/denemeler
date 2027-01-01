/**
 * FotoAnket — Supabase API, Storage ve Realtime Katmanı
 */

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, STORAGE_BUCKET } from "./config.js";
import { generateUUID, normalizeShortCode } from "./state.js";

let client = null;
let pollChannel = null;
let pollFallbackTimer = null;

function getClient() {
  if (client) return client;
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("Supabase istemcisi yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin.");
  }
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    realtime: {
      params: { eventsPerSecond: 10 },
    },
  });
  return client;
}

function formatApiError(err, fallback = "İşlem sırasında bir hata oluştu.") {
  if (!err) return fallback;
  const msg = typeof err === "string" ? err : err.message || fallback;
  if (/failed to fetch|networkerror/i.test(msg)) {
    return "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.";
  }
  return msg;
}

/**
 * Fotoğrafları Storage'a yükler ve atomik RPC ile anketi oluşturur.
 */
export async function createPhotoPoll({
  title,
  description,
  mode,
  showResultsBeforeVote,
  allowVoteChange,
  isPublic,
  expiresInHours,
  creatorToken,
  photos,
  onProgress,
}) {
  const sb = getClient();
  const pollId = generateUUID();
  const uploadedOptions = [];

  for (let i = 0; i < photos.length; i++) {
    const item = photos[i];
    const ext = item.ext || "webp";
    const imagePath = `${pollId}/${i}.${ext}`;

    if (typeof onProgress === "function") {
      onProgress({
        step: "upload",
        current: i + 1,
        total: photos.length,
        message: `Fotoğraflar yükleniyor (${i + 1}/${photos.length})...`,
      });
    }

    const { error: uploadError } = await sb.storage
      .from(STORAGE_BUCKET)
      .upload(imagePath, item.blob, {
        contentType: item.mimeType || "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      throw new Error(formatApiError(uploadError, `Fotoğraf ${i + 1} yüklenemedi.`));
    }

    const { data: pubData } = sb.storage.from(STORAGE_BUCKET).getPublicUrl(imagePath);
    uploadedOptions.push({
      label: (item.label || "").trim(),
      image_path: imagePath,
      image_url: pubData.publicUrl,
    });
  }

  if (typeof onProgress === "function") {
    onProgress({
      step: "save",
      current: photos.length,
      total: photos.length,
      message: "Anket yayınlanıyor...",
    });
  }

  const { data, error } = await sb.rpc("create_photo_poll", {
    p_poll_id: pollId,
    p_title: title,
    p_description: description || "",
    p_mode: mode,
    p_show_results_before_vote: Boolean(showResultsBeforeVote),
    p_allow_vote_change: Boolean(allowVoteChange),
    p_is_public: Boolean(isPublic),
    p_expires_in_hours: Number(expiresInHours) > 0 ? Number(expiresInHours) : null,
    p_creator_token: creatorToken,
    p_options: uploadedOptions,
  });

  if (error) {
    throw new Error(formatApiError(error, "Anket oluşturulamadı."));
  }

  return {
    id: data.id,
    short_code: data.short_code,
    cover_url: uploadedOptions[0]?.image_url || "",
  };
}

/**
 * Kısa kod ile anketi, seçeneklerini, tüm oyları ve bu kullanıcının kendi oylarını getirir.
 */
export async function fetchPollByCode(rawCode, voterToken) {
  const sb = getClient();
  const code = normalizeShortCode(rawCode);
  if (!code) {
    throw new Error("Geçersiz anket kodu.");
  }

  const { data: poll, error: pollErr } = await sb
    .from("photo_polls")
    .select("*")
    .eq("short_code", code)
    .maybeSingle();

  if (pollErr) throw new Error(formatApiError(pollErr, "Anket yüklenemedi."));
  if (!poll) return null;

  const [optRes, voteRes, myVotesRes] = await Promise.all([
    sb
      .from("photo_poll_options")
      .select("id, poll_id, position, label, image_path, image_url")
      .eq("poll_id", poll.id)
      .order("position", { ascending: true }),
    sb
      .from("photo_poll_votes")
      .select("option_id, voter_token_hash, rating")
      .eq("poll_id", poll.id),
    voterToken
      ? sb.rpc("get_my_photo_poll_votes", { p_poll_id: poll.id, p_voter_token: voterToken })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (optRes.error) throw new Error(formatApiError(optRes.error, "Seçenekler yüklenemedi."));
  if (voteRes.error) throw new Error(formatApiError(voteRes.error, "Oylar yüklenemedi."));

  return {
    poll,
    options: optRes.data || [],
    votes: voteRes.data || [],
    myVotes: Array.isArray(myVotesRes.data) ? myVotesRes.data : [],
  };
}

/**
 * Oy gönderir veya günceller.
 */
export async function castPhotoVote(pollId, voterToken, votes) {
  const sb = getClient();
  const { data, error } = await sb.rpc("cast_photo_vote", {
    p_poll_id: pollId,
    p_voter_token: voterToken,
    p_votes: votes,
  });
  if (error) {
    throw new Error(formatApiError(error, "Oyunuz kaydedilemedi."));
  }
  return data;
}

/**
 * Anketi kapatır, yeniden açar veya siler (yalnızca creator_token sahibi).
 */
export async function managePhotoPoll(pollId, creatorToken, action) {
  const sb = getClient();
  const { data, error } = await sb.rpc("manage_photo_poll", {
    p_poll_id: pollId,
    p_creator_token: creatorToken,
    p_action: action,
  });
  if (error) {
    throw new Error(formatApiError(error, "Yönetim işlemi başarısız oldu."));
  }
  return data;
}

/**
 * Keşfet akışı: Herkese açık son anketleri kapak fotoğrafları ve oy sayılarıyla getirir.
 */
export async function fetchPublicPolls(limit = 24) {
  const sb = getClient();
  const { data: polls, error } = await sb
    .from("photo_polls")
    .select("id, short_code, title, mode, is_closed, expires_at, created_at")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(formatApiError(error, "Keşfet akışı yüklenemedi."));
  if (!polls || polls.length === 0) return [];

  const pollIds = polls.map((p) => p.id);
  const [optRes, voteRes] = await Promise.all([
    sb
      .from("photo_poll_options")
      .select("poll_id, position, image_url")
      .in("poll_id", pollIds)
      .order("position", { ascending: true }),
    sb
      .from("photo_poll_votes")
      .select("poll_id, voter_token_hash")
      .in("poll_id", pollIds),
  ]);

  const thumbsByPoll = new Map();
  for (const opt of optRes.data || []) {
    if (!thumbsByPoll.has(opt.poll_id)) thumbsByPoll.set(opt.poll_id, []);
    const arr = thumbsByPoll.get(opt.poll_id);
    if (arr.length < 4) arr.push(opt.image_url);
  }

  const votersByPoll = new Map();
  for (const v of voteRes.data || []) {
    if (!votersByPoll.has(v.poll_id)) votersByPoll.set(v.poll_id, new Set());
    votersByPoll.get(v.poll_id).add(v.voter_token_hash);
  }

  return polls.map((p) => ({
    ...p,
    thumbs: thumbsByPoll.get(p.id) || [],
    voterCount: votersByPoll.get(p.id)?.size || 0,
  }));
}

/**
 * Bir anket için canlı Realtime aboneliği + kopmalara karşı 12 sn yedek yenileme başlatır.
 */
export function subscribeToPoll(pollId, onUpdate) {
  unsubscribeFromPoll();
  const sb = getClient();

  let debounceTimer = null;
  const trigger = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onUpdate();
    }, 250);
  };

  pollChannel = sb
    .channel(`photo_poll_${pollId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "photo_poll_votes", filter: `poll_id=eq.${pollId}` },
      trigger
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "photo_polls", filter: `id=eq.${pollId}` },
      trigger
    )
    .subscribe();

  pollFallbackTimer = setInterval(() => {
    if (!document.hidden) {
      onUpdate();
    }
  }, 12000);
}

export function unsubscribeFromPoll() {
  if (pollFallbackTimer) {
    clearInterval(pollFallbackTimer);
    pollFallbackTimer = null;
  }
  if (pollChannel && client) {
    try {
      client.removeChannel(pollChannel);
    } catch {
      // ignore
    }
    pollChannel = null;
  }
}
