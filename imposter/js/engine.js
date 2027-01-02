/**
 * Kim Bu? Imposter - Çekirdek Oyun Motoru (Saf Fonksiyonlar)
 * - Kişi sayısına göre Imposter sınırları
 * - Anti-spoiler ipucu kontrolü (gizli kişinin adını doğrudan yazmayı engeller)
 * - Oylama sonuç analizi ve kazanma koşulu hesaplamaları
 * - Profil istatistik & başarım (rozet) hesaplayıcısı
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ImposterEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const AVATARS = [
    "🕵️", "🦊", "🦉", "🎭", "🦁", "🐺", "🎩", "🧙",
    "🤖", "👾", "🦅", "🐙", "🐼", "🦄", "⚡", "🔥",
  ];

  const BADGES = [
    { id: "first_win", icon: "🏅", title: "İlk Zafer", desc: "İlk oyununu kazan", check: (s) => s.wins >= 1 },
    { id: "sharp_detective", icon: "🔎", title: "Keskin Dedektif", desc: "Köylü olarak 3 oyun kazan", check: (s) => s.villagerWins >= 3 },
    { id: "master_bluffer", icon: "🎭", title: "Usta Blöfçü", desc: "Imposter olarak 2 oyun kazan", check: (s) => s.imposterWins >= 2 },
    { id: "last_second", icon: "⚡", title: "Son Anda Kaçış", desc: "Son şans tahminini doğru bil", check: (s) => s.lastChanceSaves >= 1 },
    { id: "streak_3", icon: "🔥", title: "3'lü Seri", desc: "Üst üste 3 oyun kazan", check: (s) => s.bestStreak >= 3 },
    { id: "veteran", icon: "👑", title: "Masa Müdavimi", desc: "10 oyun oyna", check: (s) => s.games >= 10 },
  ];

  function normalizeTr(text) {
    return String(text || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ı/g, "i")
      .replace(/İ/g, "i")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u");
  }

  /**
   * Kişi sayısına göre izin verilen maksimum Imposter sayısı.
   * Denge kuralı: Imposter sayısı daima toplam oyuncu sayısının yarısından az (1–4 arası).
   */
  function maxImpostersForPlayers(playerCount) {
    const n = Math.max(3, Math.min(16, Number(playerCount) || 3));
    return Math.max(1, Math.min(4, Math.floor((n - 1) / 2)));
  }

  function recommendedImposters(playerCount) {
    const n = Math.max(3, Number(playerCount) || 3);
    if (n <= 5) return 1;
    if (n <= 9) return 2;
    if (n <= 13) return 3;
    return 4;
  }

  function clampImposterCount(requested, playerCount) {
    const max = maxImpostersForPlayers(playerCount);
    return Math.max(1, Math.min(max, Number(requested) || 1));
  }

  /**
   * İpucunda gizli kişinin adı/soyadı doğrudan geçiyorsa true döner (anti-spoiler).
   */
  function containsSecretPersonName(clueText, personName) {
    const normClue = normalizeTr(clueText);
    const parts = normalizeTr(personName)
      .split(/[^a-z]+/)
      .filter((p) => p.length >= 3);
    for (const part of parts) {
      if (normClue.includes(part)) return true;
    }
    return false;
  }

  function isGuessMatchingPerson(guessText, personName) {
    const g = normalizeTr(guessText).replace(/[^a-z0-9]/g, "");
    const p = normalizeTr(personName).replace(/[^a-z0-9]/g, "");
    return g.length >= 3 && g === p;
  }

  /**
   * Oylama dökümü hesaplar.
   */
  function tallyVotes(votes, players) {
    const counts = new Map();
    let skipCount = 0;
    for (const v of votes || []) {
      if (!v.target_id) {
        skipCount++;
      } else {
        counts.set(v.target_id, (counts.get(v.target_id) || 0) + 1);
      }
    }

    const ranking = Array.from(counts.entries())
      .map(([playerId, count]) => {
        const p = (players || []).find((x) => x.id === playerId);
        return { playerId, name: p ? p.name : "Oyuncu", count };
      })
      .sort((a, b) => b.count - a.count);

    const top = ranking[0] || null;
    const second = ranking[1] || null;
    const isTie = !top || (second && second.count === top.count) || skipCount >= top.count;

    return {
      ranking,
      skipCount,
      eliminatedId: isTie ? null : top.playerId,
      isTie,
    };
  }

  function evaluateWinner(aliveVillagers, aliveImposters) {
    if (aliveImposters <= 0) return "villagers";
    if (aliveImposters >= aliveVillagers) return "imposters";
    return null;
  }

  function getEarnedBadges(stats) {
    const safe = Object.assign(
      { games: 0, wins: 0, losses: 0, villagerWins: 0, imposterWins: 0, lastChanceSaves: 0, streak: 0, bestStreak: 0 },
      stats || {}
    );
    return BADGES.map((b) => Object.assign({}, b, { unlocked: Boolean(b.check(safe)) }));
  }

  return {
    AVATARS,
    BADGES,
    normalizeTr,
    maxImpostersForPlayers,
    recommendedImposters,
    clampImposterCount,
    containsSecretPersonName,
    isGuessMatchingPerson,
    tallyVotes,
    evaluateWinner,
    getEarnedBadges,
  };
});
