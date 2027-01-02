import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Profanity = require("../js/profanity.js");
const People = require("../js/people.js");
const Engine = require("../js/engine.js");

test("Argo/küfür filtresi: yasaklı kelimeleri, leetspeak ve aralıklı harfleri yakalar", () => {
  const badSamples = ["amk", "s1ktir", "4mk", "a.m.k", "o ç", "salak123", "orospu", "s*ktir", "fuck", "pezevenk"];
  for (const s of badSamples) {
    assert.equal(Profanity.containsProfanity(s), true, `Yakalanmalıydı: ${s}`);
  }
});

test("Argo/küfür filtresi: temiz Türkçe kelimelerde yanlış pozitif üretmez", () => {
  const cleanSamples = ["Kemal Sunal", "Malatya", "Boksör", "Sıkıntı yok", "Götürdüm", "Kazanç", "Amcam", "DedektifEce"];
  for (const s of cleanSamples) {
    assert.equal(Profanity.containsProfanity(s), false, `Temiz olmalıydı: ${s}`);
  }
});

test("Kişi kartı havuzu: en az 130 benzersiz kişi, 10 kategori, eksiksiz özellikler ve SVG yedek üretimi", () => {
  const all = People.getAllPeople();
  assert.ok(all.length >= 130, `Beklenen >= 130, bulunan: ${all.length}`);
  assert.equal(People.getAllCategories().length, 10, "10 kategori olmalı (Tümü dahil)");

  const ids = new Set();
  for (const p of all) {
    assert.ok(p.id && !ids.has(p.id), `Tekil ID olmalı: ${p.id}`);
    ids.add(p.id);
    assert.ok(p.name && p.profession && p.era && p.origin && p.bio, `Eksik alan: ${p.id}`);
    assert.ok(Array.isArray(p.traits) && p.traits.length >= 3, `En az 3 özellik olmalı: ${p.id}`);
    assert.ok(People.CATEGORIES[p.category], `Geçerli kategori olmalı: ${p.category}`);
    const svg = People.buildFallbackSvgDataUrl(p);
    assert.ok(svg.startsWith("data:image/svg+xml"), `SVG data URL üretilmeli: ${p.id}`);
  }
});

test("Kişi sayısına göre Imposter sınırları dengeli (her zaman < toplam/2)", () => {
  assert.equal(Engine.maxImpostersForPlayers(3), 1);
  assert.equal(Engine.maxImpostersForPlayers(5), 2);
  assert.equal(Engine.maxImpostersForPlayers(8), 3);
  assert.equal(Engine.maxImpostersForPlayers(12), 4);
  assert.equal(Engine.clampImposterCount(5, 4), 1);
  assert.equal(Engine.clampImposterCount(2, 6), 2);
});

test("Anti-spoiler: gizli kişinin adını/soyadını ipucunda yakalar", () => {
  assert.equal(Engine.containsSecretPersonName("Barış çok iyi şarkıcı", "Barış Manço"), true);
  assert.equal(Engine.containsSecretPersonName("Manco yüzük takar", "Barış Manço"), true);
  assert.equal(Engine.containsSecretPersonName("Uzun saçlı Anadolu rock sanatçısı", "Barış Manço"), false);
  assert.equal(Engine.isGuessMatchingPerson("baris manco", "Barış Manço"), true);
});

test("Oylama sayımı, eşitlik ve kazanma koşulları", () => {
  const players = [
    { id: "p1", name: "Ali" },
    { id: "p2", name: "Veli" },
    { id: "p3", name: "Ayşe" },
  ];

  const clearWin = Engine.tallyVotes(
    [{ voter_id: "p1", target_id: "p3" }, { voter_id: "p2", target_id: "p3" }, { voter_id: "p3", target_id: "p1" }],
    players
  );
  assert.equal(clearWin.isTie, false);
  assert.equal(clearWin.eliminatedId, "p3");

  const tie = Engine.tallyVotes(
    [{ voter_id: "p1", target_id: "p2" }, { voter_id: "p2", target_id: "p1" }],
    players
  );
  assert.equal(tie.isTie, true);
  assert.equal(tie.eliminatedId, null);

  assert.equal(Engine.evaluateWinner(2, 0), "villagers");
  assert.equal(Engine.evaluateWinner(1, 1), "imposters");
  assert.equal(Engine.evaluateWinner(3, 1), null);
});

test("Profil başarımları doğru açılır", () => {
  const badges = Engine.getEarnedBadges({ games: 10, wins: 5, villagerWins: 3, imposterWins: 2, lastChanceSaves: 1, bestStreak: 3 });
  assert.equal(badges.every((b) => b.unlocked), true);
});
