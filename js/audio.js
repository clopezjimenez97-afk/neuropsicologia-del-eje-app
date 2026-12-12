(function (root) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let volume = 0.4;

  function ensureContext() {
    if (!enabled || volume <= 0) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function playTone(freq, durationSec, type, gainScale, delaySec) {
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const startTime = audioCtx.currentTime + (delaySec || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const peak = Math.max(0.001, Math.min(0.45, volume * (gainScale || 0.25)));

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  const api = {
    configure: function (isEnabled, volPercent) {
      enabled = Boolean(isEnabled);
      volume = Math.max(0, Math.min(1, (Number(volPercent) || 0) / 100));
    },
    playStep: function () {
      playTone(440, 0.045, 'triangle', 0.14, 0);
    },
    playWallBump: function () {
      playTone(130, 0.08, 'sine', 0.22, 0);
    },
    playHint: function () {
      playTone(587.33, 0.11, 'sine', 0.22, 0);
      playTone(880, 0.16, 'sine', 0.2, 0.07);
    },
    playWin: function () {
      playTone(523.25, 0.14, 'triangle', 0.28, 0);
      playTone(659.25, 0.14, 'triangle', 0.28, 0.09);
      playTone(783.99, 0.16, 'triangle', 0.3, 0.18);
      playTone(1046.5, 0.3, 'triangle', 0.32, 0.28);
    },
    playLose: function () {
      playTone(349.23, 0.16, 'sawtooth', 0.15, 0);
      playTone(261.63, 0.28, 'sawtooth', 0.16, 0.14);
    }
  };

  root.Laberinto = root.Laberinto || {};
  root.Laberinto.audio = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
