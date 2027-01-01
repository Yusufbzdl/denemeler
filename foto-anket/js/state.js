/**
 * FotoAnket — Yerel Durum, Kimlik Belirteçleri ve Hesaplama Yardımcıları
 */

const STORAGE_KEYS = {
  VOTER_TOKEN: "fotoanket_voter_token_v1",
  MY_POLLS: "fotoanket_my_polls_v1",
  VOTED_POLLS: "fotoanket_voted_polls_v1",
  THEME: "fotoanket_theme_v1",
};

export function generateSecureToken(byteLength = 24) {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  let fallback = "";
  for (let i = 0; i < byteLength * 2; i++) {
    fallback += Math.floor(Math.random() * 16).toString(16);
  }
  return fallback;
}

export function generateUUID() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing or storage quota exceeded
  }
}

export function getOrCreateVoterToken() {
  try {
    let token = localStorage.getItem(STORAGE_KEYS.VOTER_TOKEN);
    if (!token || token.length < 32) {
      token = generateSecureToken(24);
      localStorage.setItem(STORAGE_KEYS.VOTER_TOKEN, token);
    }
    return token;
  } catch {
    return generateSecureToken(24);
  }
}

export function getMyCreatedPolls() {
  const list = safeReadJson(STORAGE_KEYS.MY_POLLS, []);
  return Array.isArray(list) ? list : [];
}

export function saveCreatedPoll(entry) {
  const list = getMyCreatedPolls().filter((item) => item.id !== entry.id);
  list.unshift({
    id: entry.id,
    short_code: entry.short_code,
    title: entry.title,
    mode: entry.mode,
    creator_token: entry.creator_token,
    cover_url: entry.cover_url || "",
    created_at: entry.created_at || new Date().toISOString(),
  });
  safeWriteJson(STORAGE_KEYS.MY_POLLS, list.slice(0, 50));
}

export function removeCreatedPoll(pollId) {
  const list = getMyCreatedPolls().filter((item) => item.id !== pollId);
  safeWriteJson(STORAGE_KEYS.MY_POLLS, list);
}

export function getCreatorTokenForPoll(pollId) {
  const found = getMyCreatedPolls().find((item) => item.id === pollId);
  return found ? found.creator_token : null;
}

export function getMyVotedPolls() {
  const list = safeReadJson(STORAGE_KEYS.VOTED_POLLS, []);
  return Array.isArray(list) ? list : [];
}

export function saveVotedPoll(entry) {
  const list = getMyVotedPolls().filter((item) => item.id !== entry.id);
  list.unshift({
    id: entry.id,
    short_code: entry.short_code,
    title: entry.title,
    mode: entry.mode,
    cover_url: entry.cover_url || "",
    voted_at: new Date().toISOString(),
  });
  safeWriteJson(STORAGE_KEYS.VOTED_POLLS, list.slice(0, 50));
}

export function getSavedTheme() {
  try {
    const t = localStorage.getItem(STORAGE_KEYS.THEME);
    if (t === "dark" || t === "light") return t;
  } catch {
    // ignore
  }
  if (typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    return "dark";
  }
  return "light";
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // ignore
  }
}

/**
 * Pure statistics calculator for poll options and votes.
 * Works identically for single, multiple, rating, and duel modes.
 */
export function computePollStats(mode, options, votes) {
  const uniqueVoters = new Set();
  const byOption = new Map();

  for (const opt of options) {
    byOption.set(opt.id, {
      optionId: opt.id,
      voteCount: 0,
      ratingSum: 0,
      avgRating: 0,
      percentage: 0,
      isLeader: false,
    });
  }

  for (const vote of votes) {
    if (vote.voter_token_hash) {
      uniqueVoters.add(vote.voter_token_hash);
    }
    const stat = byOption.get(vote.option_id);
    if (!stat) continue;
    stat.voteCount += 1;
    stat.ratingSum += Number(vote.rating) || 1;
  }

  const totalVotes = votes.length;
  const totalVoters = uniqueVoters.size;

  let maxScore = 0;
  for (const stat of byOption.values()) {
    if (mode === "rating") {
      stat.avgRating = stat.voteCount > 0 ? Number((stat.ratingSum / stat.voteCount).toFixed(2)) : 0;
      stat.percentage = stat.voteCount > 0 ? Math.round((stat.avgRating / 5) * 100) : 0;
      if (stat.avgRating > maxScore) maxScore = stat.avgRating;
    } else if (mode === "multiple") {
      stat.percentage = totalVoters > 0 ? Math.round((stat.voteCount / totalVoters) * 100) : 0;
      if (stat.voteCount > maxScore) maxScore = stat.voteCount;
    } else {
      stat.percentage = totalVotes > 0 ? Math.round((stat.voteCount / totalVotes) * 100) : 0;
      if (stat.voteCount > maxScore) maxScore = stat.voteCount;
    }
  }

  if (maxScore > 0) {
    for (const stat of byOption.values()) {
      const score = mode === "rating" ? stat.avgRating : stat.voteCount;
      if (score === maxScore) {
        stat.isLeader = true;
      }
    }
  }

  return {
    totalVotes,
    totalVoters,
    byOption,
  };
}

export function isPollExpired(poll, nowMs = Date.now()) {
  if (!poll || !poll.expires_at) return false;
  const expMs = new Date(poll.expires_at).getTime();
  return Number.isFinite(expMs) && expMs <= nowMs;
}

export function formatRemainingTime(expiresAt, nowMs = Date.now()) {
  if (!expiresAt) return "Süresiz";
  const diffMs = new Date(expiresAt).getTime() - nowMs;
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Süresi doldu";
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 60) return `${totalMinutes} dk kaldı`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `${hours} sa ${mins} dk kaldı` : `${hours} saat kaldı`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days} gün ${remHours} sa kaldı` : `${days} gün kaldı`;
}

export function normalizeShortCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
}

export function validatePollDraft({ title, description, mode, photoCount }) {
  const cleanTitle = String(title || "").trim();
  const cleanDesc = String(description || "").trim();
  if (cleanTitle.length < 2) {
    return "Anket sorusu en az 2 karakter olmalıdır.";
  }
  if (cleanTitle.length > 140) {
    return "Anket sorusu en fazla 140 karakter olabilir.";
  }
  if (cleanDesc.length > 400) {
    return "Açıklama en fazla 400 karakter olabilir.";
  }
  if (!["single", "multiple", "rating", "duel"].includes(mode)) {
    return "Geçersiz oylama modu seçildi.";
  }
  if (mode === "duel" && photoCount !== 2) {
    return "İkili Düello modu için tam 2 fotoğraf gereklidir.";
  }
  if (photoCount < 2) {
    return "Anket oluşturmak için en az 2 fotoğraf çekmeli veya eklemelisiniz.";
  }
  if (photoCount > 8) {
    return "Bir ankete en fazla 8 fotoğraf eklenebilir.";
  }
  return null;
}
