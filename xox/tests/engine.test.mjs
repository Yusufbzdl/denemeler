import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Engine = require("../js/engine.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`✅ ${name}`);
}

test("3x3 klasik yatay/dikey/çapraz kazanma tespiti", () => {
  const b = ["X", "X", "X", null, "O", null, "O", null, null];
  const res = Engine.checkBoardState(b, 3, 3, false);
  assert.equal(res.status, "won");
  assert.equal(res.winner, "X");
  assert.deepEqual(res.winningLine, [0, 1, 2]);

  const diag = ["O", "X", null, "X", "O", null, null, null, "O"];
  const resDiag = Engine.checkBoardState(diag, 3, 3, false);
  assert.equal(resDiag.status, "won");
  assert.equal(resDiag.winner, "O");
  assert.deepEqual(resDiag.winningLine, [0, 4, 8]);
});

test("3x3 beraberlik tespiti", () => {
  const drawBoard = ["X", "O", "X", "X", "O", "O", "O", "X", "X"];
  const res = Engine.checkBoardState(drawBoard, 3, 3, false);
  assert.equal(res.status, "draw");
  assert.equal(res.winner, null);
});

test("Sonsuz 3-Taş modu en eski taşı otomatik siler", () => {
  let state = {
    board: Engine.createEmptyBoard(3),
    boardSize: 3,
    winLength: 3,
    infinityMode: true,
    moveHistory: [],
    status: "playing",
    turnSymbol: "X",
  };
  const seq = [
    [0, "X"], [4, "O"],
    [1, "X"], [8, "O"],
    [6, "X"], [2, "O"],
  ];
  for (const [idx, sym] of seq) {
    const r = Engine.applyMove(state, idx, sym);
    assert.equal(r.ok, true);
    state = { ...state, ...r };
  }
  assert.equal(Engine.getExpiringCell(state.moveHistory, "X", true, 3), 0);
  const r7 = Engine.applyMove(state, 5, "X");
  assert.equal(r7.ok, true);
  assert.equal(r7.removedIdx, 0);
  assert.equal(r7.board[0], null);
  assert.equal(r7.board[5], "X");
});

test("5x5 (4'lü) ve 9x9 (5'li) dinamik kazanma kontrolü", () => {
  const b5 = Engine.createEmptyBoard(5);
  // Ters çapraz 4'lü: (0,4), (1,3), (2,2), (3,1)
  b5[4] = "O";
  b5[8] = "O";
  b5[12] = "O";
  b5[16] = "O";
  const r5 = Engine.checkBoardState(b5, 5, 4, false);
  assert.equal(r5.status, "won");
  assert.equal(r5.winner, "O");
  assert.deepEqual(r5.winningLine, [4, 8, 12, 16]);

  const b9 = Engine.createEmptyBoard(9);
  for (let c = 2; c < 7; c++) b9[4 * 9 + c] = "X";
  const r9 = Engine.checkBoardState(b9, 9, 5, false);
  assert.equal(r9.status, "won");
  assert.equal(r9.winner, "X");
  assert.equal(r9.winningLine.length, 5);
});

test("Dolu kareye veya yanlış sırada hamle engellenir", () => {
  const state = {
    board: ["X", null, null, null, null, null, null, null, null],
    boardSize: 3,
    winLength: 3,
    status: "playing",
    turnSymbol: "O",
  };
  assert.equal(Engine.applyMove(state, 0, "O").ok, false);
  assert.equal(Engine.applyMove(state, 1, "X").ok, false);
  assert.equal(Engine.applyMove(state, 99, "O").ok, false);
});

test("Takım Savaşı sıra rotasyonu (Mavi 1 -> Kırmızı 1 -> Mavi 2 -> Kırmızı 2)", () => {
  const blues = ["b1", "b2"];
  const reds = ["r1", "r2"];
  // Başlangıçta b1 oynadı (blueCursor=1, redCursor=0)
  const t1 = Engine.getNextTeamTurn(blues, reds, "X", 1, 0);
  assert.equal(t1.nextSymbol, "O");
  assert.equal(t1.nextPlayerId, "r1");

  const t2 = Engine.getNextTeamTurn(blues, reds, "O", t1.blueCursor, t1.redCursor);
  assert.equal(t2.nextSymbol, "X");
  assert.equal(t2.nextPlayerId, "b2");

  const t3 = Engine.getNextTeamTurn(blues, reds, "X", t2.blueCursor, t2.redCursor);
  assert.equal(t3.nextSymbol, "O");
  assert.equal(t3.nextPlayerId, "r2");

  const t4 = Engine.getNextTeamTurn(blues, reds, "O", t3.blueCursor, t3.redCursor);
  assert.equal(t4.nextSymbol, "X");
  assert.equal(t4.nextPlayerId, "b1");
});

test("8 kişilik turnuva ağacı üretimi ve şampiyona kadar ilerleme", () => {
  const ids = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
  let bracket = Engine.generateTournamentBracket(ids, { shuffle: false, boardSize: 3 });
  assert.equal(bracket.totalRounds, 3);
  assert.equal(bracket.matches.length, 7); // 4 QF + 2 SF + 1 F

  // Çeyrek finaller
  for (let m = 0; m < 4; m++) {
    const winner = ids[m * 2];
    const adv = Engine.advanceTournamentBracket(bracket, 1, m, winner);
    assert.equal(adv.ok, true);
    bracket = adv.bracket;
  }

  const sf0 = bracket.matches.find((m) => m.roundNumber === 2 && m.matchIndex === 0);
  const sf1 = bracket.matches.find((m) => m.roundNumber === 2 && m.matchIndex === 1);
  assert.equal(sf0.status, "playing");
  assert.equal(sf1.status, "playing");
  assert.equal(sf0.playerXId, "p1");
  assert.equal(sf0.playerOId, "p3");

  // Yarı finaller
  let advSf0 = Engine.advanceTournamentBracket(bracket, 2, 0, "p1");
  bracket = advSf0.bracket;
  let advSf1 = Engine.advanceTournamentBracket(bracket, 2, 1, "p7");
  bracket = advSf1.bracket;

  const finalMatch = bracket.matches.find((m) => m.roundNumber === 3 && m.matchIndex === 0);
  assert.equal(finalMatch.status, "playing");
  assert.equal(finalMatch.playerXId, "p1");
  assert.equal(finalMatch.playerOId, "p7");

  // Final
  const advF = Engine.advanceTournamentBracket(bracket, 3, 0, "p7");
  assert.equal(advF.ok, true);
  assert.equal(advF.championId, "p7");
  assert.equal(advF.loserId, "p1");
});

test("Hard Bot 3x3'te kazanma ve bloklama hamlesini bulur", () => {
  // Bot O kazanabilir (0,1 boş değil; 3,4 O -> 5 kazanır)
  const bWin = ["X", "X", null, "O", "O", null, null, null, "X"];
  const m1 = Engine.computeBotMove({ board: bWin, boardSize: 3, winLength: 3 }, "O", "hard");
  assert.equal(m1, 5);

  // Bot O rakibin kazanmasını engeller (0,1 X -> 2 blok)
  const bBlock = ["X", "X", null, null, "O", null, null, null, null];
  const m2 = Engine.computeBotMove({ board: bBlock, boardSize: 3, winLength: 3 }, "O", "hard");
  assert.equal(m2, 2);
});

console.log(`\n🎉 Toplam ${passed} motor testi başarıyla geçti!`);
