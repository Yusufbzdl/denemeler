/**
 * XOX Arena - Web Audio Ses Efektleri (Harici ses dosyası gerektirmez)
 */
(function (root) {
  "use strict";

  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem("xox_arena_muted") === "1";
  } catch (_) {
    muted = false;
  }

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type, volume, delay) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.12, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playMove(symbol) {
    if (symbol === "X") {
      tone(520, 0.09, "triangle", 0.13, 0);
      tone(680, 0.08, "sine", 0.09, 0.04);
    } else {
      tone(390, 0.09, "triangle", 0.13, 0);
      tone(310, 0.09, "sine", 0.09, 0.04);
    }
  }

  function playWin() {
    tone(523.25, 0.14, "triangle", 0.14, 0);
    tone(659.25, 0.14, "triangle", 0.14, 0.11);
    tone(783.99, 0.18, "triangle", 0.15, 0.22);
    tone(1046.5, 0.35, "sine", 0.16, 0.34);
  }

  function playLose() {
    tone(330, 0.18, "sawtooth", 0.08, 0);
    tone(277, 0.22, "sawtooth", 0.08, 0.15);
    tone(220, 0.35, "triangle", 0.1, 0.32);
  }

  function playDraw() {
    tone(440, 0.12, "sine", 0.1, 0);
    tone(440, 0.18, "sine", 0.1, 0.16);
  }

  function playTick() {
    tone(880, 0.05, "square", 0.05, 0);
  }

  function playNotify() {
    tone(660, 0.09, "sine", 0.1, 0);
    tone(880, 0.12, "sine", 0.1, 0.08);
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem("xox_arena_muted", muted ? "1" : "0");
    } catch (_) {}
    if (!muted) playNotify();
    return muted;
  }

  root.XoxAudio = {
    playMove,
    playWin,
    playLose,
    playDraw,
    playTick,
    playNotify,
    isMuted,
    toggleMute,
  };
})(window);
