// GRAVITY FLIP — deterministic screenshot staging.
// One job: drive the real game loop into a chosen state for a screenshot,
// then freeze it. Every frame shown is a genuine render of the game's code:
// the world is spawned by the same patterns, the player by the same physics,
// the HUD by the same renderer. Nothing here draws a fake scene.

import { FLOOR_Y, CEIL_Y } from './config.js';

/** Deep-copy the live state so a good frame can be restored later. */
function takeSnapshot(gameApi) {
  const { game, scoringApi, playerApi, worldApi } = gameApi;
  return {
    entities: JSON.parse(JSON.stringify(worldApi.world.entities)),
    player: JSON.parse(JSON.stringify(playerApi.player)),
    scoring: JSON.parse(JSON.stringify(scoringApi.s)),
    world: {
      distancePx: worldApi.world.distancePx,
      nextSpawnX: worldApi.world.nextSpawnX,
      speed: worldApi.world.speed,
      time: worldApi.world.time,
    },
    gameTime: game.time,
    gameDistancePx: game.distancePx,
    bannerText: game.bannerText,
    bannerAlpha: game.bannerAlpha,
  };
}

function restoreSnapshot(gameApi, snap) {
  const { game, scoringApi, playerApi, worldApi } = gameApi;
  worldApi.world.entities = JSON.parse(JSON.stringify(snap.entities));
  Object.assign(playerApi.player, JSON.parse(JSON.stringify(snap.player)));
  playerApi.player.trail = JSON.parse(JSON.stringify(snap.player.trail));
  Object.assign(scoringApi.s, JSON.parse(JSON.stringify(snap.scoring)));
  scoringApi.s.floats = JSON.parse(JSON.stringify(snap.scoring.floats));
  Object.assign(worldApi.world, snap.world);
  game.time = snap.gameTime;
  game.distancePx = snap.gameDistancePx;
  game.bannerText = snap.bannerText;
  game.bannerAlpha = snap.bannerAlpha;
  // Snapshots are only ever taken mid-run: the phase must come back too,
  // or a death during the frame hunt would leave a game-over screen.
  game.phase = 'playing';
}

/**
 * How good is this exact frame as a screenshot? Dense beats empty: many
 * entities on screen, at least one hazard, orbs to chase, the player
 * mid-flip or away from the rails.
 */
function frameDensityScore(gameApi, midFlipBonus) {
  const { playerApi, worldApi } = gameApi;
  const visible = worldApi.world.entities.filter((e) => e.x > -30 && e.x < 990);
  const hazards = visible.filter((e) => e.kind !== 'orb');
  const orbs = visible.filter((e) => e.kind === 'orb');
  const riskOrbs = orbs.filter((e) => e.risk).length;
  const showpieces = visible.filter((e) => e.kind === 'mine' || e.kind === 'gate').length;
  const p = playerApi.player;
  let score = visible.length * 2 + hazards.length * 3 + orbs.length * 2 + riskOrbs * 3 + showpieces * 4;
  if (hazards.length === 0) score -= 25;
  if (!p.grounded) score += midFlipBonus;
  if (p.y > 100 && p.y < 400) score += 3; // not cramped against a rail
  return score;
}

/**
 * Stage one shot:
 *  title — the title screen over a live attract-mode world.
 *  play  — mid-action: wave 4+, slow time on, orbs and hazards on screen.
 *  play2 — mid-flip at wave 6, gold risk orbs in frame.
 *  over  — game over with a final score and a death reason.
 * After staging the game is frozen so the screenshot is stable.
 */
export function stageShot(gameApi, shot, seed) {
  const { game, scoringApi, playerApi, worldApi } = gameApi;
  const s = scoringApi.s;

  if (shot === 'title') {
    // Let the attract world run a little so the title sits over action.
    game.phase = 'title';
    for (let i = 0; i < 240; i++) {
      if (gameApi.autopilotFlip()) playerApi.flip();
      playerApi.update(1 / 60);
      worldApi.update(1 / 60);
      game.time += 1 / 60;
      game.distancePx = worldApi.world.distancePx;
    }
    game.frozen = true;
    gameApi.draw();
    return;
  }

  if (shot === 'play' || shot === 'play2') {
    // Try seeds until the autopilot survives to the target wave.
    const targetWave = shot === 'play' ? 4 : 6;
    const simSeconds = shot === 'play' ? 55 : 85;
    let survived = false;
    for (let attempt = 0; attempt < 5 && !survived; attempt++) {
      gameApi.startRun();
      gameApi.simulate(simSeconds, true);
      survived = game.phase === 'playing' && s.wave >= targetWave;
    }
    if (!survived && game.phase !== 'playing') gameApi.startRun();
    // Hunt for the densest frame: step forward in small slices, keep the
    // best snapshot, restore it at the end.
    let best = null;
    let bestScore = -1;
    const midFlipBonus = shot === 'play2' ? 10 : 6;
    for (let i = 0; i < 150 && game.phase === 'playing'; i++) {
      gameApi.simulate(0.1, true);
      const sc = frameDensityScore(gameApi, midFlipBonus);
      if (sc > bestScore) {
        bestScore = sc;
        best = takeSnapshot(gameApi);
      }
    }
    if (best) restoreSnapshot(gameApi, best);
    // Clear the wave banner so the middle of the playfield stays visible.
    game.bannerText = '';
    game.bannerAlpha = 0;
    if (shot === 'play') {
      // Slow time on for the cover: meter half full, orbs worth x3.
      s.slowMeter = 55;
      game.forceSlow = true;
      gameApi.simulate(0.6, true);
      game.forceSlow = false;
    } else {
      // Mid-flip frame: launch a flip right before freezing.
      playerApi.flip();
      gameApi.simulate(0.18, false);
    }
    game.frozen = true;
    gameApi.draw();
    return;
  }

  if (shot === 'over') {
    // Play well for a while, then stop dodging: a real death, real score.
    gameApi.startRun();
    gameApi.simulate(22, true);
    if (game.phase === 'playing') {
      gameApi.simulate(30, false); // no autopilot: the world wins soon
    }
    if (game.phase !== 'over') {
      // Force the ending the honest way: walk into the next hazard unshielded.
      playerApi.player.invulnMs = 0;
      gameApi.simulate(30, false);
    }
    game.frozen = true;
    gameApi.draw();
    return;
  }

  // Unknown shot: just show the title.
  game.frozen = true;
  gameApi.draw();
}
