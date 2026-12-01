// GRAVITY FLIP — game loop, states and the autopilot.
// One job: wire input, player, world, scoring and rendering together.
// States: title (attract mode plays behind it) -> playing -> over (R restarts).

import { CEIL_Y, FLOOR_Y, PLAYER_H, PLAYER_W, TUNE, VIEW_H, VIEW_W } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createRenderer, createParticles } from './render.js';
import { createScoring } from './scoring.js';
import { createWorld } from './world.js';
import { makeRng } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

export function createGame(seed) {
  const rng = makeRng(seed);
  const input = createInput(canvas);
  const audio = createAudio();
  const renderer = createRenderer(canvas);
  const particles = createParticles();
  const playerApi = createPlayer();
  const worldApi = createWorld(rng);
  const scoringApi = createScoring();

  const game = {
    phase: 'title',
    time: 0,
    distancePx: 0,
    bannerText: '',
    bannerAlpha: 0,
    frozen: false,
    best: loadBest(),
    autopilot: false,
    forceSlow: false,
  };

  function loadBest() {
    try {
      return Number(localStorage.getItem('gravity-flip-best') || 0) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest() {
    try {
      localStorage.setItem('gravity-flip-best', String(game.best));
    } catch {
      // Best score is a nicety; never break the game for it.
    }
  }

  /** The autopilot: flip when a hazard threatens the surface we are on
   *  (or flying towards). It may flip mid-air: the flip only reverses
   *  gravity, so it is safe whenever the threat is on the target surface
   *  and the other surface is clear in the same window. */
  function autopilotFlip() {
    const p = playerApi.player;
    if (p.flipCooldownMs > 0) return false;
    const px = p.x + PLAYER_W;
    const py = p.y + PLAYER_H / 2;
    // Surface we will land on: the one we stand on, or the one gravity is
    // currently pulling us towards while airborne.
    const surf = p.grounded ? playerApi.surface() : playerApi.player.gravity > 0 ? 'floor' : 'ceil';
    // See far ahead: a flip chain (land, cool down, flip back) needs room.
    const lookAhead = 400;
    let threat = false;
    let otherClear = true;
    for (const e of worldApi.world.entities) {
      if (e.kind === 'orb') continue;
      const ex = e.kind === 'mine' ? e.x : e.x + (e.w || 0) / 2;
      if (ex < px || ex > px + lookAhead) continue;
      const ey = e.kind === 'mine' ? e.y : e.side === 'floor' ? FLOOR_Y - 15 : CEIL_Y + 15;
      if (e.kind === 'gate') {
        // A gate always needs a flip unless the gap is on our side. A gate
        // rect hanging from the ceiling (bottom edge well above the floor)
        // leaves its gap on the floor; a rect sitting on the floor leaves
        // its gap on the ceiling. A gate whose gap is on my side also
        // blocks the other surface: flipping into it is suicide.
        const gapOnFloor = e.y + e.h < FLOOR_Y - 60;
        const gapOnMySurface = (surf === 'floor') === gapOnFloor;
        if (gapOnMySurface) otherClear = false;
        else threat = true;
        continue;
      }
      // Spikes and mines threaten the surface we are on (or flying to):
      // check both where we are and where we will land.
      const targetY = surf === 'floor' ? FLOOR_Y - 12 : CEIL_Y + 12;
      if (Math.abs(ey - py) < 70 || Math.abs(ey - targetY) < 70) threat = true;
      // Is the other surface clear in the same window?
      const otherY = surf === 'floor' ? CEIL_Y + 15 : FLOOR_Y - 15;
      if (Math.abs(ey - otherY) < 70) otherClear = false;
    }
    return threat && otherClear;
  }

  function startRun() {
    playerApi.reset();
    worldApi.world.entities.length = 0;
    worldApi.world.distancePx = 0;
    worldApi.world.nextSpawnX = VIEW_W + 120;
    worldApi.world.time = 0;
    scoringApi.reset();
    game.phase = 'playing';
    game.bannerText = 'WAVE 1';
    game.bannerAlpha = 1;
    audio.unlock();
    audio.wave();
    // Drain every queued input: the press that started the run must not
    // also flip the ship, and a key pressed mid-run (Space, R) must not sit
    // queued and auto-restart a later game over by itself.
    input.consumeFlip();
    input.consumeStart();
    input.consumeRestart();
  }

  function endRun() {
    game.phase = 'over';
    scoringApi.finishRun();
    game.best = Math.max(game.best, scoringApi.s.best);
    saveBest();
    audio.gameOver();
    renderer.addShake(12);
    statusEl.textContent = `Game over. Final score ${Math.floor(scoringApi.s.score)}. ${scoringApi.s.deathReason}. Press R to restart.`;
  }

  function updatePlaying(rawDt) {
    const wantSlow = game.forceSlow || input.slowHeld;
    const slowOn = scoringApi.tickSlow(rawDt, wantSlow);
    const dt = rawDt * (slowOn ? TUNE.slowScale : 1);
    game.time += dt;

    if (game.autopilot && autopilotFlip()) playerApi.flip();
    else if (input.consumeFlip() && playerApi.flip()) audio.flip();
    // Start/restart presses mean nothing mid-run: drain them here so a key
    // pressed during play can never sit queued and auto-restart a later
    // game over by itself.
    input.consumeStart();
    input.consumeRestart();

    playerApi.update(dt);
    const wave = worldApi.update(dt);
    const p = playerApi.player;
    const prevWave = scoringApi.s.wave;
    scoringApi.setWave(wave, worldApi.world.distancePx / 50);
    scoringApi.addDistance(worldApi.world.speed * dt);
    if (wave > prevWave) {
      game.bannerText = `WAVE ${wave} — FASTER!`;
      game.bannerAlpha = 1;
      audio.wave();
    }
    if (game.bannerAlpha > 0) game.bannerAlpha = Math.max(0, game.bannerAlpha - rawDt * 0.5);

    // Orbs.
    for (const orb of worldApi.orbsTouched(p.x, p.y, PLAYER_W, PLAYER_H)) {
      orb.taken = true;
      const value = scoringApi.collectOrb(orb, orb.x, orb.y);
      particles.burst(orb.x, orb.y, orb.risk ? '#fbbf24' : '#67e8f9', orb.risk ? 14 : 8, 160);
      audio.orb(orb.risk);
    }
    worldApi.world.entities = worldApi.world.entities.filter((e) => !(e.kind === 'orb' && e.taken));
    // Near misses.
    for (const e of worldApi.nearMisses(p.x)) {
      scoringApi.nearMiss(e.x, p.y + PLAYER_H / 2);
    }
    // Hazards.
    if (p.invulnMs <= 0) {
      const killer = worldApi.hazardHit(p.x, p.y, PLAYER_W, PLAYER_H);
      if (killer) {
        // Death debug (read by ?probe=): what killed us, and where.
        game.deathDebug = {
          y: Math.round(p.y),
          surf: playerApi.surface(),
          grounded: p.grounded,
          killer: killer.kind,
          killerX: Math.round(killer.x),
          killerSide: killer.side || '',
          wave: scoringApi.s.wave,
        };
        const outcome = scoringApi.takeHit(killer.kind);
        particles.burst(p.x + PLAYER_W / 2, p.y + PLAYER_H / 2, '#fb7185', 26, 260);
        renderer.addShake(10);
        audio.hit();
        if (outcome === 'dead') {
          endRun();
          return;
        }
        p.invulnMs = TUNE.invulnMs;
        const cleared = worldApi.clearAround(p.x + PLAYER_W / 2, 150);
        scoringApi.hazardCleared(p.x + 60, p.y, cleared);
        statusEl.textContent = `Hit! ${scoringApi.s.deathReason}. ${scoringApi.s.lives} lives left.`;
      }
    }
    scoringApi.updateFloats(dt);
    particles.update(dt);
    game.distancePx = worldApi.world.distancePx;
  }

  function updateTitle(rawDt) {
    const dt = rawDt;
    game.time += dt;
    // R means nothing on the title screen: drain it so it cannot queue up.
    input.consumeRestart();
    // Attract mode: the world scrolls and the autopilot plays behind the title.
    if (autopilotFlip()) playerApi.flip();
    playerApi.update(dt);
    worldApi.update(dt);
    particles.update(dt);
    game.distancePx = worldApi.world.distancePx;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (game.frozen) {
      draw();
      return;
    }
    const rawDt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
    frame.last = now;
    if (game.phase === 'title') {
      updateTitle(rawDt);
      if (input.consumeStart()) {
        startRun();
      }
    } else if (game.phase === 'playing') {
      updatePlaying(rawDt);
    } else if (game.phase === 'over') {
      game.time += rawDt;
      particles.update(rawDt);
      scoringApi.updateFloats(rawDt);
      if (input.consumeRestart() || input.consumeStart()) startRun();
    }
    draw();
  }

  function draw() {
    renderer.draw({
      phase: game.phase,
      time: game.time,
      distancePx: game.distancePx,
      entities: worldApi.world.entities,
      player: playerApi.player,
      showPlayer: true,
      particles,
      floats: scoringApi.s.floats,
      slowActive: scoringApi.s.slowActive,
      scoring: scoringApi.s,
      best: game.best,
      bannerText: game.bannerText,
      bannerAlpha: game.bannerAlpha,
    });
  }

  /** Run the real update loop headlessly for `seconds` (fixed 1/60 steps). */
  function simulate(seconds, useAutopilot) {
    game.autopilot = useAutopilot;
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) {
      if (game.phase === 'over') break;
      updatePlaying(1 / 60);
    }
    game.autopilot = false;
  }

  return {
    game,
    playerApi,
    worldApi,
    scoringApi,
    input,
    audio,
    particles,
    renderer,
    startRun,
    simulate,
    autopilotFlip,
    draw,
    frame,
  };
}

// ---- boot ----
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const gameApi = createGame(seed);
// Debug/test handle (read-only state for play-testing; harmless in play).
window.__gravityFlip = gameApi;
const shot = params.get('shot');
const probe = params.get('probe');
if (probe) {
  // Survival probe (?probe=1&seconds=90): the autopilot plays N seconds on
  // five seeds and reports the outcome as plain text. Dev tooling only.
  const seconds = Number(params.get('seconds') || 90);
  const lines = [];
  for (let s = 0; s < 5; s++) {
    const g = createGame(100 + s);
    g.startRun();
    g.simulate(seconds, true);
    lines.push(
      `seed ${100 + s}: phase=${g.game.phase} wave=${g.scoringApi.s.wave} ` +
        `score=${Math.floor(g.scoringApi.s.score)} lives=${g.scoringApi.s.lives} ` +
        `reason=${g.scoringApi.s.deathReason || 'alive'} ` +
        `death=${JSON.stringify(g.game.deathDebug || null)}`,
    );
  }
  document.body.textContent = lines.join('\n');
  window.__probeDone = true;
} else if (shot) {
  stageShot(gameApi, shot, seed);
  window.__shotReady = true;
} else {
  requestAnimationFrame(gameApi.frame);
}
