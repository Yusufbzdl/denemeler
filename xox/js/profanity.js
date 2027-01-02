/**
 * XOX Arena - Kapsamlı Türkçe & İngilizce Argo / Küfür Filtresi
 * - ooguz/turkce-kufur-karaliste & Türkçe sondan eklemeli dil kalıpları baz alınarak hazırlanmıştır.
 * - Beyaz liste (whitelist) ile "Kemal, Boksör, Malatya, Götür, Kazanç, Sıkıntı" gibi temiz kelimelerde yanlış pozitif engellenir.
 * - Leetspeak (4mk, s1ktir, s2k, 0r0spu), sembol/yıldız (s*ktir) ve aralıklı harf (a.m.k, o ç) kaçışlarını yakalar.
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

  // Yanlış pozitif önlemek için kesinlikle temiz kabul edilen kelimeler (ASCII normalize)
  const WHITELIST = new Set([
    "kemal", "boks", "boksor", "boksu", "amca", "amcam", "amcasi",
    "malatya", "malzeme", "maliyet", "malik", "malum", "imalat",
    "gotur", "goturdum", "goturmek", "goturen", "goturuyor", "goturur",
    "sikinti", "sikildim", "sikici", "sikistir", "sikisik", "sikisma",
    "kazan", "kazanc", "kazandim", "kazanan", "pide", "piknik", "pilot",
    "italya", "italyan", "okan", "sila", "yusuf", "mert", "salata", "salatalik",
  ]);

  // Tam kelime eşleşmesi yasaklı kelimeler ve kısaltmalar
  const EXACT_BANNED = new Set([
    "amk", "aq", "amq", "mk", "mq", "oc", "sg", "sktr", "skm", "skym", "anskm", "aqk",
    "sik", "sikim", "sikin", "siker", "sikik", "sikerim", "sikeyim", "sikis", "siktir", "siktirgit", "siksok", "s2m", "s2k", "s2tir",
    "orospu", "oruspu", "orospucocugu", "orospucocu", "pic", "picler", "picin",
    "yarrak", "yarak", "yarragim", "yarragi", "tasak", "tassak", "dassak",
    "amcik", "amcigi", "amciga", "am", "amina", "aminakoyim", "aminakoyayim", "amq",
    "got", "gotu", "gotun", "gotune", "gotten", "gotveren", "gotlek", "gotos",
    "ibne", "ipne", "ibneler", "pezevenk", "pezo", "kahpe", "kaltak", "surtuk", "fahise", "kevase",
    "bok", "boktan", "boklu", "boklar", "sicarim", "sictim", "siciyim",
    "gerizekali", "salak", "salaklar", "salaksin", "aptal", "aptallar", "aptalsin",
    "mal", "mallar", "malsin", "dangalak", "ahmak", "enayi", "gerzek", "embesil", "beyinsiz",
    "lavuk", "dallama", "haysiyetsiz", "serefsiz", "serefsizler", "namussuz", "kansiz", "alçak", "alcak",
    "pust", "yavsak", "yavsaklar", "gavat", "itoglu", "kopek", "zikkim",
    "ananisikeyim", "ananisikim", "anasini", "anani", "ebeni", "ebesini", "bacini", "avradini", "zikerim",
    "fuck", "fucking", "fucker", "shit", "bitch", "asshole", "motherfucker", "dick", "cunt", "bastard", "slut", "whore", "retard",
  ]);

  // Ek alabilen kesin yasaklı Türkçe kökler (önek eşleşmesi)
  const PREFIX_BANNED = [
    "siktir", "sikeyim", "sikerim", "sikis", "sikik", "orospu", "oruspu",
    "yarrak", "yarak", "tasak", "tassak", "dassak", "amcik", "aminakoy",
    "gotveren", "gotlek", "pezevenk", "yavsak", "serefsiz", "namussuz",
    "haysiyetsiz", "gerizekali", "dangalak", "dallama", "kahpe", "kaltak",
    "surtuk", "fahise", "kevase", "ibne", "ipne", "gavat", "boktan",
    "salak", "aptal", "ananisik", "fuck", "bitch", "asshole", "motherfuck",
  ];

  // Kelime içine gizlense bile kesin yasaklı alt-dizeler
  const SUBSTRING_BANNED = [
    "siktir", "sikeyim", "sikerim", "sikis", "orospu", "oruspu",
    "yarrak", "amcik", "aminakoy", "gotveren", "pezevenk", "yavsak",
    "serefsiz", "gerizekali", "ananisik", "motherfuck", "asshole", "fuck", "bitch",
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
      .replace(/2/g, "i")
      .replace(/3/g, "e")
      .replace(/4/g, "a")
      .replace(/5/g, "s")
      .replace(/7/g, "t")
      .replace(/@/g, "a")
      .replace(/\$/g, "s")
      .replace(/!/g, "i")
      .replace(/\*/g, "i");
  }

  function collapseRepeats(word) {
    return word.replace(/(.)\1+/g, "$1");
  }

  function checkTokenList(tokens) {
    for (const token of tokens) {
      if (WHITELIST.has(token)) continue;
      const collapsed = collapseRepeats(token);
      if (WHITELIST.has(collapsed)) continue;

      if (EXACT_BANNED.has(token) || EXACT_BANNED.has(collapsed)) {
        return true;
      }
      for (const prefix of PREFIX_BANNED) {
        if (token.startsWith(prefix) || collapsed.startsWith(prefix)) {
          return true;
        }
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

    // 1. Sayıları ayırıcı kabul eden kelime kontrolü (ör: "salak123" -> "salak")
    const plainTokens = normalizeLettersOnly(raw).split(/[^a-z]+/).filter(Boolean);
    if (checkTokenList(plainTokens)) return true;
    if (checkSpacedSingleLetters(plainTokens)) return true;

    // 2. Leetspeak ve sembol sansürü kontrolü (ör: "4mk", "s1ktir", "s*ktir", "0r0spu", "s2k", "a.m.k")
    const norm = normalizeText(raw);
    const leetTokens = norm.split(/[^a-z]+/).filter(Boolean);
    if (checkTokenList(leetTokens)) return true;
    if (checkSpacedSingleLetters(leetTokens)) return true;

    // 3. Harfleri nokta/boşluk/tire ile ayırarak uzun küfür kaçırma girişimi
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
