// GRAVITY FLIP — tuning constants and palette.
// One job: every number the rest of the game reads, in one place.
export const VIEW_W = 960;
export const VIEW_H = 540;
export const FLOOR_Y = 486;
export const CEIL_Y = 54;
export const PLAYER_X = 180;
export const PLAYER_W = 30;
export const PLAYER_H = 24;

export const TUNE = {
  baseSpeed: 300,
  speedPerWave: 28,
  maxSpeed: 620,
  flipAccel: 5200,
  flipCooldownMs: 120,
  invulnMs: 1500,
  slowScale: 0.35,
  slowDrainPerSec: 30,
  slowRegenPerSec: 10,
  slowOrbRefill: 5,
  orbValue: 10,
  riskOrbValue: 30,
  nearMissValue: 5,
  hazardClearValue: 10,
  distancePerPoint: 12,
  metersPerWave: 120,
  comboPerStep: 8,
  comboStepMult: 0.5,
  maxMult: 4,
  startLives: 3,
};

export const COLORS = {
  bgTop: '#0b0a24',
  bgBottom: '#170b33',
  railFloor: '#22d3ee',
  railCeil: '#f472b6',
  player: '#fde047',
  playerTrail: '#facc15',
  orb: '#67e8f9',
  riskOrb: '#fbbf24',
  spike: '#f87171',
  mine: '#c084fc',
  gate: '#a78bfa',
  text: '#f8fafc',
  dim: '#94a3b8',
  danger: '#fb7185',
  slow: '#38bdf8',
};
