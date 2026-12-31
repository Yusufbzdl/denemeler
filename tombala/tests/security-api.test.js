/**
 * Canlı Tombala — Sunucu Güvenliği, Hile Önleme & API Entegrasyon Testleri
 * Gerçek Supabase REST API üzerinden çalıştırılır ve tüm test verilerini temizler.
 * Çalıştırma: node tombala/tests/security-api.test.js
 */
"use strict";

const assert = require("assert");
const Engine = require("../js/card-engine.js");

const BASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co/rest/v1";
const KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";
const HEADERS = {
  apikey: KEY,
  Authorization: "Bearer " + KEY,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}: ${err.message}`);
  }
}

async function req(path, opts) {
  const res = await fetch(BASE_URL + path, { headers: HEADERS, ...opts });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch (_) {}
  return { status: res.status, ok: res.ok, json, text };
}

(async () => {
  console.log("\n=== Sunucu Güvenliği & API Entegrasyon Testleri ===");

  const code = String(800000 + Math.floor(Math.random() * 190000));
  const hostId = "33333333-3333-4333-8333-333333333333";
  const card = Engine.generateTombalaCard();
  const cardNums = Engine.getCardNumbers(card);
  const notInCard = Array.from({ length: 90 }, (_, i) => i + 1).find((n) => !cardNums.includes(n));

  await test("Oda ve oyuncu oluşturma", async () => {
    const r1 = await req("/tombala_rooms", {
      method: "POST",
      body: JSON.stringify({ code, host_id: hostId, status: "lobby", round_number: 1, drawn_numbers: [] }),
    });
    assert.strictEqual(r1.ok, true, r1.text);

    const r2 = await req("/tombala_players", {
      method: "POST",
      body: JSON.stringify({
        id: hostId,
        room_code: code,
        name: "SecTestHost",
        avatar_color: "crimson",
        is_host: true,
        card,
        marked: [],
      }),
    });
    assert.strictEqual(r2.ok, true, r2.text);
  });

  await test("Oyun aktifken kart değiştirme sunucu (Postgres) tarafından reddedilir", async () => {
    await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "playing", drawn_numbers: [cardNums[0]], current_number: cardNums[0] }),
    });
    const fakeCard = Engine.generateTombalaCard();
    const res = await req(`/tombala_players?id=eq.${hostId}`, {
      method: "PATCH",
      body: JSON.stringify({ card: fakeCard }),
    });
    assert.strictEqual(res.ok, false, "Oyun aktifken kart değiştirilebilmemeli!");
  });

  await test("Kartta olmayan sayıyı işaretleme sunucu tarafından reddedilir", async () => {
    const res = await req(`/tombala_players?id=eq.${hostId}`, {
      method: "PATCH",
      body: JSON.stringify({ marked: [notInCard] }),
    });
    assert.strictEqual(res.ok, false, "Kartta olmayan sayı reddedilmeli!");
  });

  await test("Henüz çekilmemiş sayıyı işaretleme sunucu tarafından reddedilir", async () => {
    const res = await req(`/tombala_players?id=eq.${hostId}`, {
      method: "PATCH",
      body: JSON.stringify({ marked: [cardNums[1]] }),
    });
    assert.strictEqual(res.ok, false, "Çekilmemiş sayı reddedilmeli!");
  });

  await test("Aynı sayının ikinci kez çekilmesi sunucu tarafından reddedilir", async () => {
    const res = await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({ drawn_numbers: [cardNums[0], cardNums[0]] }),
    });
    assert.strictEqual(res.ok, false, "Mükerrer sayı reddedilmeli!");
  });

  await test("Sahte Tombala bildirimi sunucu tarafından reddedilir", async () => {
    const res = await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({
        claims: { cinko1: null, cinko2: null, tombala: { player_id: hostId, player_name: "SecTestHost" } },
      }),
    });
    assert.strictEqual(res.ok, false, "Sahte Tombala reddedilmeli!");
  });

  await test("Gerçek 1. Çinko sunucu tarafından kabul edilir ve üzerine yazılamaz", async () => {
    const row0 = card[0].filter((v) => v !== null);
    await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({ drawn_numbers: row0, current_number: row0[4] }),
    });
    const mRes = await req(`/tombala_players?id=eq.${hostId}`, {
      method: "PATCH",
      body: JSON.stringify({ marked: row0 }),
    });
    assert.strictEqual(mRes.ok, true, mRes.text);

    const claimOk = await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({
        claims: { cinko1: { player_id: hostId, player_name: "SecTestHost" }, cinko2: null, tombala: null },
      }),
    });
    assert.strictEqual(claimOk.ok, true, claimOk.text);

    // Kazanılmış 1. Çinko'nun üzerine başka oyuncu yazma girişimi reddedilmeli
    const overwrite = await req(`/tombala_rooms?code=eq.${code}`, {
      method: "PATCH",
      body: JSON.stringify({
        claims: { cinko1: { player_id: hostId, player_name: "Hacker" }, cinko2: null, tombala: null },
      }),
    });
    assert.strictEqual(overwrite.ok, false, "Kazanılmış ödül değiştirilememeli!");
  });

  await test("Son oyuncu çıktığında boş oda otomatik olarak silinir", async () => {
    const del = await req(`/tombala_players?id=eq.${hostId}`, { method: "DELETE" });
    assert.strictEqual(del.ok, true, del.text);

    const check = await req(`/tombala_rooms?code=eq.${code}`, { method: "GET" });
    assert.strictEqual(Array.isArray(check.json) && check.json.length === 0, true, "Boş oda silinmeli!");
  });

  console.log(`\nSonuç: ${passed} başarılı, ${failed} başarısız.\n`);
  process.exit(failed > 0 ? 1 : 0);
})();
