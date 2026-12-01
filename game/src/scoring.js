// GRAVITY FLIP — score, lives, multiplier and the slow-time meter.
// One job: every number on the HUD and the reason each run ends.

import { TUNE } from './config.js';

export const DEATH_REASONS = {
  spike: 'SHATTERED BY A SPIKE',
  mine: 'DETONATED A MINE',
  gate: 'CRUSHED BY A GATE',
};

export function createScoring() {
  const s = {
    score: 0,
    best: 0,
    lives: TUNE.startLives,
    combo: 0,
    mult: 1,
    slowMeter: 100, // 0..100
    slowActive: false,
    wave: 1,
    meters: 0,
    deathReason: '',
    floats: [], // floating +N labels: {x, y, text, color, ttl}
  };

  function addFloat(x, y, text, color) {
    s.floats.push({ x, y, text, color, ttl: 0.9 });
  }

  function updateFloats(dt) {
    for (const f of s.floats) {
      f.y -= 34 * dt;
      f.ttl -= dt;
    }
    s.floats = s.floats.filter((f) => f.ttl > 0);
  }

  /** Distance points, called every frame with scrolled pixels. */
  function addDistance(px) {
    s.score += px / TUNE.distancePerPoint;
  }

  /** Orb pickup. Slow time triples the value — the risk-reward core. */
  function collectOrb(orb, x, y) {
    const base = orb.risk ? TUNE.riskOrbValue : TUNE.orbValue;
    const value = Math.round(base * s.mult * (s.slowActive ? 3 : 1));
    s.score += value;
    s.combo += 1;
    if (s.combo % TUNE.comboPerStep === 0 && s.mult < TUNE.maxMult) {
      s.mult = Math.min(TUNE.maxMult, s.mult + TUNE.comboStepMult);
    }
    s.slowMeter = Math.min(100, s.slowMeter + TUNE.slowOrbRefill);
    addFloat(x, y - 14, `+${value}${s.slowActive ? ' SLOW x3' : ''}`, orb.risk ? '#fbbf24' : '#67e8f9');
    return value;
  }

  function nearMiss(x, y) {
    s.score += TUNE.nearMissValue;
    addFloat(x, y, `CLOSE! +${TUNE.nearMissValue}`, '#fda4af');
  }

  function hazardCleared(x, y, n) {
    if (n <= 0) return;
    s.score += n * TUNE.hazardClearValue;
    addFloat(x, y, `CLEARED +${n * TUNE.hazardClearValue}`, '#a5b4fc');
  }

  /** Called on a hazard hit. Returns 'hit' or 'dead'. */
  function takeHit(kind) {
    s.lives -= 1;
    s.combo = 0;
    s.mult = 1;
    s.deathReason = DEATH_REASONS[kind] || 'WRECKED';
    if (s.lives <= 0) return 'dead';
    return 'hit';
  }

  /** Slow-meter economy, per real second. */
  function tickSlow(dt, wantSlow) {
    s.slowActive = wantSlow && s.slowMeter > 0;
    if (s.slowActive) s.slowMeter = Math.max(0, s.slowMeter - TUNE.slowDrainPerSec * dt);
    else s.slowMeter = Math.min(100, s.slowMeter + TUNE.slowRegenPerSec * dt);
    return s.slowActive;
  }

  function setWave(wave, meters) {
    s.wave = wave;
    s.meters = meters;
  }

  function reset() {
    s.score = 0;
    s.lives = TUNE.startLives;
    s.combo = 0;
    s.mult = 1;
    s.slowMeter = 100;
    s.slowActive = false;
    s.wave = 1;
    s.meters = 0;
    s.deathReason = '';
    s.floats.length = 0;
  }

  function finishRun() {
    s.best = Math.max(s.best, Math.floor(s.score));
  }

  return {
    s, addFloat, updateFloats, addDistance, collectOrb, nearMiss,
    hazardCleared, takeHit, tickSlow, setWave, reset, finishRun,
  };
}
