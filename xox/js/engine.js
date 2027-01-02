/**
 * XOX Arena - Oyun, Takım, Turnuva ve Yapay Zekâ Motoru
 * Hem tarayıcıda (window.XoxEngine) hem Node.js testlerinde (module.exports) çalışır.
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
    3: { size: 3, winLength: 3, label: "3×3 (3'lü)", allowInfinity: true },
    5: { size: 5, winLength: 4, label: "5×5 (4'lü)", allowInfinity: false },
    7: { size: 7, winLength: 4, label: "7×7 (4'lü)", allowInfinity: false },
    9: { size: 9, winLength: 5, label: "9×9 (5'li)", allowInfinity: false },
  };

  const VALID_TEAM_SIZES = [2, 4, 6, 8, 10, 12, 16];
  const VALID_TOURNAMENT_SIZES = [4, 8, 16];

  function getBoardConfig(size, customWinLength) {
    const s = Number(size);
    const base = BOARD_CONFIGS[s] || BOARD_CONFIGS[3];
    let winLength = base.winLength;
    if (customWinLength) {
      const c = Number(customWinLength);
      if (c >= 3 && c <= base.size) winLength = c;
    }
    return {
      size: base.size,
      winLength,
      label: base.label,
      allowInfinity: base.allowInfinity,
    };
  }

  function createEmptyBoard(size) {
    const cfg = getBoardConfig(size);
    return new Array(cfg.size * cfg.size).fill(null);
  }

  /**
   * Sonsuz 3-Taş modunda sıradaki oyuncunun 4. hamlesiyle silinecek en eski taşın indeksini döner.
   */
  function getExpiringCell(moveHistory, symbol, infinityMode, size) {
    if (!infinityMode || Number(size) !== 3) return -1;
    const history = Array.isArray(moveHistory) ? moveHistory : [];
    const ownMoves = history.filter((m) => m && m.symbol === symbol);
    if (ownMoves.length >= 3) {
      return ownMoves[0].idx;
    }
    return -1;
  }

  /**
   * Dinamik N×N tahtada K'lı sıra (yatay, dikey, iki çapraz) kazanma ve beraberlik kontrolü.
   */
  function checkBoardState(board, size, winLength, infinityMode) {
    const cfg = getBoardConfig(size, winLength);
    const n = cfg.size;
    const k = cfg.winLength;
    const cells = Array.isArray(board) ? board : createEmptyBoard(n);

    const directions = [
      [0, 1],  // yatay
      [1, 0],  // dikey
      [1, 1],  // ana çapraz
      [1, -1], // ters çapraz
    ];

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const startIdx = r * n + c;
        const sym = cells[startIdx];
        if (sym !== "X" && sym !== "O") continue;

        for (let d = 0; d < directions.length; d++) {
          const dr = directions[d][0];
          const dc = directions[d][1];
          const endR = r + dr * (k - 1);
          const endC = c + dc * (k - 1);
          if (endR < 0 || endR >= n || endC < 0 || endC >= n) continue;

          const line = [startIdx];
          let matched = true;
          for (let step = 1; step < k; step++) {
            const idx = (r + dr * step) * n + (c + dc * step);
            if (cells[idx] !== sym) {
              matched = false;
              break;
            }
            line.push(idx);
          }

          if (matched) {
            return { status: "won", winner: sym, winningLine: line };
          }
        }
      }
    }

    if (!infinityMode) {
      let hasEmpty = false;
      for (let i = 0; i < n * n; i++) {
        if (cells[i] !== "X" && cells[i] !== "O") {
          hasEmpty = true;
          break;
        }
      }
      if (!hasEmpty) {
        return { status: "draw", winner: null, winningLine: [] };
      }
    }

    return { status: "playing", winner: null, winningLine: [] };
  }

  /**
   * İmmutable hamle uygulama fonksiyonu.
   */
  function applyMove(state, idx, symbol) {
    const cfg = getBoardConfig(state.boardSize || 3, state.winLength);
    const n = cfg.size;
    const total = n * n;
    const infinityMode = Boolean(state.infinityMode && n === 3);

    if (symbol !== "X" && symbol !== "O") {
      return { ok: false, error: "Geçersiz sembol." };
    }
    if (state.status && state.status !== "playing") {
      return { ok: false, error: "Maç aktif değil." };
    }
    if (state.turnSymbol && state.turnSymbol !== symbol) {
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

    const nextHistory = Array.isArray(state.moveHistory)
      ? state.moveHistory.map((m) => ({ idx: m.idx, symbol: m.symbol }))
      : [];

    let removedIdx = -1;
    if (infinityMode) {
      const ownIndices = [];
      for (let i = 0; i < nextHistory.length; i++) {
        if (nextHistory[i].symbol === symbol) ownIndices.push(i);
      }
      if (ownIndices.length >= 3) {
        const oldestPos = ownIndices[0];
        removedIdx = nextHistory[oldestPos].idx;
        nextBoard[removedIdx] = null;
        nextHistory.splice(oldestPos, 1);
      }
    }

    nextBoard[idx] = symbol;
    nextHistory.push({ idx, symbol });

    const check = checkBoardState(nextBoard, n, cfg.winLength, infinityMode);
    const nextTurnSymbol = check.status === "playing" ? (symbol === "X" ? "O" : "X") : symbol;

    return {
      ok: true,
      board: nextBoard,
      moveHistory: nextHistory,
      removedIdx,
      status: check.status,
      winner: check.winner,
      winningLine: check.winningLine,
      turnSymbol: nextTurnSymbol,
    };
  }

  /**
   * Takım Savaşı (Mavi vs Kırmızı) için oyuncuları dengeli dağıtır.
   */
  function balanceTeams(players, maxPlayers) {
    const list = Array.isArray(players) ? players.slice() : [];
    const cap = VALID_TEAM_SIZES.includes(Number(maxPlayers)) ? Number(maxPlayers) : 4;
    const half = cap / 2;

    // Karıştır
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
   * Mavi[0] -> Kırmızı[0] -> Mavi[1] -> Kırmızı[1] -> ...
   */
  function getNextTeamTurn(blueIds, redIds, currentSymbol, blueCursor, redCursor) {
    const bList = Array.isArray(blueIds) ? blueIds.filter(Boolean) : [];
    const rList = Array.isArray(redIds) ? redIds.filter(Boolean) : [];

    if (bList.length === 0 && rList.length === 0) {
      return { nextSymbol: "X", nextPlayerId: null, blueCursor: 0, redCursor: 0 };
    }

    let nextBlueCursor = Number.isInteger(blueCursor) ? blueCursor : 0;
    let nextRedCursor = Number.isInteger(redCursor) ? redCursor : 0;

    if (currentSymbol === "X") {
      // Mavi yeni oynadı -> Kırmızı sırası
      if (rList.length > 0) {
        const idx = nextRedCursor % rList.length;
        const nextPlayerId = rList[idx];
        nextRedCursor = (idx + 1) % rList.length;
        return {
          nextSymbol: "O",
          nextPlayerId,
          blueCursor: nextBlueCursor % Math.max(1, bList.length),
          redCursor: nextRedCursor,
        };
      }
      const idx = nextBlueCursor % bList.length;
      return {
        nextSymbol: "X",
        nextPlayerId: bList[idx],
        blueCursor: (idx + 1) % bList.length,
        redCursor: 0,
      };
    } else {
      // Kırmızı yeni oynadı -> Mavi sırası
      if (bList.length > 0) {
        const idx = nextBlueCursor % bList.length;
        const nextPlayerId = bList[idx];
        nextBlueCursor = (idx + 1) % bList.length;
        return {
          nextSymbol: "X",
          nextPlayerId,
          blueCursor: nextBlueCursor,
          redCursor: nextRedCursor % Math.max(1, rList.length),
        };
      }
      const idx = nextRedCursor % rList.length;
      return {
        nextSymbol: "O",
        nextPlayerId: rList[idx],
        blueCursor: 0,
        redCursor: (idx + 1) % rList.length,
      };
    }
  }

  /**
   * 4, 8 veya 16 kişilik eleme turnuva ağacı (bracket) üretir.
   */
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
    const boardCfg = getBoardConfig(opts.boardSize || 3, opts.winLength);
    const matches = [];

    for (let round = 1; round <= totalRounds; round++) {
      const matchCount = size / Math.pow(2, round);
      for (let m = 0; m < matchCount; m++) {
        const isFirstRound = round === 1;
        const playerX = isFirstRound ? ids[m * 2] : null;
        const playerO = isFirstRound ? ids[m * 2 + 1] : null;
        matches.push({
          roundNumber: round,
          matchIndex: m,
          roundLabel: getRoundLabel(round, totalRounds),
          playerXId: playerX,
          playerOId: playerO,
          status: isFirstRound ? "playing" : "waiting",
          winnerId: null,
          winnerSymbol: null,
          boardSize: boardCfg.size,
          winLength: boardCfg.winLength,
          board: createEmptyBoard(boardCfg.size),
          turnSymbol: "X",
          moveHistory: [],
        });
      }
    }

    return {
      size,
      totalRounds,
      matches,
    };
  }

  /**
   * Bir turnuva maçı sonuçlandığında kazananı üst tura taşır ve üst tur hazır olduysa başlatır.
   */
  function advanceTournamentBracket(bracket, roundNumber, matchIndex, winnerId) {
    const matches = bracket.matches.map((m) => ({ ...m }));
    const current = matches.find(
      (m) => m.roundNumber === roundNumber && m.matchIndex === matchIndex
    );
    if (!current) {
      return { ok: false, error: "Maç bulunamadı." };
    }
    if (winnerId !== current.playerXId && winnerId !== current.playerOId) {
      return { ok: false, error: "Kazanan bu maçın oyuncularından biri değil." };
    }

    current.status = "finished";
    current.winnerId = winnerId;
    current.winnerSymbol = winnerId === current.playerXId ? "X" : "O";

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
          nextMatch.turnSymbol = "X";
        }
        promotedMatch = nextMatch;
      }
    }

    return {
      ok: true,
      bracket: {
        ...bracket,
        matches,
      },
      loserId,
      championId,
      promotedMatch,
    };
  }

  /**
   * Yapay Zekâ (Bot) Hamle Hesaplayıcı
   * - 3×3 Klasik: Hard modda kusursuz Minimax (Alpha-Beta), Medium taktiksel, Easy doğal.
   * - 3×3 Sonsuz & 5×5 / 7×7 / 9×9: Hızlı ve güçlü sezgisel tehdit/kazanma/bloklama motoru.
   */
  function getEmptyIndices(board) {
    const res = [];
    for (let i = 0; i < board.length; i++) {
      if (board[i] === null) res.push(i);
    }
    return res;
  }

  function findImmediateWinningMoves(board, size, winLength, symbol, infinityMode, moveHistory) {
    const empties = getEmptyIndices(board);
    const winning = [];
    for (let i = 0; i < empties.length; i++) {
      const idx = empties[i];
      const sim = applyMove(
        {
          board,
          boardSize: size,
          winLength,
          infinityMode,
          moveHistory,
          status: "playing",
          turnSymbol: symbol,
        },
        idx,
        symbol
      );
      if (sim.ok && sim.status === "won" && sim.winner === symbol) {
        winning.push(idx);
      }
    }
    return winning;
  }

  function minimax3x3(board, isMaximizing, botSym, oppSym, depth, alpha, beta) {
    const state = checkBoardState(board, 3, 3, false);
    if (state.status === "won") {
      return state.winner === botSym ? 10 - depth : depth - 10;
    }
    if (state.status === "draw") return 0;

    if (isMaximizing) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] !== null) continue;
        board[i] = botSym;
        const val = minimax3x3(board, false, botSym, oppSym, depth + 1, alpha, beta);
        board[i] = null;
        if (val > best) best = val;
        if (best > alpha) alpha = best;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (board[i] !== null) continue;
        board[i] = oppSym;
        const val = minimax3x3(board, true, botSym, oppSym, depth + 1, alpha, beta);
        board[i] = null;
        if (val < best) best = val;
        if (best < beta) beta = best;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function scoreLargeBoardMove(board, idx, size, winLength, botSym, oppSym) {
    const r0 = Math.floor(idx / size);
    const c0 = idx % size;
    const center = (size - 1) / 2;
    let score = 10 - (Math.abs(r0 - center) + Math.abs(c0 - center));

    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ];

    function evalFor(sym, weight) {
      let total = 0;
      for (let d = 0; d < dirs.length; d++) {
        const dr = dirs[d][0];
        const dc = dirs[d][1];
        let count = 1;
        let openEnds = 0;

        for (let dirSign of [-1, 1]) {
          let step = 1;
          while (step < winLength) {
            const nr = r0 + dr * dirSign * step;
            const nc = c0 + dc * dirSign * step;
            if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
            const val = board[nr * size + nc];
            if (val === sym) {
              count++;
              step++;
            } else if (val === null) {
              openEnds++;
              break;
            } else {
              break;
            }
          }
        }

        if (count >= winLength) {
          total += 100000 * weight;
        } else if (count === winLength - 1 && openEnds >= 1) {
          total += (openEnds === 2 ? 4000 : 900) * weight;
        } else if (count === winLength - 2 && openEnds >= 1) {
          total += (openEnds === 2 ? 250 : 80) * weight;
        } else if (count > 1) {
          total += count * 15 * weight;
        }
      }
      return total;
    }

    score += evalFor(botSym, 1.15);
    score += evalFor(oppSym, 1.0);
    return score;
  }

  function computeBotMove(state, botSymbol, difficulty) {
    const cfg = getBoardConfig(state.boardSize || 3, state.winLength);
    const n = cfg.size;
    const k = cfg.winLength;
    const infinityMode = Boolean(state.infinityMode && n === 3);
    const board = Array.isArray(state.board) ? state.board.slice(0, n * n) : createEmptyBoard(n);
    const history = Array.isArray(state.moveHistory) ? state.moveHistory : [];
    const oppSymbol = botSymbol === "X" ? "O" : "X";
    const diff = difficulty || "medium";

    const empties = getEmptyIndices(board);
    if (empties.length === 0) return -1;

    // Easy modda %55 rastgele hamle
    if (diff === "easy" && Math.random() < 0.55) {
      return empties[Math.floor(Math.random() * empties.length)];
    }

    // 1. Hemen kazanma hamlesi
    const winMoves = findImmediateWinningMoves(board, n, k, botSymbol, infinityMode, history);
    if (winMoves.length > 0) return winMoves[0];

    // 2. Rakibin hemen kazanmasını engelle (Easy'de bazen kaçırabilir)
    if (diff !== "easy" || Math.random() < 0.5) {
      const blockMoves = findImmediateWinningMoves(board, n, k, oppSymbol, infinityMode, history);
      if (blockMoves.length > 0) return blockMoves[0];
    }

    // 3. 3×3 Klasik Hard -> Kusursuz Minimax
    if (n === 3 && !infinityMode && diff === "hard") {
      if (empties.length === 9) return 4; // Merkez
      let bestScore = -Infinity;
      let bestMoves = [];
      for (let i = 0; i < empties.length; i++) {
        const idx = empties[i];
        board[idx] = botSymbol;
        const score = minimax3x3(board, false, botSymbol, oppSymbol, 0, -Infinity, Infinity);
        board[idx] = null;
        if (score > bestScore) {
          bestScore = score;
          bestMoves = [idx];
        } else if (score === bestScore) {
          bestMoves.push(idx);
        }
      }
      return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    // 4. 3×3 Medium veya Sonsuz Mod -> Merkez/Köşe önceliği
    if (n === 3) {
      if (board[4] === null && (diff === "hard" || Math.random() < 0.7)) return 4;
      const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
      if (corners.length > 0) return corners[Math.floor(Math.random() * corners.length)];
      return empties[Math.floor(Math.random() * empties.length)];
    }

    // 5. Büyük tahtalar (5×5, 7×7, 9×9) -> Sezgisel skorlama
    let bestScore = -Infinity;
    let bestCandidates = [];
    for (let i = 0; i < empties.length; i++) {
      const idx = empties[i];
      const sc = scoreLargeBoardMove(board, idx, n, k, botSymbol, oppSymbol);
      if (sc > bestScore) {
        bestScore = sc;
        bestCandidates = [idx];
      } else if (Math.abs(sc - bestScore) < 1) {
        bestCandidates.push(idx);
      }
    }
    return bestCandidates[Math.floor(Math.random() * bestCandidates.length)];
  }

  return {
    BOARD_CONFIGS,
    VALID_TEAM_SIZES,
    VALID_TOURNAMENT_SIZES,
    getBoardConfig,
    createEmptyBoard,
    getExpiringCell,
    checkBoardState,
    applyMove,
    balanceTeams,
    getNextTeamTurn,
    getRoundLabel,
    generateTournamentBracket,
    advanceTournamentBracket,
    computeBotMove,
  };
});
