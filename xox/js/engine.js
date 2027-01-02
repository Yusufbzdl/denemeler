/**
 * XOX Arena - Gerçek X-O-X (Puanlamalı) Oyun, Takım, Turnuva ve Yapay Zekâ Motoru
 * - Oyuncu her hamlede X veya O seçer.
 * - Yatay, dikey veya çapraz olarak "X-O-X" tamamlandığında +1 puan (tek hamlede birden fazla X-O-X olabilir)
 *   ve ekstra hamle hakkı kazanılır.
 * - Tahta dolduğunda en yüksek puana sahip oyuncu / takım kazanır.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.XoxEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const BOARD_CONFIGS = {
    3: { size: 3, label: "3×3 (Hızlı XOX)" },
    5: { size: 5, label: "5×5 (Klasik XOX)" },
    7: { size: 7, label: "7×7 (Büyük XOX)" },
    9: { size: 9, label: "9×9 (Dev XOX)" },
  };

  const VALID_TEAM_SIZES = [2, 4, 6, 8, 10, 12, 16];
  const VALID_TOURNAMENT_SIZES = [4, 8, 16];

  function getBoardConfig(size) {
    const s = Number(size);
    const base = BOARD_CONFIGS[s] || BOARD_CONFIGS[5];
    return {
      size: base.size,
      winLength: 3,
      label: base.label,
    };
  }

  function createEmptyBoard(size) {
    const cfg = getBoardConfig(size);
    return new Array(cfg.size * cfg.size).fill(null);
  }

  /**
   * placedIdx karesine letter ('X' veya 'O') konulduğunda YENİ oluşan tüm X-O-X üçlülerini döner.
   */
  function findNewXoxLines(board, size, placedIdx, letter) {
    const n = Number(size) || 5;
    if (letter !== "X" && letter !== "O") return [];
    const r = Math.floor(placedIdx / n);
    const c = placedIdx % n;
    const found = [];

    const inBounds = (rr, cc) => rr >= 0 && rr < n && cc >= 0 && cc < n;
    const at = (rr, cc) => board[rr * n + cc];

    if (letter === "O") {
      // 4 eksen: X - [O] - X
      const axes = [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ];
      for (let i = 0; i < axes.length; i++) {
        const dr = axes[i][0];
        const dc = axes[i][1];
        const r1 = r - dr;
        const c1 = c - dc;
        const r2 = r + dr;
        const c2 = c + dc;
        if (inBounds(r1, c1) && inBounds(r2, c2) && at(r1, c1) === "X" && at(r2, c2) === "X") {
          found.push([r1 * n + c1, placedIdx, r2 * n + c2]);
        }
      }
    } else {
      // 8 yön: [X] - O - X
      const dirs = [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ];
      for (let i = 0; i < dirs.length; i++) {
        const dr = dirs[i][0];
        const dc = dirs[i][1];
        const rMid = r + dr;
        const cMid = c + dc;
        const rEnd = r + dr * 2;
        const cEnd = c + dc * 2;
        if (
          inBounds(rMid, cMid) &&
          inBounds(rEnd, cEnd) &&
          at(rMid, cMid) === "O" &&
          at(rEnd, cEnd) === "X"
        ) {
          found.push([placedIdx, rMid * n + cMid, rEnd * n + cEnd]);
        }
      }
    }

    return found;
  }

  function isBoardFull(board, size) {
    const total = size * size;
    for (let i = 0; i < total; i++) {
      if (board[i] !== "X" && board[i] !== "O") return false;
    }
    return true;
  }

  /**
   * İmmutable X-O-X hamlesi uygulama fonksiyonu.
   * turnSide: 'blue' (Oyuncu 1 / Mavi) | 'red' (Oyuncu 2 / Kırmızı)
   * letter: 'X' | 'O' (oyuncunun seçtiği harf)
   */
  function applyMove(state, idx, letter, turnSide) {
    const cfg = getBoardConfig(state.boardSize || 5);
    const n = cfg.size;
    const total = n * n;
    const side = turnSide || state.turnSide || "blue";

    if (letter !== "X" && letter !== "O") {
      return { ok: false, error: "Geçersiz harf. X veya O seçmelisiniz." };
    }
    if (side !== "blue" && side !== "red") {
      return { ok: false, error: "Geçersiz oyuncu tarafı." };
    }
    if (state.status && state.status !== "playing") {
      return { ok: false, error: "Maç aktif değil." };
    }
    if (state.turnSide && state.turnSide !== side) {
      return { ok: false, error: "Hamle sırası sizde değil." };
    }
    if (!Number.isInteger(idx) || idx < 0 || idx >= total) {
      return { ok: false, error: "Geçersiz kare koordinatı." };
    }

    const nextBoard = Array.isArray(state.board) ? state.board.slice(0, total) : createEmptyBoard(n);
    while (nextBoard.length < total) nextBoard.push(null);

    if (nextBoard[idx] !== null) {
      return { ok: false, error: "Bu kare zaten dolu." };
    }

    nextBoard[idx] = letter;

    const prevScoredLines = Array.isArray(state.scoredLines) ? state.scoredLines.slice() : [];
    const existingLineKeys = new Set(
      prevScoredLines
        .filter((ln) => ln && Array.isArray(ln.cells))
        .map((ln) => ln.cells.slice().sort((a, b) => a - b).join(","))
    );

    const rawNewLines = findNewXoxLines(nextBoard, n, idx, letter);
    const newLines = [];
    for (let i = 0; i < rawNewLines.length; i++) {
      const key = rawNewLines[i].slice().sort((a, b) => a - b).join(",");
      if (!existingLineKeys.has(key)) {
        existingLineKeys.add(key);
        newLines.push(rawNewLines[i]);
      }
    }

    const pointsGained = newLines.length;

    // 5 ard arda (tek seferde alınan 5'li seri) -> her 5 X-O-X için +1 bonus puan!
    const prevCombo = Number(state.comboStreak) || 0;
    const nextCombo = pointsGained > 0 ? prevCombo + pointsGained : 0;
    const comboBonus =
      pointsGained > 0 ? Math.floor(nextCombo / 5) - Math.floor(prevCombo / 5) : 0;
    const totalPoints = pointsGained + comboBonus;

    newLines.forEach((cells) => {
      prevScoredLines.push({ cells, side });
    });

    const blueScore = (Number(state.blueScore) || 0) + (side === "blue" ? totalPoints : 0);
    const redScore = (Number(state.redScore) || 0) + (side === "red" ? totalPoints : 0);

    const nextHistory = Array.isArray(state.moveHistory) ? state.moveHistory.slice() : [];
    nextHistory.push({ idx, letter, side, points: totalPoints, comboBonus });

    const full = isBoardFull(nextBoard, n);
    let status = "playing";
    let winner = null;

    if (full) {
      if (blueScore > redScore) {
        status = "won";
        winner = "blue";
      } else if (redScore > blueScore) {
        status = "won";
        winner = "red";
      } else {
        status = "draw";
        winner = "draw";
      }
    }

    // X-O-X yapan oyuncu/takım ekstra hamle hakkı kazanır!
    const extraTurn = status === "playing" && pointsGained > 0;
    const nextTurnSide = status === "playing" ? (extraTurn ? side : side === "blue" ? "red" : "blue") : side;

    return {
      ok: true,
      board: nextBoard,
      moveHistory: nextHistory,
      scoredLines: prevScoredLines,
      newLines,
      pointsGained,
      comboBonus,
      totalPoints,
      comboStreak: extraTurn ? nextCombo : 0,
      extraTurn,
      blueScore,
      redScore,
      status,
      winner,
      turnSide: nextTurnSide,
    };
  }

  /**
   * Takım Savaşı (Mavi vs Kırmızı) için oyuncuları dengeli dağıtır.
   */
  function balanceTeams(players, maxPlayers) {
    const list = Array.isArray(players) ? players.slice() : [];
    const cap = VALID_TEAM_SIZES.includes(Number(maxPlayers)) ? Number(maxPlayers) : 4;
    const half = cap / 2;

    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }

    return list.map((p, index) => {
      const team = index % 2 === 0 ? "blue" : "red";
      const slotIndex = Math.floor(index / 2);
      if (slotIndex >= half) {
        return { ...p, team: index < cap ? (index < half ? "blue" : "red") : "spectator" };
      }
      return { ...p, team };
    });
  }

  /**
   * Takım Savaşı sıra rotasyonu:
   * Puan alındıysa aynı takımda kalır (aynı oyuncu veya sonraki takım arkadaşı); puan yoksa karşı takıma geçer.
   */
  function getNextTeamTurn(blueIds, redIds, currentSide, blueCursor, redCursor, extraTurn) {
    const bList = Array.isArray(blueIds) ? blueIds.filter(Boolean) : [];
    const rList = Array.isArray(redIds) ? redIds.filter(Boolean) : [];

    if (bList.length === 0 && rList.length === 0) {
      return { nextSide: "blue", nextPlayerId: null, blueCursor: 0, redCursor: 0 };
    }

    let nextBlueCursor = Number.isInteger(blueCursor) ? blueCursor : 0;
    let nextRedCursor = Number.isInteger(redCursor) ? redCursor : 0;

    const targetSide = extraTurn ? currentSide : currentSide === "blue" ? "red" : "blue";

    if (targetSide === "red" && rList.length > 0) {
      const idx = nextRedCursor % rList.length;
      return {
        nextSide: "red",
        nextPlayerId: rList[idx],
        blueCursor: nextBlueCursor % Math.max(1, bList.length),
        redCursor: (idx + 1) % rList.length,
      };
    }
    if (bList.length > 0) {
      const idx = nextBlueCursor % bList.length;
      return {
        nextSide: "blue",
        nextPlayerId: bList[idx],
        blueCursor: (idx + 1) % bList.length,
        redCursor: nextRedCursor % Math.max(1, rList.length),
      };
    }
    const idx = nextRedCursor % rList.length;
    return {
      nextSide: "red",
      nextPlayerId: rList[idx],
      blueCursor: 0,
      redCursor: (idx + 1) % rList.length,
    };
  }

  function getRoundLabel(roundNumber, totalRounds) {
    const remaining = totalRounds - roundNumber;
    if (remaining === 0) return "Final";
    if (remaining === 1) return "Yarı Final";
    if (remaining === 2) return "Çeyrek Final";
    if (remaining === 3) return "Son 16";
    return `${roundNumber}. Tur`;
  }

  function generateTournamentBracket(playerIds, options) {
    const opts = options || {};
    const ids = Array.isArray(playerIds) ? playerIds.slice() : [];
    const size = ids.length;
    if (!VALID_TOURNAMENT_SIZES.includes(size)) {
      throw new Error("Turnuva oyuncu sayısı 4, 8 veya 16 olmalıdır.");
    }

    if (opts.shuffle !== false) {
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = ids[i];
        ids[i] = ids[j];
        ids[j] = tmp;
      }
    }

    const totalRounds = Math.log2(size);
    const boardCfg = getBoardConfig(opts.boardSize || 5);
    const matches = [];

    for (let round = 1; round <= totalRounds; round++) {
      const matchCount = size / Math.pow(2, round);
      for (let m = 0; m < matchCount; m++) {
        const isFirstRound = round === 1;
        matches.push({
          roundNumber: round,
          matchIndex: m,
          roundLabel: getRoundLabel(round, totalRounds),
          playerXId: isFirstRound ? ids[m * 2] : null,
          playerOId: isFirstRound ? ids[m * 2 + 1] : null,
          status: isFirstRound ? "playing" : "waiting",
          winnerId: null,
          boardSize: boardCfg.size,
          winLength: 3,
          board: createEmptyBoard(boardCfg.size),
          turnSide: "blue",
          blueScore: 0,
          redScore: 0,
          scoredLines: [],
          moveHistory: [],
        });
      }
    }

    return { size, totalRounds, matches };
  }

  function advanceTournamentBracket(bracket, roundNumber, matchIndex, winnerId) {
    const matches = bracket.matches.map((m) => ({ ...m }));
    const current = matches.find(
      (m) => m.roundNumber === roundNumber && m.matchIndex === matchIndex
    );
    if (!current) return { ok: false, error: "Maç bulunamadı." };
    if (winnerId !== current.playerXId && winnerId !== current.playerOId) {
      return { ok: false, error: "Kazanan bu maçın oyuncularından biri değil." };
    }

    current.status = "finished";
    current.winnerId = winnerId;

    const loserId = winnerId === current.playerXId ? current.playerOId : current.playerXId;
    let championId = null;
    let promotedMatch = null;

    if (roundNumber >= bracket.totalRounds) {
      championId = winnerId;
    } else {
      const nextRound = roundNumber + 1;
      const nextIndex = Math.floor(matchIndex / 2);
      const targetSlot = matchIndex % 2 === 0 ? "playerXId" : "playerOId";
      const nextMatch = matches.find(
        (m) => m.roundNumber === nextRound && m.matchIndex === nextIndex
      );
      if (nextMatch) {
        nextMatch[targetSlot] = winnerId;
        if (nextMatch.playerXId && nextMatch.playerOId && nextMatch.status === "waiting") {
          nextMatch.status = "playing";
          nextMatch.turnSide = "blue";
        }
        promotedMatch = nextMatch;
      }
    }

    return { ok: true, bracket: { ...bracket, matches }, loserId, championId, promotedMatch };
  }

  /**
   * Gerçek X-O-X Yapay Zekâ Botu:
   * Hem hangi kareye oynayacağını hem 'X' mi 'O' mu koyacağını ({ idx, letter }) hesaplar.
   */
  function countOpponentImmediateScoringOpportunities(board, size) {
    let threats = 0;
    const total = size * size;
    for (let i = 0; i < total; i++) {
      if (board[i] !== null) continue;
      board[i] = "X";
      if (findNewXoxLines(board, size, i, "X").length > 0) threats++;
      board[i] = "O";
      if (findNewXoxLines(board, size, i, "O").length > 0) threats++;
      board[i] = null;
    }
    return threats;
  }

  function computeBotMove(state, difficulty) {
    const cfg = getBoardConfig(state.boardSize || 5);
    const n = cfg.size;
    const total = n * n;
    const board = Array.isArray(state.board) ? state.board.slice(0, total) : createEmptyBoard(n);
    const diff = difficulty || "medium";

    const empties = [];
    for (let i = 0; i < total; i++) {
      if (board[i] === null) empties.push(i);
    }
    if (empties.length === 0) return null;

    // Easy modda %45 rastgele hamle
    if (diff === "easy" && Math.random() < 0.45) {
      return {
        idx: empties[Math.floor(Math.random() * empties.length)],
        letter: Math.random() < 0.5 ? "X" : "O",
      };
    }

    // 1. Hemen X-O-X puanı getiren en yüksek puanlı hamleyi bul
    let bestScoreGain = 0;
    let bestScoringMoves = [];

    for (let i = 0; i < empties.length; i++) {
      const idx = empties[i];
      for (const letter of ["X", "O"]) {
        board[idx] = letter;
        const pts = findNewXoxLines(board, n, idx, letter).length;
        board[idx] = null;
        if (pts > bestScoreGain) {
          bestScoreGain = pts;
          bestScoringMoves = [{ idx, letter }];
        } else if (pts > 0 && pts === bestScoreGain) {
          bestScoringMoves.push({ idx, letter });
        }
      }
    }

    if (bestScoringMoves.length > 0) {
      return bestScoringMoves[Math.floor(Math.random() * bestScoringMoves.length)];
    }

    // 2. Puan getiren hamle yoksa, rakibe en az X-O-X fırsatı bırakan güvenli hamleyi seç
    // Büyük tahtada performans için en fazla 36 boş kareyi değerlendir
    const sample = empties.length > 36 ? empties.slice().sort(() => Math.random() - 0.5).slice(0, 36) : empties;
    let minRisk = Infinity;
    let safeMoves = [];

    for (let i = 0; i < sample.length; i++) {
      const idx = sample[i];
      for (const letter of ["X", "O"]) {
        board[idx] = letter;
        const risk = diff === "hard" || diff === "medium"
          ? countOpponentImmediateScoringOpportunities(board, n)
          : 0;
        board[idx] = null;

        if (risk < minRisk) {
          minRisk = risk;
          safeMoves = [{ idx, letter }];
        } else if (risk === minRisk) {
          safeMoves.push({ idx, letter });
        }
      }
    }

    return safeMoves[Math.floor(Math.random() * safeMoves.length)];
  }

  return {
    BOARD_CONFIGS,
    VALID_TEAM_SIZES,
    VALID_TOURNAMENT_SIZES,
    getBoardConfig,
    createEmptyBoard,
    findNewXoxLines,
    isBoardFull,
    applyMove,
    balanceTeams,
    getNextTeamTurn,
    getRoundLabel,
    generateTournamentBracket,
    advanceTournamentBracket,
    computeBotMove,
  };
});
