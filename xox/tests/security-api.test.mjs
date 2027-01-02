import assert from "node:assert/strict";
import crypto from "node:crypto";

const SUPABASE_URL = "https://djvbrdklzvusrjwmfsmk.supabase.co";
const API_KEY = "sb_publishable_pg1QpI5AeKx3BB7ezqhotQ_QA9Hvacg";

async function rest(path, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: API_KEY,
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, data: json };
}

let testRoomId = null;

try {
  // 1. 4 kişilik turnuva odası oluştur
  const code = String(Math.floor(800000 + Math.random() * 199999));
  const rCreate = await rest("xox_rooms", {
    method: "POST",
    body: JSON.stringify({
      code,
      mode: "tournament",
      status: "playing",
      is_public: false,
      max_players: 4,
      board_size: 3,
      win_length: 3,
      infinity_mode: false,
      turn_seconds: 20,
      total_rounds: 2,
    }),
  });
  assert.equal(rCreate.status, 201, `Oda oluşturulamadı: ${JSON.stringify(rCreate.data)}`);
  testRoomId = rCreate.data[0].id;
  console.log("✅ Test turnuva odası oluşturuldu:", code);

  // 2. 4 oyuncu ekle
  const tokens = [0, 1, 2, 3].map(() => crypto.randomUUID());
  const pCreate = await rest("xox_players", {
    method: "POST",
    body: JSON.stringify(
      tokens.map((t, i) => ({
        room_id: testRoomId,
        client_token: t,
        name: `TestOyuncu${i + 1}`,
        team: "unassigned",
        is_host: i === 0,
        status: "active",
      }))
    ),
  });
  assert.equal(pCreate.status, 201);
  const players = pCreate.data;

  // 3. Yarı final + Final maçlarını oluştur
  const empty = new Array(9).fill(null);
  const deadline = new Date(Date.now() + 30000).toISOString();
  const mCreate = await rest("xox_matches", {
    method: "POST",
    body: JSON.stringify([
      {
        room_id: testRoomId,
        match_type: "tournament",
        round_number: 1,
        match_index: 0,
        status: "playing",
        board_size: 3,
        win_length: 3,
        board: empty,
        player_x_id: players[0].id,
        player_o_id: players[1].id,
        current_turn_symbol: "X",
        current_turn_player_id: players[0].id,
        turn_deadline_at: deadline,
      },
      {
        room_id: testRoomId,
        match_type: "tournament",
        round_number: 2,
        match_index: 0,
        status: "waiting",
        board_size: 3,
        win_length: 3,
        board: empty,
        player_x_id: null,
        player_o_id: null,
        current_turn_symbol: "X",
        current_turn_player_id: null,
        turn_deadline_at: null,
      },
    ]),
  });
  assert.equal(mCreate.status, 201);
  const sfMatch = mCreate.data[0];
  const finalMatch = mCreate.data[1];

  // 4. GÜVENLİK: Doğrudan xox_matches PATCH/UPDATE RLS tarafından engellenmeli
  const hijack = await rest(`xox_matches?id=eq.${sfMatch.id}`, {
    method: "PATCH",
    body: JSON.stringify({ winner_symbol: "X", status: "finished" }),
  });
  assert.ok(
    hijack.status === 401 || hijack.status === 403 || (Array.isArray(hijack.data) && hijack.data.length === 0),
    `RLS xox_matches UPDATE'i engellemedi! ${JSON.stringify(hijack)}`
  );
  console.log("✅ RLS doğrudan xox_matches manipülasyonunu engelledi");

  // 5. GÜVENLİK: Yanlış client_token ile hamle reddedilmeli
  const fakeTokenRes = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({
      p_match_id: sfMatch.id,
      p_player_id: players[0].id,
      p_client_token: crypto.randomUUID(),
      p_cell_index: 0,
    }),
  });
  assert.equal(fakeTokenRes.data.ok, false);
  console.log("✅ Sahte kimlik (client_token) ile hamle reddedildi");

  // 6. GÜVENLİK: Sırası olmayan oyuncu (O) hamle yapamamalı
  const wrongTurnRes = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({
      p_match_id: sfMatch.id,
      p_player_id: players[1].id,
      p_client_token: tokens[1],
      p_cell_index: 4,
    }),
  });
  assert.equal(wrongTurnRes.data.ok, false);
  console.log("✅ Sıra dışı hamle reddedildi");

  // 7. Gerçek maç oyna: X (0,1,2) ile kazansın
  const moves = [
    [players[0].id, tokens[0], 0],
    [players[1].id, tokens[1], 3],
    [players[0].id, tokens[0], 1],
    [players[1].id, tokens[1], 4],
  ];
  for (const [pid, tok, cell] of moves) {
    const r = await rest("rpc/xox_make_move", {
      method: "POST",
      body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: pid, p_client_token: tok, p_cell_index: cell }),
    });
    assert.equal(r.data.ok, true);
  }

  // Dolu kareye hamle engeli
  const dupCell = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: players[0].id, p_client_token: tokens[0], p_cell_index: 0 }),
  });
  assert.equal(dupCell.data.ok, false);
  console.log("✅ Dolu kareye hamle reddedildi");

  // Kazanma hamlesi (cell 2)
  const winRes = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: players[0].id, p_client_token: tokens[0], p_cell_index: 2 }),
  });
  assert.equal(winRes.data.ok, true);
  assert.equal(winRes.data.status, "won");
  assert.equal(winRes.data.winner_symbol, "X");
  console.log("✅ Sunucu kazanmayı doğruladı (X kazandı)");

  // 8. Kaybedenin 'eliminated' olduğunu ve kazananın Final maçına taşındığını doğrula
  const pCheck = await rest(`xox_players?id=eq.${players[1].id}&select=status`);
  assert.equal(pCheck.data[0].status, "eliminated");

  const fCheck = await rest(`xox_matches?id=eq.${finalMatch.id}&select=player_x_id`);
  assert.equal(fCheck.data[0].player_x_id, players[0].id);
  console.log("✅ Kaybeden elendi ve kazanan otomatik Final turuna yükseldi!");

  console.log("\n🎉 Tüm canlı Supabase güvenlik ve turnuva entegrasyon testleri geçti!");
} finally {
  if (testRoomId) {
    await rest(`xox_rooms?id=eq.${testRoomId}`, { method: "DELETE" });
    console.log("🧹 Test odası temizlendi.");
  }
}
