import test from "node:test";
import assert from "node:assert/strict";

import {
  computePollStats,
  isPollExpired,
  formatRemainingTime,
  normalizeShortCode,
  validatePollDraft,
  generateSecureToken,
  generateUUID,
} from "../js/state.js";
import { calculateScaledDimensions, formatBytes } from "../js/image-processor.js";
import { generateQrSvg } from "../js/qr.js";

test("validatePollDraft: geçerli ve geçersiz taslakları doğrular", () => {
  assert.equal(
    validatePollDraft({ title: "Hangisini alayım?", description: "", mode: "single", photoCount: 3 }),
    null
  );
  assert.match(
    validatePollDraft({ title: "A", description: "", mode: "single", photoCount: 2 }),
    /en az 2 karakter/
  );
  assert.match(
    validatePollDraft({ title: "Hangi saat?", description: "", mode: "single", photoCount: 1 }),
    /en az 2 fotoğraf/
  );
  assert.match(
    validatePollDraft({ title: "Düello", description: "", mode: "duel", photoCount: 3 }),
    /tam 2 fotoğraf/
  );
  assert.equal(
    validatePollDraft({ title: "Düello", description: "", mode: "duel", photoCount: 2 }),
    null
  );
  assert.match(
    validatePollDraft({ title: "Çok foto", description: "", mode: "multiple", photoCount: 9 }),
    /en fazla 8 fotoğraf/
  );
});

test("computePollStats: tekli seçimde yüzdeleri ve lideri doğru hesaplar", () => {
  const options = [{ id: "o1" }, { id: "o2" }, { id: "o3" }];
  const votes = [
    { option_id: "o1", voter_token_hash: "u1", rating: 1 },
    { option_id: "o1", voter_token_hash: "u2", rating: 1 },
    { option_id: "o2", voter_token_hash: "u3", rating: 1 },
  ];
  const stats = computePollStats("single", options, votes);
  assert.equal(stats.totalVoters, 3);
  assert.equal(stats.totalVotes, 3);
  assert.equal(stats.byOption.get("o1").percentage, 67);
  assert.equal(stats.byOption.get("o1").isLeader, true);
  assert.equal(stats.byOption.get("o2").percentage, 33);
  assert.equal(stats.byOption.get("o2").isLeader, false);
  assert.equal(stats.byOption.get("o3").voteCount, 0);
});

test("computePollStats: yıldız puanlama modunda ortalamayı ve lideri doğru hesaplar", () => {
  const options = [{ id: "o1" }, { id: "o2" }];
  const votes = [
    { option_id: "o1", voter_token_hash: "u1", rating: 5 },
    { option_id: "o1", voter_token_hash: "u2", rating: 3 },
    { option_id: "o2", voter_token_hash: "u1", rating: 5 },
    { option_id: "o2", voter_token_hash: "u2", rating: 4 },
  ];
  const stats = computePollStats("rating", options, votes);
  assert.equal(stats.totalVoters, 2);
  assert.equal(stats.byOption.get("o1").avgRating, 4);
  assert.equal(stats.byOption.get("o1").percentage, 80);
  assert.equal(stats.byOption.get("o1").isLeader, false);
  assert.equal(stats.byOption.get("o2").avgRating, 4.5);
  assert.equal(stats.byOption.get("o2").percentage, 90);
  assert.equal(stats.byOption.get("o2").isLeader, true);
});

test("computePollStats: çoklu seçimde katılımcı bazlı yüzde hesaplar", () => {
  const options = [{ id: "o1" }, { id: "o2" }];
  const votes = [
    { option_id: "o1", voter_token_hash: "u1", rating: 1 },
    { option_id: "o2", voter_token_hash: "u1", rating: 1 },
    { option_id: "o1", voter_token_hash: "u2", rating: 1 },
  ];
  const stats = computePollStats("multiple", options, votes);
  assert.equal(stats.totalVoters, 2);
  assert.equal(stats.byOption.get("o1").percentage, 100);
  assert.equal(stats.byOption.get("o2").percentage, 50);
});

test("zaman ve kod yardımcıları", () => {
  const now = Date.parse("2027-01-01T12:00:00Z");
  assert.equal(isPollExpired({ expires_at: null }, now), false);
  assert.equal(isPollExpired({ expires_at: "2027-01-01T11:59:00Z" }, now), true);
  assert.equal(isPollExpired({ expires_at: "2027-01-01T13:00:00Z" }, now), false);
  assert.equal(formatRemainingTime(null, now), "Süresiz");
  assert.equal(formatRemainingTime("2027-01-01T11:00:00Z", now), "Süresi doldu");
  assert.equal(formatRemainingTime("2027-01-01T12:45:00Z", now), "45 dk kaldı");
  assert.equal(normalizeShortCode(" a7-k9 m2! "), "A7K9M2");
});

test("görsel boyutlandırma ve QR kod üretimi", () => {
  assert.deepEqual(calculateScaledDimensions(4000, 3000, 1080), { width: 1080, height: 810 });
  assert.deepEqual(calculateScaledDimensions(800, 600, 1080), { width: 800, height: 600 });
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(153600), "150 KB");

  const svg = generateQrSvg("https://yusufbzdl.github.io/denemeler/foto-anket/?p=A7K9M2");
  assert.match(svg, /^<svg /);
  assert.match(svg, /<path d="M/);
  assert.match(svg, /<\/svg>$/);
});

test("token ve UUID üretimi benzersiz ve beklenen biçimde", () => {
  const t1 = generateSecureToken(24);
  const t2 = generateSecureToken(24);
  assert.equal(t1.length, 48);
  assert.notEqual(t1, t2);
  assert.match(generateUUID(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
