import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
const SUPABASE_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

async function rpc(name, body) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body || {}),
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

async function restSelect(table, query = "") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

test("Güvenlik: gizli tablolara (imposter_room_secrets & imposter_player_secrets) doğrudan anon erişimi engellidir", async () => {
  const r1 = await restSelect("imposter_room_secrets", "?select=*");
  assert.equal(r1.ok, false, "imposter_room_secrets okunamamalı");

  const r2 = await restSelect("imposter_player_secrets", "?select=*");
  assert.equal(r2.ok, false, "imposter_player_secrets okunamamalı");
});

test("Sunucu argo engeli: argo isimle oda kurulamaz", async () => {
  const token = "test-" + crypto.randomUUID();
  const res = await rpc("imposter_create_room", {
    p_client_token: token,
    p_player_name: "s1ktirgit",
    p_room_name: "Temiz Oda",
  });
  assert.equal(res.ok, false);
  assert.match(String(res.data?.message || ""), /argo|uygunsuz/i);
});

test("Uçtan uca oyun akışı: oda kur, 3 kişi katıl, rol izolasyonu, anti-spoiler, argo sohbet engeli ve kurucu devri", async () => {
  const t1 = "test-" + crypto.randomUUID();
  const t2 = "test-" + crypto.randomUUID();
  const t3 = "test-" + crypto.randomUUID();

  // 1. Şifreli özel oda kur
  const created = await rpc("imposter_create_room", {
    p_client_token: t1,
    p_player_name: "KurucuAli",
    p_room_name: "Test Masası",
    p_is_public: false,
    p_password: "gizli",
    p_max_players: 6,
    p_imposter_count: 1,
    p_category: "muzik",
    p_total_clue_rounds: 1,
  });
  assert.equal(created.ok, true, JSON.stringify(created.data));
  const { room_id: roomId, code } = created.data;

  try {
    // 2. Yanlış şifre reddedilmeli
    const wrongPass = await rpc("imposter_join_room", {
      p_code: code,
      p_client_token: t2,
      p_player_name: "DedektifEce",
      p_password: "yanlis",
    });
    assert.equal(wrongPass.ok, false);

    // 3. Doğru şifreyle 2. ve 3. oyuncu katılsın
    const j2 = await rpc("imposter_join_room", { p_code: code, p_client_token: t2, p_player_name: "DedektifEce", p_password: "gizli" });
    const j3 = await rpc("imposter_join_room", { p_code: code, p_client_token: t3, p_player_name: "OyuncuMert", p_password: "gizli" });
    assert.equal(j2.ok, true);
    assert.equal(j3.ok, true);

    // 4. Argo mesaj engellenmeli
    const badChat = await rpc("imposter_send_message", { p_room_id: roomId, p_client_token: t1, p_content: "sen tam bir amk" });
    assert.equal(badChat.ok, false);

    // 5. Temiz mesaj geçmeli
    const okChat = await rpc("imposter_send_message", { p_room_id: roomId, p_client_token: t1, p_content: "Herkese bol şans!" });
    assert.equal(okChat.ok, true);

    // 6. Kurucu oyunu başlatsın
    const started = await rpc("imposter_start_round", {
      p_room_id: roomId,
      p_client_token: t1,
      p_person_id: "baris-manco",
      p_person_name: "Barış Manço",
      p_person_category: "muzik",
    });
    assert.equal(started.ok, true, JSON.stringify(started.data));

    // 7. Rol izolasyonu kontrolü: 1 imposter (person_id === null), 2 köylü (person_id === 'baris-manco')
    const [r1, r2, r3] = await Promise.all([
      rpc("imposter_get_my_role", { p_room_id: roomId, p_client_token: t1 }),
      rpc("imposter_get_my_role", { p_room_id: roomId, p_client_token: t2 }),
      rpc("imposter_get_my_role", { p_room_id: roomId, p_client_token: t3 }),
    ]);
    assert.equal(r1.ok && r2.ok && r3.ok, true);

    const roles = [r1.data, r2.data, r3.data];
    const imposters = roles.filter((r) => r.role === "imposter");
    const villagers = roles.filter((r) => r.role === "villager");
    assert.equal(imposters.length, 1);
    assert.equal(villagers.length, 2);
    assert.equal(imposters[0].person_id, null, "Imposter gizli kişiyi GÖRMEMELİ!");
    assert.equal(imposters[0].category, "muzik", "Kategori ipucu açıksa imposter kategoriyi görmeli");
    for (const v of villagers) {
      assert.equal(v.person_id, "baris-manco", "Köylüler gizli kişiyi görmeli");
    }

    // 8. Public imposter_rooms tablosunda revealed_person_id oyun sürerken NULL olmalı
    const pubRoom = await restSelect("imposter_rooms", `?id=eq.${roomId}&select=status,revealed_person_id`);
    assert.equal(pubRoom.ok, true);
    assert.equal(pubRoom.data[0].revealed_person_id, null, "Oyun sürerken gizli kişi açık tabloda görünmemeli!");

    // 9. Kurucu rol ekranını erken geçsin -> clues fazı başlasın
    const skipRes = await rpc("imposter_skip_reveal", { p_room_id: roomId, p_client_token: t1 });
    assert.equal(skipRes.ok, true);

    // 10. Imposter canlı "Tahmin Et" ile doğru ismi bilirse ANINDA kazanmalı!
    const impIndex = roles.findIndex((r) => r.role === "imposter");
    const impToken = [t1, t2, t3][impIndex];
    const guessRes = await rpc("imposter_guess_person", {
      p_room_id: roomId,
      p_client_token: impToken,
      p_guess_person_id: "baris-manco",
      p_guess_text: "Barış Manço",
    });
    assert.equal(guessRes.ok, true, JSON.stringify(guessRes.data));
    assert.equal(guessRes.data.correct, true);
    assert.equal(guessRes.data.winner, "imposters");
  } finally {
    // 9. Tüm test oyuncularını odadan çıkar (otomatik kurucu devri + oda kapanışı)
    await rpc("imposter_leave_room", { p_room_id: roomId, p_client_token: t1 });
    await rpc("imposter_leave_room", { p_room_id: roomId, p_client_token: t2 });
    await rpc("imposter_leave_room", { p_room_id: roomId, p_client_token: t3 });
  }
});
