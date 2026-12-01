// GRAVITY FLIP — spawn patterns.
// One job: the readable hazard/orb shapes the world throws at the player.
// Each pattern is a pure function of (wave, rng, x) returning entities.
// Difficulty grows with the wave: more spikes, tighter gates, more mines.

import { CEIL_Y, FLOOR_Y } from './config.js';
import { randChance, randInt, randPick } from './random.js';

const SPIKE_W = 34;
const SPIKE_H = 30;
const ORB_R = 9;

/** A row of floor or ceiling spikes. `side`: 'floor' | 'ceil'. */
function spikeRun(rng, x, side, count) {
  const out = [];
  const baseY = side === 'floor' ? FLOOR_Y : CEIL_Y;
  for (let i = 0; i < count; i++) {
    out.push({
      kind: 'spike',
      x: x + i * (SPIKE_W + 2),
      y: baseY,
      side,
      w: SPIKE_W,
      h: SPIKE_H,
      scored: false,
      nearMissed: false,
    });
  }
  return out;
}

/** A vertical gate wall with a gap on one side. Zero-height halves are not emitted. */
function gateWall(rng, x, wave) {
  const gapSide = randPick(rng, ['floor', 'ceil']);
  const gapH = Math.max(120, 190 - wave * 6);
  const gapTop = gapSide === 'floor' ? FLOOR_Y - gapH : CEIL_Y;
  const rects = [
    { kind: 'gate', x, y: CEIL_Y, w: 22, h: gapTop - CEIL_Y, scored: false, nearMissed: false },
    { kind: 'gate', x, y: gapTop + gapH, w: 22, h: FLOOR_Y - (gapTop + gapH), scored: false, nearMissed: false },
  ];
  return rects.filter((r) => r.h > 0);
}

/** A floating mine (circle) at a chosen height band. */
function mine(rng, x, band) {
  const y =
    band === 'mid'
      ? (FLOOR_Y + CEIL_Y) / 2 + randInt(rng, -40, 40)
      : band === 'high'
        ? CEIL_Y + randInt(rng, 90, 150)
        : FLOOR_Y - randInt(rng, 90, 150);
  return [{ kind: 'mine', x, y, r: 17, phase: rng() * Math.PI * 2, scored: false, nearMissed: false }];
}

/** An arc of orbs hugging one surface. */
function orbArc(rng, x, side, count, risk) {
  const out = [];
  const baseY = side === 'floor' ? FLOOR_Y - 34 : CEIL_Y + 34;
  for (let i = 0; i < count; i++) {
    const lift = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * (risk ? 46 : 26);
    out.push({
      kind: 'orb',
      x: x + i * 30,
      y: side === 'floor' ? baseY - lift : baseY + lift,
      r: ORB_R,
      risk,
      taken: false,
      pulse: rng() * Math.PI * 2,
    });
  }
  return out;
}

/** A straight line of risk orbs threading a hazard. */
function riskLine(rng, x, side, count) {
  return orbArc(rng, x, side, count, true);
}

/**
 * Pick one pattern for the current wave. Returns { entities, width } where
 * width is how far ahead the next pattern should be spaced.
 */
export function pickPattern(wave, rng, x) {
  const roll = rng();
  // Early waves teach one idea at a time; later waves stack them.
  if (wave <= 1) {
    if (roll < 0.35) return { entities: orbArc(rng, x, 'floor', 5, false), width: 190 };
    if (roll < 0.6) return { entities: spikeRun(rng, x, 'floor', 2), width: 150 };
    if (roll < 0.8) return { entities: orbArc(rng, x, 'ceil', 5, false), width: 190 };
    return { entities: spikeRun(rng, x, 'ceil', 2), width: 150 };
  }
  if (wave === 2) {
    if (roll < 0.25) return { entities: orbArc(rng, x, 'floor', 6, false), width: 220 };
    if (roll < 0.45) return { entities: [...spikeRun(rng, x, 'floor', 3), ...orbArc(rng, x + 40, 'ceil', 4, false)], width: 260 };
    if (roll < 0.65) return { entities: [...mine(rng, x, 'mid'), ...orbArc(rng, x + 60, 'floor', 4, false)], width: 240 };
    if (roll < 0.85) return { entities: [...spikeRun(rng, x, 'ceil', 3), ...riskLine(rng, x + 30, 'floor', 4)], width: 280 };
    return { entities: gateWall(rng, x, wave), width: 220 };
  }
  // Wave 3+: everything, denser and meaner.
  if (roll < 0.2) return { entities: [...spikeRun(rng, x, 'floor', 3 + Math.min(3, wave - 2)), ...orbArc(rng, x + 30, 'ceil', 5, false)], width: 300 };
  if (roll < 0.38) return { entities: [...spikeRun(rng, x, 'ceil', 3), ...spikeRun(rng, x + 190, 'floor', 2)], width: 320 };
  if (roll < 0.55) return { entities: [...mine(rng, x, 'mid'), ...mine(rng, x + 120, randChance(rng, 0.5) ? 'high' : 'low'), ...orbArc(rng, x + 60, 'floor', 4, false)], width: 300 };
  if (roll < 0.72) return { entities: [...gateWall(rng, x, wave), ...orbArc(rng, x + 90, randChance(rng, 0.5) ? 'floor' : 'ceil', 4, false)], width: 300 };
  if (roll < 0.88) return { entities: [...spikeRun(rng, x, 'floor', 2), ...riskLine(rng, x + 90, 'ceil', 5)], width: 320 };
  return { entities: [...mine(rng, x, 'high'), ...mine(rng, x + 130, 'low'), ...riskLine(rng, x + 60, 'floor', 4)], width: 330 };
}

/** Width of the gap between consecutive patterns, shrinking with wave. */
export function gapAfter(wave, rng) {
  return Math.max(150, 320 - wave * 14) + randInt(rng, 0, 90);
}
