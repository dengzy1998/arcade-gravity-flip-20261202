// GRAVITY FLIP — the scrolling world.
// One job: own every entity, spawn patterns ahead of the player, scroll them,
// and answer collision questions. No drawing here.

import { CEIL_Y, FLOOR_Y, TUNE, VIEW_W } from './config.js';
import { gapAfter, pickPattern } from './patterns.js';

export function createWorld(rng) {
  const world = {
    entities: [],
    distancePx: 0,
    nextSpawnX: VIEW_W + 120,
    speed: TUNE.baseSpeed,
    time: 0,
  };

  function spawnPattern() {
    const wave = currentWave();
    const { entities, width } = pickPattern(wave, rng, world.nextSpawnX);
    world.entities.push(...entities);
    world.nextSpawnX += width + gapAfter(wave, rng);
  }

  function currentWave() {
    return 1 + Math.floor(world.distancePx / 50 / TUNE.metersPerWave);
  }

  /** Advance the world by dt seconds (already time-scaled). */
  function update(dt) {
    world.time += dt;
    const wave = currentWave();
    world.speed = Math.min(TUNE.maxSpeed, TUNE.baseSpeed + (wave - 1) * TUNE.speedPerWave);
    const dx = world.speed * dt;
    world.distancePx += dx;
    // The spawn cursor is a screen position: it must scroll with the world,
    // or no new pattern would ever appear after the first batch.
    world.nextSpawnX -= dx;
    for (const e of world.entities) e.x -= dx;
    while (world.entities.length && world.entities[0].x < -160) world.entities.shift();
    while (world.nextSpawnX < VIEW_W + 200) spawnPattern();
    return wave;
  }

  /** Player AABB vs hazards. Returns the killing entity or null. */
  function hazardHit(px, py, pw, ph) {
    const cx = px + pw / 2;
    const cy = py + ph / 2;
    for (const e of world.entities) {
      if (e.kind === 'spike') {
        // Inset the triangle's box: spikes are forgiving at the tips.
        const ix = e.x + 7;
        const iw = e.w - 14;
        const iy = e.side === 'floor' ? e.y - e.h + 8 : e.y - 8;
        const ih = e.h - 8;
        if (px + 4 < ix + iw && px + pw - 4 > ix && py + 4 < iy + ih && py + ph - 4 > iy) return e;
      } else if (e.kind === 'mine') {
        const dx = cx - e.x;
        const dy = cy - e.y;
        const rr = e.r + Math.min(pw, ph) / 2 - 8;
        if (dx * dx + dy * dy < rr * rr) return e;
      } else if (e.kind === 'gate') {
        if (px + 5 < e.x + e.w && px + pw - 5 > e.x && py + 4 < e.y + e.h && py + ph - 4 > e.y) return e;
      }
    }
    return null;
  }

  /** Orbs whose circle touches the player. */
  function orbsTouched(px, py, pw, ph) {
    const cx = px + pw / 2;
    const cy = py + ph / 2;
    const hit = [];
    for (const e of world.entities) {
      if (e.kind !== 'orb' || e.taken) continue;
      const dx = cx - e.x;
      const dy = cy - e.y;
      const rr = e.r + 16;
      if (dx * dx + dy * dy < rr * rr) hit.push(e);
    }
    return hit;
  }

  /** Hazards the player just threaded past (near-miss bonus), once each. */
  function nearMisses(px) {
    const out = [];
    for (const e of world.entities) {
      if (e.kind === 'orb' || e.scored || e.nearMissed) continue;
      const right = e.kind === 'mine' ? e.x + e.r : e.x + (e.w || 0);
      if (right < px - 6 && right > px - 46) {
        e.nearMissed = true;
        out.push(e);
      }
    }
    return out;
  }

  /** Clear hazards near the player after a hit (mercy blast). Returns count. */
  function clearAround(px, radius) {
    let n = 0;
    for (const e of world.entities) {
      if (e.kind === 'orb') continue;
      const ex = e.x + (e.w || 0) / 2;
      if (Math.abs(ex - px) < radius) {
        e.cleared = true;
        n++;
      }
    }
    world.entities = world.entities.filter((e) => !e.cleared);
    return n;
  }

  return { world, update, currentWave, hazardHit, orbsTouched, nearMisses, clearAround };
}
