// stage.js — the three arenas: their look, their hazards, and the
// projectiles flying across them. Hazards are real systems, not decor:
// the pier gusts, the foundry lava burns, the cavern pool slows.

import { ARENA, FLOOR_Y, VIEW } from './config.js';
import { applyHit } from './fighter.js';

export function makeStageState(stage) {
  return {
    stage, t: 0,
    wind: 0, windT: 0, gust: false, // pier: gusts every ~8s for 2s
    lavaTick: 0, // foundry: damage ticks while a fighter stands in lava
    rain: Array.from({ length: 90 }, (_, i) => ({ x: (i * 137) % 1280, y: (i * 89) % 720, s: 6 + (i % 5) })),
    embers: Array.from({ length: 40 }, (_, i) => ({ x: (i * 173) % 1280, y: 700 - (i * 37) % 300, s: 0.5 + (i % 3) * 0.4 })),
    bubbles: Array.from({ length: 24 }, (_, i) => ({ x: 120 + (i * 53) % 1040, y: 660 - (i * 29) % 60, r: 2 + (i % 4) })),
  };
}

export function inLava(x) { return x < 150 || x > 1130; }
export function inWater(x) { return x > 480 && x < 800; }

/** Step stage hazards one frame; pushes events for lava ticks and gusts. */
export function stepStage(st, fighters, events) {
  st.t += 1;
  const s = st.stage;
  if (s.hazard === 'wind') {
    st.windT += 1;
    if (!st.gust && st.windT > 480) { st.gust = true; st.windT = 0; events.push({ type: 'gust' }); }
    if (st.gust) {
      st.wind = Math.sin(st.t / 30) * 1.6;
      if (st.windT > 120) { st.gust = false; st.windT = 0; st.wind = 0; }
      for (const f of fighters) {
        if (f.state !== 'ko') f.x = Math.max(ARENA.left, Math.min(ARENA.right, f.x + st.wind * 0.4));
      }
    }
  }
  if (s.hazard === 'lava') {
    st.lavaTick += 1;
    if (st.lavaTick >= 45) {
      st.lavaTick = 0;
      for (const f of fighters) {
        if (f.state !== 'ko' && f.onGround && inLava(f.x)) {
          f.hp = Math.max(0, f.hp - 6);
          f.flash = 5;
          events.push({ type: 'hazard', fighter: f, damage: 6, x: f.x, y: f.y - 80, label: 'LAVA -6' });
          if (f.hp <= 0) { f.state = 'ko'; f.koT = 0; events.push({ type: 'ko', winner: fighters.find((o) => o !== f), loser: f }); }
        }
      }
    }
  }
  // Ambient motion: rain falls, embers rise, bubbles drift.
  for (const r of st.rain) { r.y += r.s; if (r.y > 720) { r.y = -10; r.x = (r.x + 197) % 1280; } }
  for (const e of st.embers) { e.y -= e.s; if (e.y < 380) { e.y = 700; e.x = (e.x + 311) % 1280; } }
  for (const b of st.bubbles) { b.y -= 0.4; if (b.y < 640) b.y = 700; }
}

/** Projectiles: move, collide with the foe, expire at the arena edge. */
export function stepProjectiles(list, foeOf, events) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.x += p.vx;
    p.life -= 1;
    const foe = foeOf(p.from);
    if (foe && foe.state !== 'ko' && Math.abs(p.x - foe.x) < 40 && p.y > foe.y - 115 && p.y < foe.y) {
      applyHit(p.from, foe, p.move, events);
      events.push({ type: 'spark', x: p.x, y: p.y, color: p.color, n: 8 });
      list.splice(i, 1);
      continue;
    }
    if (p.x < 20 || p.x > 1260 || p.life <= 0) list.splice(i, 1);
  }
}

export function spawnProjectile(from, projectiles) {
  const def = from.def.projectile;
  projectiles.push({
    from, move: { damage: 8, knockback: 4, meter: 8, height: 60 },
    x: from.x + from.facing * 50, y: from.y - 70,
    vx: from.facing * def.speed, color: def.color, size: def.size, life: 120,
  });
}

// ---- drawing the arenas ----

