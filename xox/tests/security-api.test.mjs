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
  // 1. 4 kişilik turnuva odası (3x3 hızlı X-O-X) oluştur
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
  assert.equal(rCreate.status, 201);
  testRoomId = rCreate.data[0].id;
  console.log("✅ Test X-O-X turnuva odası oluşturuldu:", code);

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

  // 3. Yarı final + Final maçı oluştur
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

  // 4. Geçersiz harf ('Z') engeli
  const badLetter = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({
      p_match_id: sfMatch.id,
      p_player_id: players[0].id,
      p_client_token: tokens[0],
      p_cell_index: 0,
      p_letter: "Z",
    }),
  });
  assert.equal(badLetter.data.ok, false);
  console.log("✅ Geçersiz harf sunucu tarafında reddedildi");

  // 5. P1 (0)=X -> P2 (2)=X -> P1 (1)=O koyup X-O-X puanı ve ekstra tur alsın!
  let r1 = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: players[0].id, p_client_token: tokens[0], p_cell_index: 0, p_letter: "X" }),
  });
  assert.equal(r1.data.ok, true);
  assert.equal(r1.data.points_gained, 0);

  let r2 = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: players[1].id, p_client_token: tokens[1], p_cell_index: 2, p_letter: "X" }),
  });
  assert.equal(r2.data.ok, true);

  let r3 = await rest("rpc/xox_make_move", {
    method: "POST",
    body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: players[0].id, p_client_token: tokens[0], p_cell_index: 1, p_letter: "O" }),
  });
  assert.equal(r3.data.ok, true);
  assert.equal(r3.data.points_gained, 1);
  assert.equal(r3.data.extra_turn, true);
  assert.equal(r3.data.blue_score, 1);
  console.log("✅ Sunucu X-O-X puanlamasını (+1) ve ekstra hamle hakkını doğruladı");

  // 6. Kalan kareleri doldur (hep 'O' koyarak başka X-O-X yapmadan tahtayı bitir) -> P1 (1-0) kazansın!
  // Şu an sıra ekstra tur sebebiyle hâlâ P1'de!
  const remaining = [
    [players[0].id, tokens[0], 3, "O"], // P1 -> 0 puan, sıra P2'ye geçer
    [players[1].id, tokens[1], 4, "O"], // P2 -> 0 puan, sıra P1
    [players[0].id, tokens[0], 5, "O"], // P1 -> 0 puan, sıra P2
    [players[1].id, tokens[1], 6, "O"], // P2 -> 0 puan, sıra P1
    [players[0].id, tokens[0], 7, "O"], // P1 -> 0 puan, sıra P2
    [players[1].id, tokens[1], 8, "O"], // P2 -> son kare, tahta doldu! Skor 1-0 P1 kazanır!
  ];
  let lastRes = null;
  for (const [pid, tok, cell, lettr] of remaining) {
    lastRes = await rest("rpc/xox_make_move", {
      method: "POST",
      body: JSON.stringify({ p_match_id: sfMatch.id, p_player_id: pid, p_client_token: tok, p_cell_index: cell, p_letter: lettr }),
    });
    assert.equal(lastRes.data.ok, true);
  }

  assert.equal(lastRes.data.status, "won");
  assert.equal(lastRes.data.winner_symbol, "X");
  assert.equal(lastRes.data.blue_score, 1);
  assert.equal(lastRes.data.red_score, 0);

  // 7. Kaybeden elendi & kazanan Final'e çıktı
  const pCheck = await rest(`xox_players?id=eq.${players[1].id}&select=status`);
  assert.equal(pCheck.data[0].status, "eliminated");

  const fCheck = await rest(`xox_matches?id=eq.${finalMatch.id}&select=player_x_id`);
  assert.equal(fCheck.data[0].player_x_id, players[0].id);
  console.log("✅ Tahta dolunca yüksek X-O-X puanlı kazandı, kaybeden elendi ve kazanan Final'e çıktı!");

  console.log("\n🎉 Tüm canlı Supabase X-O-X puanlama & turnuva testleri geçti!");
} finally {
  if (testRoomId) {
    await rest(`xox_rooms?id=eq.${testRoomId}`, { method: "DELETE" });
    console.log("🧹 Test odası temizlendi.");
  }
}
