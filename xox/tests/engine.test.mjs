import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Engine = require("../js/engine.js");
const Profanity = require("../js/profanity.js");

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`✅ ${name}`);
}

test("Yatay X-O-X tamamlayınca +1 puan ve ekstra hamle hakkı verir", () => {
  let state = {
    board: Engine.createEmptyBoard(3),
    boardSize: 3,
    status: "playing",
    turnSide: "blue",
    blueScore: 0,
    redScore: 0,
    scoredLines: [],
    moveHistory: [],
  };

  // Mavi (0) -> X
  let r1 = Engine.applyMove(state, 0, "X", "blue");
  assert.equal(r1.ok, true);
  assert.equal(r1.pointsGained, 0);
  assert.equal(r1.turnSide, "red");
  state = { ...state, ...r1 };

  // Kırmızı (2) -> X
  let r2 = Engine.applyMove(state, 2, "X", "red");
  assert.equal(r2.ok, true);
  assert.equal(r2.pointsGained, 0);
  assert.equal(r2.turnSide, "blue");
  state = { ...state, ...r2 };

  // Mavi (1) -> O koyarak X-O-X yapar!
  let r3 = Engine.applyMove(state, 1, "O", "blue");
  assert.equal(r3.ok, true);
  assert.equal(r3.pointsGained, 1);
  assert.equal(r3.blueScore, 1);
  assert.equal(r3.extraTurn, true);
  assert.equal(r3.turnSide, "blue"); // Puan alan tekrar oynar!
  assert.deepEqual(r3.newLines, [[0, 1, 2]]);
});

test("Tek hamlede birden fazla (çapraz + dikey) X-O-X yapınca çoklu puan verir", () => {
  // 5x5 tahtada (1,2)=X, (3,2)=X ve (1,1)=X, (3,3)=X -> ortaya (2,2)=O koyunca 2 puan!
  const b = Engine.createEmptyBoard(5);
  b[1 * 5 + 2] = "X";
  b[3 * 5 + 2] = "X";
  b[1 * 5 + 1] = "X";
  b[3 * 5 + 3] = "X";

  const res = Engine.applyMove(
    { board: b, boardSize: 5, status: "playing", turnSide: "red", blueScore: 0, redScore: 0, scoredLines: [] },
    2 * 5 + 2,
    "O",
    "red"
  );
  assert.equal(res.ok, true);
  assert.equal(res.pointsGained, 2);
  assert.equal(res.redScore, 2);
  assert.equal(res.extraTurn, true);
});

test("4 tane aynı harf (XXXX veya OOOO) puan VERMEZ, sadece X-O-X puan verir", () => {
  const b = Engine.createEmptyBoard(5);
  b[0] = "X";
  b[1] = "X";
  b[2] = "X";
  const res = Engine.applyMove(
    { board: b, boardSize: 5, status: "playing", turnSide: "blue", blueScore: 0, redScore: 0, scoredLines: [] },
    3,
    "X",
    "blue"
  );
  assert.equal(res.ok, true);
  assert.equal(res.pointsGained, 0);
  assert.equal(res.blueScore, 0);
  assert.equal(res.status, "playing");
});

test("Tahta tamamen dolduğunda en yüksek puanlı taraf kazanır", () => {
  // 3x3 tahtada son boş kare 8; 8'e X koyunca yatay (6-7-8), dikey (2-5-8) ve çapraz (0-4-8) = 3 puan alır!
  const b = ["X", "O", "X", "O", "O", "O", "X", "O", null];
  const res = Engine.applyMove(
    { board: b, boardSize: 3, status: "playing", turnSide: "red", blueScore: 2, redScore: 0, scoredLines: [] },
    8,
    "X",
    "red"
  );
  assert.equal(res.ok, true);
  assert.equal(res.pointsGained, 3);
  assert.equal(res.redScore, 3);
  assert.equal(res.status, "won");
  assert.equal(res.winner, "red");
});

test("Bot X-O-X tamamlayacak doğru harfi (O veya X) ve kareyi seçer", () => {
  const b = Engine.createEmptyBoard(3);
  b[0] = "X";
  b[2] = "X";
  const move = Engine.computeBotMove({ board: b, boardSize: 3 }, "hard");
  assert.equal(move.idx, 1);
  assert.equal(move.letter, "O");

  const b2 = Engine.createEmptyBoard(3);
  b2[0] = "X";
  b2[1] = "O";
  const move2 = Engine.computeBotMove({ board: b2, boardSize: 3 }, "hard");
  assert.equal(move2.idx, 2);
  assert.equal(move2.letter, "X");
});