function drawLighthouse(ctx, st, t) {
  const bx = 1160;
  ctx.fillStyle = '#1c2438';
  ctx.fillRect(bx - 26, 180, 52, 440);
  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(bx - 20, 240, 40, 60);
  ctx.fillRect(bx - 20, 360, 40, 60);
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(bx - 22, 168, 44, 16);
  // Sweeping beam.
  const ang = Math.sin(t / 240) * 0.9 - 0.4;
  ctx.save();
  ctx.translate(bx, 176);
  ctx.rotate(ang);
  const grad = ctx.createLinearGradient(0, 0, -700, 0);
  grad.addColorStop(0, 'rgba(255,212,59,0.28)');
  grad.addColorStop(1, 'rgba(255,212,59,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-700, -90);
  ctx.lineTo(-700, 90);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Rain.
  ctx.strokeStyle = 'rgba(160,190,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of st.rain) { ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 3, r.y + 12); }
  ctx.stroke();
}

function drawFoundry(ctx, st) {
  // Anvil in the middle, bellows and chains on the walls.
  ctx.fillStyle = '#17100a';
  ctx.fillRect(600, 480, 80, 140);
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(585, 452, 110, 28);
  ctx.fillRect(610, 480, 60, 22);
  ctx.fillStyle = '#ff922b';
  ctx.beginPath(); ctx.arc(640, 448, 10, 0, Math.PI * 2); ctx.fill();
  for (const e of st.embers) {
    ctx.fillStyle = e.s > 1 ? '#ffd43b' : '#ff6b35';
    ctx.globalAlpha = 0.8;
    ctx.fillRect(e.x, e.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  // Lava pools at both edges, bubbling.
  for (const [x0, w] of [[0, 150], [1130, 150]]) {
    const g = ctx.createLinearGradient(0, FLOOR_Y - 6, 0, FLOOR_Y + 40);
    g.addColorStop(0, '#ff922b');
    g.addColorStop(1, '#c92a00');
    ctx.fillStyle = g;
    ctx.fillRect(x0, FLOOR_Y - 4, w, 44);
    ctx.fillStyle = '#ffd43b';
    for (let i = 0; i < 4; i += 1) {
      const bx = x0 + 20 + ((st.t * 2 + i * 37) % (w - 40));
      ctx.beginPath(); ctx.arc(bx, FLOOR_Y + 8 + Math.sin((st.t + i * 20) / 9) * 3, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCavern(ctx, st) {
  // Stalactites, glowing crystals, still water with bubbles, floating shelf.
  ctx.fillStyle = '#0e2833';
  for (let i = 0; i < 9; i += 1) {
    const x = 60 + i * 140;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 13, 70 + (i % 3) * 30);
    ctx.closePath(); ctx.fill();
  }
  for (const [x, y, c] of [[180, 560, '#3bc9db'], [1080, 540, '#3bc9db'], [940, 580, '#99e9f2']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y - 34); ctx.lineTo(x + 28, y); ctx.closePath(); ctx.fill();
  }
  // Still water pool in the middle of the floor.
  ctx.fillStyle = 'rgba(34,184,207,0.35)';
  ctx.fillRect(480, FLOOR_Y - 2, 320, 42);
  ctx.strokeStyle = 'rgba(153,233,242,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const b of st.bubbles) { ctx.moveTo(b.x - b.r, b.y); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); }
  ctx.stroke();
  // Floating stone shelf.
  ctx.fillStyle = '#33505c';
  ctx.fillRect(520, 430, 240, 18);
  ctx.fillStyle = '#4a6b78';
  ctx.fillRect(520, 430, 240, 5);
  ctx.fillStyle = '#99e9f2';
  ctx.font = '11px monospace';
  ctx.fillText('SHELF — SAFE GROUND', 548, 424);
}

export function drawStage(ctx, st) {
  const s = st.stage;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, s.sky[0]);
  sky.addColorStop(1, s.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars / distant lights.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i += 1) {
    const x = (i * 331) % 1280;
    const y = (i * 97) % 260;
    ctx.fillRect(x, y, 2, 2);
  }
  if (s.decor === 'lighthouse') drawLighthouse(ctx, st, st.t);
  if (s.decor === 'foundry') drawFoundry(ctx, st);
  if (s.decor === 'cavern') drawCavern(ctx, st);
  // Ground.
  ctx.fillStyle = s.groundTop;
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 8);
  ctx.fillStyle = s.ground;
  ctx.fillRect(0, FLOOR_Y + 8, VIEW.width, VIEW.height - FLOOR_Y - 8);
  // Arena edge markers.
  ctx.fillStyle = s.accent;
  ctx.fillRect(ARENA.left - 4, FLOOR_Y - 26, 4, 26);
  ctx.fillRect(ARENA.right, FLOOR_Y - 26, 4, 26);
}
