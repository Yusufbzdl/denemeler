/**
 * Tombala Kart ve Kural Motoru (Resmi 90'lık Türk Tombalası)
 * - 3 satır x 9 sütun = 27 hücre
 * - Her satırda tam 5 sayı, 4 boşluk (toplam 15 benzersiz sayı)
 * - Sütun aralıkları: [1-9], [10-19], ..., [70-79], [80-90]
 * - Her sütunda en az 1 sayı, sütun içi yukarıdan aşağıya artan sırada
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.TombalaEngine = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const COLUMN_RANGES = [
    [1, 9],
    [10, 19],
    [20, 29],
    [30, 39],
    [40, 49],
    [50, 59],
    [60, 69],
    [70, 79],
    [80, 90],
  ];

  const CARD_THEMES = [
    { id: "crimson", label: "Klasik Kırmızı", bg: "#dc2626", bg2: "#991b1b", soft: "#fee2e2" },
    { id: "cobalt", label: "Deniz Mavisi", bg: "#2563eb", bg2: "#1d4ed8", soft: "#dbeafe" },
    { id: "emerald", label: "Zümrüt Yeşili", bg: "#059669", bg2: "#047857", soft: "#d1fae5" },
    { id: "amber", label: "Altın Sarısı", bg: "#d97706", bg2: "#b45309", soft: "#fef3c7" },
    { id: "violet", label: "Kraliyet Moru", bg: "#7c3aed", bg2: "#5b21b6", soft: "#ede9fe" },
    { id: "teal", label: "Turkuaz", bg: "#0d9488", bg2: "#0f766e", soft: "#ccfbf1" },
    { id: "rose", label: "Gül Kurusu", bg: "#e11d48", bg2: "#be123c", soft: "#ffe4e6" },
    { id: "indigo", label: "Gece Mavisi", bg: "#4f46e5", bg2: "#3730a3", soft: "#e0e7ff" },
    { id: "coral", label: "Mercan Turuncu", bg: "#f97316", bg2: "#c2410c", soft: "#ffedd5" },
    { id: "sky", label: "Gökyüzü Mavisi", bg: "#0284c7", bg2: "#0369a1", soft: "#e0f2fe" },
    { id: "lime", label: "Fıstık Yeşili", bg: "#65a30d", bg2: "#4d7c0f", soft: "#ecfccb" },
    { id: "fuchsia", label: "Fuşya Pembe", bg: "#c026d3", bg2: "#86198f", soft: "#fae8ff" },
    { id: "bronze", label: "Bakır Bronz", bg: "#b45309", bg2: "#78350f", soft: "#fef3c7" },
    { id: "slate", label: "Antrasit Gri", bg: "#334155", bg2: "#1e293b", soft: "#e2e8f0" },
    { id: "plum", label: "Mürdüm Eriği", bg: "#9333ea", bg2: "#6b21a8", soft: "#f3e8ff" },
    { id: "mint", label: "Nane Yeşili", bg: "#10b981", bg2: "#047857", soft: "#d1fae5" },
  ];

  function randomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
      const buf = new Uint32Array(1);
      let val;
      do {
        crypto.getRandomValues(buf);
        val = buf[0];
      } while (val >= limit);
      return val % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  /**
   * 9 sütunun her birine 1..3 arası sayı adedi atar (toplam 15).
   * Her sütunda en az 1 sayı bulunur.
   */
  function generateColumnCounts() {
    const counts = new Array(9).fill(1);
    let remaining = 6; // 15 - 9
    while (remaining > 0) {
      const col = randomInt(9);
      if (counts[col] < 3) {
        counts[col] += 1;
        remaining -= 1;
      }
    }
    return counts;
  }

  /**
   * Sütun adetlerine göre 3 satıra her satırda tam 5 hücre olacak şekilde yerleştirir.
   */
  function assignRows(colCounts) {
    const grid = [
      new Array(9).fill(false),
      new Array(9).fill(false),
      new Array(9).fill(false),
    ];
    const rowRemaining = [5, 5, 5];

    // 3'lü sütunlar tüm satırları doldurur
    for (let c = 0; c < 9; c++) {
      if (colCounts[c] === 3) {
        grid[0][c] = true;
        grid[1][c] = true;
        grid[2][c] = true;
        rowRemaining[0] -= 1;
        rowRemaining[1] -= 1;
        rowRemaining[2] -= 1;
      }
    }

    // 2'li sütunları en çok boşluğu kalan 2 satıra yerleştir
    const twoCols = shuffle(
      colCounts.map((cnt, idx) => (cnt === 2 ? idx : -1)).filter((i) => i !== -1)
    );
    for (const c of twoCols) {
      const rows = [0, 1, 2].sort((a, b) => {
        if (rowRemaining[b] !== rowRemaining[a]) return rowRemaining[b] - rowRemaining[a];
        return randomInt(2) === 0 ? -1 : 1;
      });
      if (rowRemaining[rows[0]] <= 0 || rowRemaining[rows[1]] <= 0) return null;
      grid[rows[0]][c] = true;
      grid[rows[1]][c] = true;
      rowRemaining[rows[0]] -= 1;
      rowRemaining[rows[1]] -= 1;
    }

    // 1'li sütunları kalan satırlara yerleştir
    const oneCols = shuffle(
      colCounts.map((cnt, idx) => (cnt === 1 ? idx : -1)).filter((i) => i !== -1)
    );
    for (const c of oneCols) {
      const candidates = [0, 1, 2].filter((r) => rowRemaining[r] > 0);
      if (candidates.length === 0) return null;
      const chosen = candidates[randomInt(candidates.length)];
      grid[chosen][c] = true;
      rowRemaining[chosen] -= 1;
    }

    if (rowRemaining[0] !== 0 || rowRemaining[1] !== 0 || rowRemaining[2] !== 0) {
      return null;
    }
    return grid;
  }

  /**
   * Resmi 90'lık Türk Tombalası kartı üretir: 3x9 matris (sayı veya null).
   */
  function generateTombalaCard() {
    for (let attempt = 0; attempt < 50; attempt++) {
      const colCounts = generateColumnCounts();
      const mask = assignRows(colCounts);
      if (!mask) continue;

      const card = [
        new Array(9).fill(null),
        new Array(9).fill(null),
        new Array(9).fill(null),
      ];

      for (let c = 0; c < 9; c++) {
        const [minVal, maxVal] = COLUMN_RANGES[c];
        const pool = [];
        for (let n = minVal; n <= maxVal; n++) pool.push(n);
        const picked = shuffle(pool).slice(0, colCounts[c]).sort((a, b) => a - b);

        let pIdx = 0;
        for (let r = 0; r < 3; r++) {
          if (mask[r][c]) {
            card[r][c] = picked[pIdx++];
          }
        }
      }

      if (validateCard(card).valid) {
        return card;
      }
    }
    throw new Error("Tombala kartı üretilemedi.");
  }

  /**
   * Bir kartın resmi kurallara uygun olup olmadığını doğrular.
   */
  function validateCard(card) {
    if (!Array.isArray(card) || card.length !== 3) {
      return { valid: false, reason: "Kart 3 satır olmalıdır." };
    }
    const seen = new Set();
    const colCounts = new Array(9).fill(0);

    for (let r = 0; r < 3; r++) {
      const row = card[r];
      if (!Array.isArray(row) || row.length !== 9) {
        return { valid: false, reason: "Her satır 9 sütun olmalıdır." };
      }
      let rowNums = 0;
      for (let c = 0; c < 9; c++) {
        const val = row[c];
        if (val === null) continue;
        if (!Number.isInteger(val)) {
          return { valid: false, reason: "Geçersiz sayı değeri." };
        }
        const [minVal, maxVal] = COLUMN_RANGES[c];
        if (val < minVal || val > maxVal) {
          return { valid: false, reason: `Sütun ${c} aralığı dışında sayı: ${val}` };
        }
        if (seen.has(val)) {
          return { valid: false, reason: `Tekrar eden sayı: ${val}` };
        }
        seen.add(val);
        rowNums += 1;
        colCounts[c] += 1;
      }
      if (rowNums !== 5) {
        return { valid: false, reason: `Satır ${r} içinde 5 sayı olmalı (${rowNums} var).` };
      }
    }

    if (seen.size !== 15) {
      return { valid: false, reason: "Kartta toplam 15 sayı olmalı." };
    }

    for (let c = 0; c < 9; c++) {
      if (colCounts[c] < 1) {
        return { valid: false, reason: `Sütun ${c} boş olamaz.` };
      }
      let prev = -1;
      for (let r = 0; r < 3; r++) {
        if (card[r][c] !== null) {
          if (card[r][c] <= prev) {
            return { valid: false, reason: `Sütun ${c} artan sırada değil.` };
          }
          prev = card[r][c];
        }
      }
    }

    return { valid: true, reason: null };
  }

  function getCardNumbers(card) {
    const nums = [];
    if (!Array.isArray(card)) return nums;
    for (let r = 0; r < card.length; r++) {
      for (let c = 0; c < card[r].length; c++) {
        if (card[r][c] !== null) nums.push(card[r][c]);
      }
    }
    return nums;
  }

  /**
   * Çekilen sayılar ve oyuncunun işaretlediklerine göre kart ilerlemesini ve
   * geçerli Çinko / Tombala haklarını hesaplar.
   * bagCycle > 1 ise 90 sayı en az bir kez çekilmiş olduğundan önceki döngü işaretleri geçerlidir.
   */
  function evaluateCardProgress(card, drawnNumbers, markedNumbers, claims, bagCycle) {
    const drawnSet = new Set(Array.isArray(drawnNumbers) ? drawnNumbers : []);
    const markedSet = new Set(Array.isArray(markedNumbers) ? markedNumbers : []);
    const safeClaims = claims || { cinko1: null, cinko2: null, tombala: null };
    const allSeenOnce = Number(bagCycle || 1) > 1;

    const completedRowsByMark = [];
    const completedRowsByDraw = [];
    let totalNumbers = 0;
    let validMarkedCount = 0;
    let missedCount = 0;

    for (let r = 0; r < 3; r++) {
      const rowNums = card[r].filter((v) => v !== null);
      totalNumbers += rowNums.length;

      let rowAllDrawn = true;
      let rowAllMarkedValid = true;

      for (const n of rowNums) {
        const isDrawn = allSeenOnce || drawnSet.has(n);
        const isMarked = markedSet.has(n);
        if (!isDrawn) rowAllDrawn = false;
        if (!(isDrawn && isMarked)) rowAllMarkedValid = false;
        if (isDrawn && isMarked) validMarkedCount += 1;
        if (isDrawn && !isMarked) missedCount += 1;
      }

      if (rowAllDrawn) completedRowsByDraw.push(r);
      if (rowAllMarkedValid) completedRowsByMark.push(r);
    }

    const markRowCount = completedRowsByMark.length;

    return {
      totalNumbers,
      validMarkedCount,
      remainingCount: Math.max(0, totalNumbers - validMarkedCount),
      missedCount,
      completedRowsByDraw,
      completedRowsByMark,
      canClaimCinko1: !safeClaims.cinko1 && markRowCount >= 1,
      canClaimCinko2: Boolean(safeClaims.cinko1) && !safeClaims.cinko2 && markRowCount >= 2,
      canClaimTombala: !safeClaims.tombala && markRowCount === 3,
    };
  }

  /**
   * 1..90 arasından henüz çekilmemiş rastgele bir sayı çeker.
   */
  function drawNextNumber(drawnNumbers) {
    const drawnSet = new Set(Array.isArray(drawnNumbers) ? drawnNumbers : []);
    const available = [];
    for (let n = 1; n <= 90; n++) {
      if (!drawnSet.has(n)) available.push(n);
    }
    if (available.length === 0) return null;
    return available[randomInt(available.length)];
  }

  /**
   * 6 haneli sayısal oda kodu üretir (100000 - 999999).
   */
  function generateRoomCode() {
    return String(100000 + randomInt(900000));
  }

  return {
    COLUMN_RANGES,
    CARD_THEMES,
    generateTombalaCard,
    validateCard,
    getCardNumbers,
    evaluateCardProgress,
    drawNextNumber,
    generateRoomCode,
  };
});
