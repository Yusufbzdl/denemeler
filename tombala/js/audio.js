/**
 * Tombala Ses Efektleri (Web Audio API) ve Türkçe Sesli Sayı Okuma (Web Speech API)
 */
(function (root) {
  "use strict";

  const STORAGE_SFX = "tombala_sfx_enabled";
  const STORAGE_VOICE = "tombala_voice_enabled";

  let audioCtx = null;
  let sfxEnabled = localStorage.getItem(STORAGE_SFX) !== "false";
  let voiceEnabled = localStorage.getItem(STORAGE_VOICE) === "true";

  function ensureContext() {
    if (!sfxEnabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, duration, type, volume, startOffset) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (startOffset || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume || 0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playDraw() {
    tone(360, 0.08, "triangle", 0.14, 0);
    tone(540, 0.14, "sine", 0.16, 0.06);
  }

  function playMark() {
    tone(660, 0.09, "sine", 0.13, 0);
    tone(880, 0.09, "sine", 0.11, 0.05);
  }

  function playUnmark() {
    tone(420, 0.08, "sine", 0.09, 0);
  }

  function playError() {
    tone(210, 0.14, "sawtooth", 0.08, 0);
    tone(175, 0.16, "sawtooth", 0.08, 0.1);
  }

  function playCinko() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => tone(n, 0.22, "triangle", 0.16, idx * 0.09));
  }

  function playTombala() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    const times = [0, 0.1, 0.2, 0.3, 0.44, 0.56, 0.7];
    notes.forEach((n, idx) => tone(n, 0.28, "triangle", 0.18, times[idx]));
  }

  function speakText(text) {
    if (!voiceEnabled || typeof window.speechSynthesis === "undefined") return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = "tr-TR";
      utter.rate = 1.02;
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const trVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("tr"));
      if (trVoice) utter.voice = trVoice;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Bazı tarayıcılarda ses sentezleyici kısıtlı olabilir
    }
  }

  function speakNumber(num) {
    if (!Number.isInteger(num)) return;
    speakText(String(num));
  }

  function setSfxEnabled(val) {
    sfxEnabled = Boolean(val);
    localStorage.setItem(STORAGE_SFX, String(sfxEnabled));
  }

  function setVoiceEnabled(val) {
    voiceEnabled = Boolean(val);
    localStorage.setItem(STORAGE_VOICE, String(voiceEnabled));
    if (!voiceEnabled && typeof window.speechSynthesis !== "undefined") {
      window.speechSynthesis.cancel();
    }
  }

  root.TombalaAudio = {
    isSfxEnabled: () => sfxEnabled,
    isVoiceEnabled: () => voiceEnabled,
    setSfxEnabled,
    setVoiceEnabled,
    playDraw,
    playMark,
    playUnmark,
    playError,
    playCinko,
    playTombala,
    speakNumber,
    speakText,
  };
})(window);
