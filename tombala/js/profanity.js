/**
 * Türkçe Argo ve Küfür Filtresi (İsim & Sohbet Koruması)
 * - Türkçe karakter normalizasyonu, sembol/sayı (l33t) kaçış temizliği ve harf tekrarı daraltma
 * - Hem tarayıcı (window.TombalaProfanity) hem Node.js test ortamında çalışır
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TombalaProfanity = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Kesin yasaklı tam kelimeler (normalleştirilmiş ASCII)
  const EXACT_BANNED = new Set([
    "amk", "aq", "amq", "mk", "mq", "oc", "oç", "sg", "siktir", "sktr",
    "sik", "sikim", "sikeyim", "sikis", "sikerim", "siktirgit", "siker",
    "orospu", "orospucocugu", "oruspu", "piç", "pic", "yarrak", "yarak",
    "yarragim", "amcik", "amcık", "got", "gotveren", "gotune", "gotten",
    "ibne", "ipne", "pezevenk", "kahpe", "kaltak", "surtuk", "fahise",
    "bok", "boktan", "gerizekali", "salak", "aptal", "mal", "dangalak",
    "lavuk", "dallama", "haysiyetsiz", "serefsiz", "namussuz", "pust",
    "yavsak", "gavat", "pezo", "mk", "ananisikeyim", "anasini", "ebeni",
    "fuck", "fucking", "shit", "bitch", "asshole", "dick", "cunt",
  ]);

  // Kelime içinde geçmesi kesin argo/küfür sayılan kökler
  const SUBSTRING_BANNED = [
    "siktir", "sikeyim", "sikerim", "sikis", "orospu", "oruspu",
    "yarrak", "amcik", "gotveren", "pezevenk", "yavsak", "serefsiz",
    "gerizekali", "ananisik", "fuck", "bitch", "asshole",
  ];

  function normalizeText(input) {
    return String(input || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ı/g, "i")
      .replace(/İ/g, "i")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u")
      .replace(/0/g, "o")
      .replace(/1/g, "i")
      .replace(/3/g, "e")
      .replace(/4/g, "a")
      .replace(/5/g, "s")
      .replace(/7/g, "t")
      .replace(/@/g, "a")
      .replace(/\$/g, "s")
      .replace(/!/g, "i");
  }

  function collapseRepeats(word) {
    return word.replace(/(.)\1+/g, "$1");
  }

  function containsProfanity(text) {
    const raw = String(text || "").trim();
    if (!raw) return false;

    const norm = normalizeText(raw);

    // 1. Kelime bazlı kontrol (noktalama/boşlukla ayrılmış)
    const tokens = norm.split(/[^a-z]+/).filter(Boolean);
    for (const token of tokens) {
      const collapsed = collapseRepeats(token);
      if (EXACT_BANNED.has(token) || EXACT_BANNED.has(collapsed)) {
        return true;
      }
      for (const rootWord of SUBSTRING_BANNED) {
        if (token.includes(rootWord) || collapsed.includes(rootWord)) {
          return true;
        }
      }
    }

    // 2. Harfleri noktayla/boşlukla ayırarak kaçma girişimi (örn: "s.i.k.t.i.r" veya "o r o s p u")
    const compact = collapseRepeats(norm.replace(/[^a-z]/g, ""));
    for (const rootWord of SUBSTRING_BANNED) {
      if (compact.includes(rootWord)) {
        return true;
      }
    }

    return false;
  }

  function assertCleanName(name) {
    if (containsProfanity(name)) {
      throw new Error("Oyuncu adında uygunsuz veya argo ifadeler kullanılamaz.");
    }
  }

  function assertCleanMessage(body) {
    if (containsProfanity(body)) {
      throw new Error("Mesajında uygunsuz veya argo ifadeler bulunuyor, gönderilemedi.");
    }
  }

  return {
    containsProfanity,
    assertCleanName,
    assertCleanMessage,
  };
});