test("8 kişilik turnuva ağacı üretimi ve şampiyona kadar ilerleme", () => {
  const ids = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
  let bracket = Engine.generateTournamentBracket(ids, { shuffle: false, boardSize: 5 });
  assert.equal(bracket.totalRounds, 3);
  assert.equal(bracket.matches.length, 7);

  for (let m = 0; m < 4; m++) {
    const adv = Engine.advanceTournamentBracket(bracket, 1, m, ids[m * 2]);
    assert.equal(adv.ok, true);
    bracket = adv.bracket;
  }
  const advSf0 = Engine.advanceTournamentBracket(bracket, 2, 0, "p1");
  bracket = advSf0.bracket;
  const advSf1 = Engine.advanceTournamentBracket(bracket, 2, 1, "p7");
  bracket = advSf1.bracket;
  const advF = Engine.advanceTournamentBracket(bracket, 3, 0, "p7");
  assert.equal(advF.championId, "p7");
});

test("Argo ve küfür filtresi tüm kaçışları engeller, normal Türkçe isim/mesajlarda yanlış pozitif vermez", () => {
  // Temiz isimler ve cümleler (false-positive olmamalı!)
  const cleanSamples = [
    "Yusuf",
    "Kemal",
    "Okan",
    "Sıla",
    "Boksör",
    "Amca",
    "Malatya",
    "Götürdüm",
    "Kazanç",
    "Mavi Takım harika oynadı!",
    "Sıkıntı yok, çok güzel hamle!",
    "Rövanş atalım mı?",
  ];
  for (const s of cleanSamples) {
    assert.equal(Profanity.containsProfanity(s), false, `Yanlış pozitif: ${s}`);
  }

  // Yasaklı argo/küfür ve kaçış girişimleri (hepsi yakalanmalı!)
  const badSamples = [
    "amk",
    "a.m.k",
    "a m k",
    "4mk",
    "o.ç",
    "o ç",
    "s.g",
    "s1ktir",
    "s*ktir",
    "s2k",
    "0r0spu",
    "orospular",
    "serefsizler",
    "s.i.k.t.i.r",
    "o r o s p u",
    "salak123",
    "bu ne boktan hamle",
    "f u c k",
  ];
  for (const b of badSamples) {
    assert.equal(Profanity.containsProfanity(b), true, `Kaçan argo: ${b}`);
  }

  assert.throws(() => Profanity.assertCleanName("a.m.k"));
  assert.throws(() => Profanity.assertCleanMessage("o.ç ne yapıyorsun"));
});

test("5 ard arda (tek seferde 5'li seri) X-O-X yapıldığında ek +1 bonus puan verir", () => {
  // comboStreak zaten 4 iken 1 yeni X-O-X yapınca 5'e ulaşır -> 1 + 1 bonus = 2 puan!
  const b = Engine.createEmptyBoard(3);
  b[0] = "X";
  b[2] = "X";
  const res = Engine.applyMove(
    { board: b, boardSize: 3, status: "playing", turnSide: "blue", blueScore: 4, redScore: 0, comboStreak: 4, scoredLines: [] },
    1,
    "O",
    "blue"
  );
  assert.equal(res.ok, true);
  assert.equal(res.pointsGained, 1);
  assert.equal(res.comboBonus, 1);
  assert.equal(res.totalPoints, 2);
  assert.equal(res.blueScore, 6);
  assert.equal(res.comboStreak, 5);
});

test("Önceden puan alınmış aynı X-O-X üçlüsü asla tekrar puan vermez ve X-O-X yapamayınca seri sıfırlanır", () => {
  const b = ["X", "O", "X", null, null, null, null, null, null];
  const existing = [{ cells: [0, 1, 2], side: "blue" }];
  // Oyuncu 4'e O koyuyor -> yeni X-O-X yok, [0,1,2] tekrar sayılmamalı, seri 0 olmalı ve sıra red'e geçmeli
  const res = Engine.applyMove(
    { board: b, boardSize: 3, status: "playing", turnSide: "blue", blueScore: 1, redScore: 0, comboStreak: 3, scoredLines: existing },
    4,
    "O",
    "blue"
  );
  assert.equal(res.ok, true);
  assert.equal(res.pointsGained, 0);
  assert.equal(res.blueScore, 1);
  assert.equal(res.comboStreak, 0);
  assert.equal(res.extraTurn, false);
  assert.equal(res.turnSide, "red");
});

console.log(`\n🎉 Toplam ${passed} X-O-X puanlama ve argo filtresi testi başarıyla geçti!`);
