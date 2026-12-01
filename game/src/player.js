// GRAVITY FLIP — the player ship.
// One job: gravity-flip physics. The ship runs along the floor or the
// ceiling; a flip launches it to the other surface. Same-frame response:
// the flip starts on the exact frame the input arrives.

import { CEIL_Y, FLOOR_Y, PLAYER_H, PLAYER_W, PLAYER_X, TUNE } from './config.js';

export function createPlayer() {
  const player = {
    x: PLAYER_X,
    // y is the TOP of the ship. Floor rest: FLOOR_Y - H. Ceiling rest: CEIL_Y.
    y: FLOOR_Y - PLAYER_H,
    vy: 0,
    gravity: 1, // +1 pulls to the floor, -1 pulls to the ceiling
    grounded: true,
    flipCooldownMs: 0,
    invulnMs: 0,
    angle: 0, // visual tilt while flipping
    trail: [],
  };

  /** Attempt a flip. Returns true if it launched. */
  function flip() {
    if (player.flipCooldownMs > 0) return false;
    player.gravity *= -1;
    player.grounded = false;
    // Launch TOWARDS the new surface: vy takes the new gravity's sign.
    player.vy = player.gravity * 320;
    player.flipCooldownMs = TUNE.flipCooldownMs;
    return true;
  }

  /** Advance physics by dt seconds (already time-scaled). */
  function update(dt) {
    if (player.flipCooldownMs > 0) player.flipCooldownMs -= dt * 1000;
    if (player.invulnMs > 0) player.invulnMs -= dt * 1000;
    if (!player.grounded) {
      player.vy += player.gravity * TUNE.flipAccel * dt;
      player.y += player.vy * dt;
      const floorRest = FLOOR_Y - PLAYER_H;
      const ceilRest = CEIL_Y;
      if (player.gravity > 0 && player.y >= floorRest) {
        player.y = floorRest;
        player.vy = 0;
        player.grounded = true;
      } else if (player.gravity < 0 && player.y <= ceilRest) {
        player.y = ceilRest;
        player.vy = 0;
        player.grounded = true;
      }
    }
    // Tilt: lean into the flip, level out when grounded.
    const target = player.grounded ? 0 : player.gravity > 0 ? 0.9 : -0.9;
    player.angle += (target - player.angle) * Math.min(1, dt * 14);
    // Trail for the motion feel.
    player.trail.unshift({ x: player.x + PLAYER_W / 2, y: player.y + PLAYER_H / 2 });
    if (player.trail.length > 14) player.trail.pop();
  }

  function surface() {
    return player.gravity > 0 ? 'floor' : 'ceil';
  }

  function reset() {
    player.y = FLOOR_Y - PLAYER_H;
    player.vy = 0;
    player.gravity = 1;
    player.grounded = true;
    player.flipCooldownMs = 0;
    player.invulnMs = 0;
    player.angle = 0;
    player.trail.length = 0;
  }

  return { player, flip, update, surface, reset };
}
