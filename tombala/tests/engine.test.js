/**
 * Canlı Tombala — Otomatik Birim ve Kural Motoru Testleri
 * Çalıştırma: node tombala/tests/engine.test.js
 */
"use strict";

const assert = require("assert");
const Engine = require("../js/card-engine.js");
const Profanity = require("../js/profanity.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}: ${err.message}`);
  }
}

console.log("\n=== Tombala Oyun Motoru Birim Testleri ===");

test("1.000 adet üretilen kartın tamamı resmi 90'lık kurallara uyar", () => {
  for (let i = 0; i < 1000; i++) {
    const card = Engine.generateTombalaCard();
    const res = Engine.validateCard(card);
    assert.strictEqual(res.valid, true, `Kart #${i} geçersiz: ${res.reason}`);
  }
});

test("Kart üretimi tekrar etmeyen çeşitli kartlar üretir (100 kartta %100 benzersizlik)", () => {
  const seen = new Set();
  for (let i = 0; i < 100; i++) {
    seen.add(JSON.stringify(Engine.generateTombalaCard()));
  }
  assert.strictEqual(seen.size, 100);
});

test("16 adet geçerli kart teması tanımlı", () => {
  assert.strictEqual(Engine.CARD_THEMES.length, 16);
  Engine.CARD_THEMES.forEach((t) => {
    assert.ok(t.id && t.label && t.bg && t.bg2);
  });
});

test("1-90 sayı çekimi tekrarsızdır ve 90. çekimden sonra null döner", () => {
  const drawn = [];
  for (let i = 0; i < 90; i++) {
    const n = Engine.drawNextNumber(drawn);
    assert.ok(Number.isInteger(n) && n >= 1 && n <= 90);
    assert.strictEqual(drawn.includes(n), false, `Sayı tekrar çekildi: ${n}`);
    drawn.push(n);
  }
  assert.strictEqual(drawn.length, 90);
  assert.strictEqual(Engine.drawNextNumber(drawn), null);
});

test("1. Çinko, 2. Çinko ve Tombala sıralı doğrulama kuralı", () => {
  const card = Engine.generateTombalaCard();
  const r0 = card[0].filter((v) => v !== null);
  const r1 = card[1].filter((v) => v !== null);
  const r2 = card[2].filter((v) => v !== null);

  // Henüz satır bitmedi
  const p0 = Engine.evaluateCardProgress(card, r0.slice(0, 4), r0.slice(0, 4), {}, 1);
  assert.strictEqual(p0.canClaimCinko1, false);
  assert.strictEqual(p0.canClaimCinko2, false);
  assert.strictEqual(p0.canClaimTombala, false);

  // 2 satır birden dolsa bile 1. Çinko alınmadan 2. Çinko açılamaz
  const pBoth = Engine.evaluateCardProgress(card, [...r0, ...r1], [...r0, ...r1], {}, 1);
  assert.strictEqual(pBoth.canClaimCinko1, true);
  assert.strictEqual(pBoth.canClaimCinko2, false);

  // 1. Çinko alındıktan sonra 2. Çinko açılır
  const pC2 = Engine.evaluateCardProgress(
    card,
    [...r0, ...r1],
    [...r0, ...r1],
    { cinko1: { player_id: "p1" } },
    1
  );
  assert.strictEqual(pC2.canClaimCinko1, false);
  assert.strictEqual(pC2.canClaimCinko2, true);
  assert.strictEqual(pC2.canClaimTombala, false);

  // 3 satır tamamlanınca Tombala açılır
  const pTom = Engine.evaluateCardProgress(
    card,
    [...r0, ...r1, ...r2],
    [...r0, ...r1, ...r2],
    { cinko1: { player_id: "p1" }, cinko2: { player_id: "p2" } },
    1
  );
  assert.strictEqual(pTom.canClaimTombala, true);
  assert.strictEqual(pTom.remainingCount, 0);
});

test("Çekilmemiş sayıları işaretlemek sahte Çinko/Tombala üretmez", () => {
  const card = Engine.generateTombalaCard();
  const all = Engine.getCardNumbers(card);
  const prog = Engine.evaluateCardProgress(card, [all[0]], all, {}, 1);
  assert.strictEqual(prog.validMarkedCount, 1);
  assert.strictEqual(prog.canClaimCinko1, false);
  assert.strictEqual(prog.canClaimTombala, false);
});

test("2. Torba Döngüsü (bagCycle=2): önceki döngü işaretleri geçerli kalır", () => {
  const card = Engine.generateTombalaCard();
  const all = Engine.getCardNumbers(card);
  const prog = Engine.evaluateCardProgress(
    card,
    [all[0]],
    all,
    { cinko1: { player_id: "a" }, cinko2: { player_id: "b" } },
    2
  );
  assert.strictEqual(prog.validMarkedCount, 15);
  assert.strictEqual(prog.canClaimTombala, true);
});

test("6 haneli oda kodu üretici formatı", () => {
  for (let i = 0; i < 50; i++) {
    assert.match(Engine.generateRoomCode(), /^\d{6}$/);
  }
});

test("Türkçe argo/küfür filtresi isim ve mesajlarda argo ve kaçışları engeller", () => {
  assert.strictEqual(Profanity.containsProfanity("amk"), true);
  assert.strictEqual(Profanity.containsProfanity("s.i.k.t.i.r"), true);
  assert.strictEqual(Profanity.containsProfanity("o r o s p u"), true);
  assert.strictEqual(Profanity.containsProfanity("s4lak"), true);
  assert.strictEqual(Profanity.containsProfanity("Yusuf"), false);
  assert.strictEqual(Profanity.containsProfanity("Selam herkese bol şans!"), false);
  assert.strictEqual(Profanity.containsProfanity("Malzeme hazır, başlıyoruz"), false);
});

console.log(`\nSonuç: ${passed} başarılı, ${failed} başarısız.\n`);
process.exit(failed > 0 ? 1 : 0);
