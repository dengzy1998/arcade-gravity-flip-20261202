// GRAVITY FLIP — all canvas drawing.
// One job: turn game state into pixels. Background parallax, rails, entities,
// the player ship, particles, the HUD and the title / game-over overlays.

import { CEIL_Y, COLORS, FLOOR_Y, TUNE, VIEW_H, VIEW_W } from './config.js';
import { makeRng } from './random.js';

export function createParticles() {
  const parts = [];
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ttl: 0.5 + Math.random() * 0.4, color, r: 2 + Math.random() * 3 });
    }
  }
  function update(dt) {
    for (const p of parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.ttl -= dt;
    }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].ttl <= 0) parts.splice(i, 1);
  }
  function draw(ctx) {
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.ttl * 2));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  return { burst, update, draw, count: () => parts.length };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stars = [];
  {
    const rng = makeRng(1337);
    for (let i = 0; i < 110; i++) {
      stars.push({ x: rng() * VIEW_W, y: rng() * VIEW_H, r: 0.6 + rng() * 1.6, tw: rng() * Math.PI * 2, layer: 0.2 + rng() * 0.6 });
    }
  }
  let shake = 0;

  function addShake(amount) {
    shake = Math.min(14, shake + amount);
  }

  function drawBackground(distancePx, time) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, COLORS.bgTop);
    g.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Ringed planet, top right.
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.arc(830, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(830, 96, 72, 16, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Parallax stars.
    for (const s of stars) {
      const x = (((s.x - distancePx * s.layer * 0.35) % VIEW_W) + VIEW_W) % VIEW_W;
      ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(time * 1.4 + s.tw));
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRails(distancePx) {
    // Ceiling rail (magenta) and floor rail (cyan) with moving hatch ticks.
    for (const [y, color] of [[CEIL_Y, COLORS.railCeil], [FLOOR_Y, COLORS.railFloor]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.5;
      const off = distancePx % 48;
      ctx.beginPath();
      for (let x = -off; x < VIEW_W; x += 48) {
        ctx.moveTo(x, y + (y === FLOOR_Y ? 6 : -14));
        ctx.lineTo(x + 16, y + (y === FLOOR_Y ? 6 : -14));
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawSpike(e) {
    ctx.fillStyle = COLORS.spike;
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (e.side === 'floor') {
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + e.w / 2, e.y - e.h);
      ctx.lineTo(e.x + e.w, e.y);
    } else {
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + e.w / 2, e.y + e.h);
      ctx.lineTo(e.x + e.w, e.y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Hot tip.
    ctx.fillStyle = '#fecaca';
    ctx.beginPath();
    if (e.side === 'floor') {
      ctx.arc(e.x + e.w / 2, e.y - e.h + 4, 3, 0, Math.PI * 2);
    } else {
      ctx.arc(e.x + e.w / 2, e.y + e.h - 4, 3, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  function drawMine(e, time) {
    const pulse = 1 + 0.18 * Math.sin(time * 6 + e.phase);
    ctx.strokeStyle = COLORS.mine;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * pulse + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3b0764';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.mine;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    // Spikes around the mine.
    ctx.strokeStyle = COLORS.mine;
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + e.phase;
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
      ctx.lineTo(e.x + Math.cos(a) * (e.r + 6), e.y + Math.sin(a) * (e.r + 6));
      ctx.stroke();
    }
  }

  function drawGate(e) {
    ctx.fillStyle = COLORS.gate;
    ctx.fillRect(e.x, e.y, e.w, e.h);
    ctx.fillStyle = '#ede9fe';
    ctx.fillRect(e.x + 4, e.y, 3, e.h);
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 2;
    ctx.strokeRect(e.x, e.y, e.w, e.h);
  }

  function drawOrb(e, time) {
    const pulse = 1 + 0.12 * Math.sin(time * 5 + e.pulse);
    const color = e.risk ? COLORS.riskOrb : COLORS.orb;
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    if (e.risk) {
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEntities(entities, time) {
    for (const e of entities) {
      if (e.kind === 'spike') drawSpike(e);
      else if (e.kind === 'mine') drawMine(e, time);
      else if (e.kind === 'gate') drawGate(e);
      else if (e.kind === 'orb') drawOrb(e, time);
    }
  }

  function drawPlayer(player, time) {
    // Trail.
    for (let i = player.trail.length - 1; i >= 0; i--) {
      const t = player.trail[i];
      ctx.globalAlpha = (1 - i / player.trail.length) * 0.35;
      ctx.fillStyle = COLORS.playerTrail;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3 + (1 - i / player.trail.length) * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const blink = player.invulnMs > 0 && Math.floor(time * 16) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    const cx = player.x + 15;
    const cy = player.y + 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(player.angle * (player.gravity > 0 ? 1 : -1));
    if (player.gravity < 0) ctx.scale(1, -1);
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 16;
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawFloats(floats) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (const f of floats) {
      // Keep floating labels out of the HUD bar and the slow meter.
      const y = Math.max(72, Math.min(468, f.y));
      ctx.globalAlpha = Math.max(0, Math.min(1, f.ttl * 1.6));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawHeart(x, y, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.9, 0.9);
    ctx.fillStyle = filled ? '#fb7185' : '#334155';
    ctx.strokeStyle = filled ? '#fecdd3' : '#475569';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
    ctx.bezierCurveTo(6, -12, 11, -4, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /** The HUD: score top-centre, wave top-left, lives top-right, slow meter bottom. */
  function drawHud(s) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    // Top bar backing.
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, 52);
    // Wave, top-left.
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`WAVE ${s.wave}`, 16, 32);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(`${Math.floor(s.meters)} m  •  ${s.combo} combo`, 16, 48);
    // Score, top-centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`SCORE ${String(Math.floor(s.score)).padStart(6, '0')}`, VIEW_W / 2, 33);
    // Lives + multiplier, top-right.
    ctx.textAlign = 'right';
    for (let i = 0; i < TUNE.startLives; i++) {
      drawHeart(VIEW_W - 24 - i * 26, 22, i < s.lives);
    }
    ctx.fillStyle = s.mult > 1 ? '#fbbf24' : COLORS.dim;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`MULT x${s.mult.toFixed(1)}`, VIEW_W - 16, 50);
    // Slow meter, bottom-centre.
    const bw = 260;
    const bx = (VIEW_W - bw) / 2;
    const by = VIEW_H - 26;
    ctx.textAlign = 'center';
    ctx.fillStyle = s.slowActive ? COLORS.slow : COLORS.dim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(s.slowActive ? 'SLOW TIME  •  ORBS x3' : 'HOLD SHIFT — SLOW TIME, ORBS x3', VIEW_W / 2, by - 8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = s.slowActive ? COLORS.slow : '#38bdf8';
    ctx.fillRect(bx, by, bw * (s.slowMeter / 100), 10);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, 10);
  }

  function drawTitle(best) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.player;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 24;
    ctx.fillText('GRAVITY FLIP', VIEW_W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Run the rails. Flip gravity. Thread the spikes.', VIEW_W / 2, 228);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('SPACE / CLICK — flip gravity      SHIFT / RIGHT-CLICK — slow time (orbs x3)', VIEW_W / 2, 268);
    ctx.fillText('Grab gold risk orbs near hazards for big points. 3 lives. Waves get faster.', VIEW_W / 2, 294);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 22px system-ui, sans-serif';
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE TO START', VIEW_W / 2, 350);
    if (best > 0) {
      ctx.fillStyle = COLORS.dim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`BEST ${best}`, VIEW_W / 2, 386);
    }
  }

  function drawGameOver(s) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('GAME OVER', VIEW_W / 2, 168);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(s.deathReason, VIEW_W / 2, 206);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', VIEW_W / 2, 252);
    ctx.fillStyle = COLORS.player;
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(String(Math.floor(s.score)), VIEW_W / 2, 312);
    ctx.fillStyle = COLORS.text;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(`WAVE ${s.wave}  •  ${Math.floor(s.meters)} m  •  BEST ${s.best}`, VIEW_W / 2, 348);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('PRESS R FOR INSTANT RESTART', VIEW_W / 2, 392);
  }

  function drawWaveBanner(text, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.player;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 18;
    ctx.fillText(text, VIEW_W / 2, 150);
    ctx.restore();
  }

  /** Full frame: background, world, HUD, and the state overlay. */
  function draw(state) {
    ctx.save();
    if (shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      shake *= 0.86;
    } else shake = 0;
    drawBackground(state.distancePx, state.time);
    drawRails(state.distancePx);
    drawEntities(state.entities, state.time);
    if (state.showPlayer) drawPlayer(state.player, state.time);
    state.particles.draw(ctx);
    drawFloats(state.floats);
    if (state.slowActive) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (state.phase === 'playing' || state.phase === 'over') drawHud(state.scoring);
    if (state.phase === 'title') drawTitle(state.best);
    if (state.phase === 'over') drawGameOver(state.scoring);
    if (state.bannerAlpha > 0) drawWaveBanner(state.bannerText, state.bannerAlpha);
    ctx.restore();
  }

  return { draw, addShake, drawHud };
}
