// GRAVITY FLIP — tiny synthesized sound effects.
// One job: every blip the game makes, built with WebAudio oscillators only
// (no audio files, no network). Silent until the first user gesture.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Short tone: freq slides from `from` to `to` over `dur` seconds. */
  function blip(from, to, dur, type, gain) {
    if (muted) return;
    const ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ac.currentTime + dur);
      amp.gain.setValueAtTime(gain, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(amp).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Audio is decoration; never break the game for it.
    }
  }

  return {
    unlock() {
      const ac = ensure();
      if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
    },
    flip() {
      blip(280, 740, 0.12, 'sine', 0.12);
    },
    orb(risk) {
      blip(risk ? 880 : 660, risk ? 1760 : 990, 0.09, 'triangle', 0.1);
    },
    hit() {
      blip(220, 55, 0.28, 'sawtooth', 0.16);
    },
    wave() {
      blip(523, 523, 0.08, 'square', 0.06);
      setTimeout(() => blip(784, 784, 0.12, 'square', 0.06), 90);
    },
    gameOver() {
      blip(392, 98, 0.5, 'sawtooth', 0.12);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
