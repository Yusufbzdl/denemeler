/**
 * Kim Bu? Imposter - Web Audio API Ses Efektleri (Harici dosya gerektirmez)
 */
(function (root) {
  "use strict";

  let ctx = null;
  let muted = false;

  try {
    muted = localStorage.getItem("imposter_sound_muted") === "1";
  } catch (_) {}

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

  function tone(freq, duration, type, gainVal, delay) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal || 0.08, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playClick() {
    tone(540, 0.06, "triangle", 0.05);
  }

  function playTurn() {
    tone(523.25, 0.11, "sine", 0.08, 0);
    tone(659.25, 0.14, "sine", 0.09, 0.1);
  }

  function playClue() {
    tone(440, 0.09, "triangle", 0.06, 0);
    tone(587.33, 0.11, "triangle", 0.06, 0.07);
  }

  function playVote() {
    tone(392, 0.1, "sine", 0.07, 0);
    tone(523.25, 0.12, "sine", 0.07, 0.08);
  }

  function playRoleReveal(isImposter) {
    if (isImposter) {
      tone(220, 0.22, "sawtooth", 0.07, 0);
      tone(196, 0.28, "sawtooth", 0.08, 0.18);
    } else {
      tone(440, 0.14, "sine", 0.07, 0);
      tone(554.37, 0.14, "sine", 0.07, 0.12);
      tone(659.25, 0.22, "sine", 0.08, 0.24);
    }
  }

  function playWin() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.18, "triangle", 0.09, i * 0.1));
  }

  function playLose() {
    [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, 0.2, "sawtooth", 0.06, i * 0.12));
  }

  function playAlert() {
    tone(880, 0.08, "square", 0.04, 0);
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem("imposter_sound_muted", muted ? "1" : "0");
    } catch (_) {}
    return muted;
  }

  root.ImposterAudio = {
    playClick,
    playTurn,
    playClue,
    playVote,
    playRoleReveal,
    playWin,
    playLose,
    playAlert,
    isMuted,
    toggleMute,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
