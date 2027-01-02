/**
 * XOX Arena - Türkçe & İngilizce Argo / Küfür Filtresi (İsim & Sohbet Koruması)
 * - Türkçe karakter normalizasyonu, sembol/sayı (leetspeak) temizliği, harf tekrarı ve noktalama kaçışı tespiti
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.XoxProfanity = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const EXACT_BANNED = new Set([
    "amk", "aq", "amq", "mk", "mq", "oc", "oç", "sg", "siktir", "sktr",
    "sik", "sikim", "sikeyim", "sikis", "sikerim", "siktirgit", "siker", "sikin",
    "orospu", "orospucocugu", "oruspu", "pic", "piç", "yarrak", "yarak",
    "yarragim", "amcik", "amcık", "got", "gotveren", "gotune", "gotten",
    "ibne", "ipne", "pezevenk", "kahpe", "kaltak", "surtuk", "fahise",
    "bok", "boktan", "gerizekali", "salak", "aptal", "mal", "dangalak",
    "lavuk", "dallama", "haysiyetsiz", "serefsiz", "namussuz", "pust",
    "yavsak", "gavat", "pezo", "ananisikeyim", "anasini", "ebeni", "zikerim",
    "fuck", "fucking", "shit", "bitch", "asshole", "dick", "cunt", "bastard",
  ]);

  const SUBSTRING_BANNED = [
    "siktir", "sikeyim", "sikerim", "sikis", "orospu", "oruspu",
    "yarrak", "amcik", "gotveren", "pezevenk", "yavsak", "serefsiz",
    "gerizekali", "ananisik", "fuck", "bitch", "asshole",
  ];

  function normalizeLettersOnly(input) {
    return String(input || "")
      .toLocaleLowerCase("tr-TR")
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ı/g, "i")
      .replace(/İ/g, "i")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u");
  }

  function normalizeText(input) {
    return normalizeLettersOnly(input)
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

  function checkTokenList(tokens) {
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
    return false;
  }

  function checkSpacedSingleLetters(tokens) {
    // "a m k", "o.c.", "s.g" gibi ardışık tek harfli parçalardan oluşan kaçışları yakala
    let run = "";
    for (let i = 0; i <= tokens.length; i++) {
      const tok = i < tokens.length ? tokens[i] : "";
      if (tok.length === 1) {
        run += tok;
      } else {
        if (run.length >= 2) {
          const collapsed = collapseRepeats(run);
          if (EXACT_BANNED.has(run) || EXACT_BANNED.has(collapsed)) {
            return true;
          }
        }
        run = "";
      }
    }
    return false;
  }

  function containsProfanity(text) {
    const raw = String(text || "").trim();
    if (!raw) return false;

    // 1. Rakamları ayırıcı kabul eden kelime kontrolü (ör: "salak123" -> "salak")
    const plainTokens = normalizeLettersOnly(raw).split(/[^a-z]+/).filter(Boolean);
    if (checkTokenList(plainTokens)) return true;
    if (checkSpacedSingleLetters(plainTokens)) return true;

    // 2. Leetspeak normalizasyonlu kelime kontrolü (ör: "4mk", "s1ktir", "a.m.k", "o.ç")
    const norm = normalizeText(raw);
    const leetTokens = norm.split(/[^a-z]+/).filter(Boolean);
    if (checkTokenList(leetTokens)) return true;
    if (checkSpacedSingleLetters(leetTokens)) return true;

    // 3. Harfleri nokta/boşluk/tire ile ayırarak kaçma girişimi (ör: "s.i.k.t.i.r", "o r o s p u")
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
      throw new Error("Oyuncu adında argo veya uygunsuz ifadeler kullanılamaz.");
    }
  }

  function assertCleanMessage(body) {
    if (containsProfanity(body)) {
      throw new Error("Sohbette argo veya uygunsuz ifadeler kullanılamaz.");
    }
  }

  return {
    containsProfanity,
    assertCleanName,
    assertCleanMessage,
  };
});
