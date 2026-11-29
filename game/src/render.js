// render.js — everything the player sees, drawn on one canvas:
// the two fighters (distinct silhouettes, weapons, colours), the HUD
// (health, meter, 60s clock, round dots), hit sparks, damage numbers,
// menus, the move list, and the K.O. / victory screens.

import { FLOOR_Y, VIEW } from './config.js';
import { BODY_H, BODY_W, fighterRect } from './fighter.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_FIGHT = 'fight';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw one fighter: body, head, weapon pose by state, block shield, flash. */
export function drawFighter(ctx, f) {
  const d = f.def;
  const flipped = f.facing === -1;
  const r = fighterRect(f);
  const cx = f.x;
  const feet = f.y;
  const bob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin((f.stateT || 0) / 14) * 1.5;
  const crouch = f.state === 'block' || (f.attack && f.attack.id === 'sweep');
  const top = feet - (crouch ? BODY_H * 0.72 : BODY_H) + bob * 0.3;
  const ko = f.state === 'ko';
  const flash = f.flash > 0;

  ctx.save();
  ctx.translate(cx, 0);
  if (flipped) ctx.scale(-1, 1);
  if (ko) { ctx.translate(0, feet); ctx.rotate(1.35); ctx.translate(0, -feet); }

  const body = flash ? '#ffffff' : d.body;
  const dark = flash ? '#eeeeee' : d.dark;
  const light = flash ? '#ffffff' : d.light;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, FLOOR_Y + 6, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs (two stances: Kara wide and heavy, Selin narrow and tall).
  const legSpread = d.id === 'kara' ? 16 : 10;
  ctx.strokeStyle = dark;
  ctx.lineWidth = d.id === 'kara' ? 11 : 8;
  ctx.lineCap = 'round';
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
  ctx.beginPath();
  ctx.moveTo(0, top + 62); ctx.lineTo(-legSpread + legSwing, feet);
  ctx.moveTo(0, top + 62); ctx.lineTo(legSpread - legSwing, feet);
  ctx.stroke();

  // Torso.
  ctx.fillStyle = body;
  if (d.id === 'kara') { rr(ctx, -24, top + 22, 48, 46, 8); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(-16, top + 24); ctx.lineTo(16, top + 24); ctx.lineTo(10, top + 68); ctx.lineTo(-10, top + 68); ctx.closePath(); ctx.fill(); }
  // Chest plate / sash.
  ctx.fillStyle = light;
  if (d.id === 'kara') ctx.fillRect(-24, top + 38, 48, 6);
  else { ctx.beginPath(); ctx.moveTo(-16, top + 40); ctx.lineTo(16, top + 52); ctx.lineTo(16, top + 58); ctx.lineTo(-16, top + 46); ctx.closePath(); ctx.fill(); }

  // Head + hair/helm.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(4, top + 10, 13, 0, Math.PI * 2); ctx.fill();
  if (d.id === 'kara') {
    ctx.fillStyle = '#ffd43b'; // ember hair bun + headband
    ctx.beginPath(); ctx.arc(0, top - 2, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = dark; ctx.fillRect(-9, top + 2, 26, 4);
  } else {
    ctx.fillStyle = '#0b7285'; // tide hood
    ctx.beginPath(); ctx.arc(2, top + 6, 15, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillStyle = light; ctx.fillRect(-8, top + 4, 22, 3);
  }
  // Eye.
  ctx.fillStyle = '#111';
  ctx.fillRect(10, top + 8, 4, 3);

  // Arms + weapon, posed by the current attack.
  const armY = top + 32;
  let armAngle = 0.3;
  let weaponOut = 26;
  if (f.attack) {
    const a = f.attack;
    const prog = Math.min(1, f.attackT / Math.max(1, a.startup + a.active));
    if (a.id === 'jab') { armAngle = -0.2; weaponOut = 34 + prog * 26; }
    if (a.id === 'heavy') { armAngle = -1.2 + prog * 1.6; weaponOut = 40 + prog * 30; }
    if (a.id === 'launcher') { armAngle = -1.8 + prog * 1.2; weaponOut = 30 + prog * 34; }
    if (a.id === 'sweep') { armAngle = 1.1; weaponOut = 30; }
    if (a.id === 'spin') { armAngle = prog * Math.PI * 2; weaponOut = 44; }
    if (a.id === 'dashAttack') { armAngle = -0.5; weaponOut = 52; }
    if (a.id === 'projectile') { armAngle = -0.9; weaponOut = 30; }
  }
  if (f.state === 'block') { armAngle = -1.4; weaponOut = 18; }
  const ax = Math.cos(armAngle) * weaponOut;
  const ay = armY + Math.sin(armAngle) * weaponOut * 0.5;
  ctx.strokeStyle = body;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(6, armY); ctx.lineTo(ax, ay); ctx.stroke();
  drawWeapon(ctx, d, ax, ay, armAngle, f);
  ctx.restore();

  // Block shield.
  if (f.state === 'block') {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = d.light;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx + f.facing * 34, feet - 62, 34, -1.2, 1.2);
    ctx.stroke();
    ctx.restore();
  }
  // Meter-full glow under a fighter who can spin.
  if (f.meter >= 50 && f.state !== 'ko') {
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(Date.now() / 150) * 0.2;
    ctx.strokeStyle = d.light;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, FLOOR_Y + 6, 40, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWeapon(ctx, d, x, y, angle, f) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + 0.6);
  if (d.weapon === 'hammer') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-3, -26, 6, 52);
    ctx.fillStyle = '#8d9099';
    ctx.fillRect(-16, -34, 32, 16);
    ctx.fillStyle = '#ffd43b';
    ctx.fillRect(-16, -34, 32, 4);
  } else {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-2, -30, 4, 60);
    ctx.fillStyle = '#cfe8ef';
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath(); ctx.moveTo(dx - 3, -30); ctx.lineTo(dx, -46); ctx.lineTo(dx + 3, -30); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

/** Health bar, meter bar, timer, round dots, fighter names. */
export function drawHUD(ctx, m) {
  const { p1, p2 } = m;
  ctx.save();
  ctx.textAlign = 'center';
  // Health bars.
  drawHealthBar(ctx, 40, 26, 520, 26, p1.hp / 100, p1.def, false);
  drawHealthBar(ctx, 720, 26, 520, 26, p2.hp / 100, p2.def, true);
  // Names + round dots.
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(p1.def.name, 40, 78);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.name, 1240, 78);
  drawRoundDots(ctx, 40, 88, p1.wins);
  drawRoundDots(ctx, 1240, 88, p2.wins, true);
  // Timer in the middle.
  const t = Math.max(0, Math.ceil(m.timer));
  ctx.fillStyle = t <= 10 ? '#ff6b6b' : '#fff';
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(t), 640, 62);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#adb5bd';
  ctx.fillText(m.stage.name, 640, 84);
  // Meters.
  drawMeter(ctx, 40, 96, 220, 10, p1.meter / 100, p1.def.accent, false);
  drawMeter(ctx, 1020, 96, 220, 10, p2.meter / 100, p2.def.accent, true);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#ced4da';
  ctx.textAlign = 'left';
  ctx.fillText(`METER ${Math.floor(p1.meter)} — SPIN costs 50`, 40, 122);
  ctx.textAlign = 'right';
  ctx.fillText(`METER ${Math.floor(p2.meter)} — SPIN costs 50`, 1240, 122);
  // Combo counters.
  if (p1.combo >= 2) drawCombo(ctx, 200, 180, p1.combo, p1.def.accent);
  if (p2.combo >= 2) drawCombo(ctx, 1080, 180, p2.combo, p2.def.accent);
  // Hazard banner.
  if (m.hazardBanner) {
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(m.hazardBanner, 640, 150);
  }
  ctx.restore();
}

function drawHealthBar(ctx, x, y, w, h, frac, def, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 6); ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, frac > 0.3 ? '#51cf66' : '#ff6b6b');
  grad.addColorStop(1, frac > 0.3 ? '#94d82d' : '#ffa94d');
  const bw = Math.max(0, w * frac);
  ctx.fillStyle = grad;
  if (flip) { rr(ctx, x + w - bw, y, bw, h, 4); } else { rr(ctx, x, y, bw, h, 4); }
  ctx.fill();
  ctx.strokeStyle = def.accent;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 6); ctx.stroke();
}

function drawMeter(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  const bw = Math.max(0, w * frac);
  if (flip) ctx.fillRect(x + w - bw, y, bw, h);
  else ctx.fillRect(x, y, bw, h);
}

function drawRoundDots(ctx, x, y, wins, right) {
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < wins ? '#ffd43b' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(right ? x - i * 22 : x + i * 22, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCombo(ctx, x, y, n, color) {
  ctx.fillStyle = color;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${n} HITS!`, x, y);
}

/** Particles (sparks), projectiles, floating damage numbers. */
export function drawEffects(ctx, m) {
  for (const p of m.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
  }
  ctx.globalAlpha = 1;
  for (const pr of m.projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.size);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, pr.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pr.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  for (const d of m.damageNumbers) {
    ctx.globalAlpha = Math.max(0, d.life / 40);
    ctx.fillStyle = d.color;
    ctx.font = `bold ${d.big ? 30 : 20}px monospace`;
    ctx.fillText(d.text, d.x, d.y);
  }
  ctx.globalAlpha = 1;
}

/** Big centre announcements: ROUND 1, FIGHT!, K.O., TIME UP. */
export function drawBanner(ctx, text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  ctx.fillStyle = color || '#ffd43b';
  ctx.font = 'bold 84px monospace';
  ctx.fillText(text, 640, 330);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = '22px monospace';
    ctx.fillText(sub, 640, 372);
  }
  ctx.restore();
}

// ---- menus ----

export function drawMenu(ctx, m) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('EMBER & TIDE', 640, 120);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('FORGE DUEL AT THE BROKEN LIGHTHOUSE', 640, 158);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#ced4da';
  ctx.fillText('2 fighters × 8 moves · 3 arenas with hazards · 60-second rounds · best of 3', 640, 188);
  // Fighter cards.
  drawFighterCard(ctx, m.p1, 300, 240);
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('VS', 640, 330);
  drawFighterCard(ctx, m.p2, 980, 240);
  // Mode buttons (clickable regions are recorded on m for input).
  m.menuButtons = [];
  const modes = [
    { id: 'versus', label: '1 · VERSUS — 2 PLAYERS', y: 470 },
    { id: 'cpu', label: '2 · VS CPU — SELIN FIGHTS BACK', y: 516 },
    { id: 'training', label: '3 · TRAINING — DUMMY, NO TIMER', y: 562 },
  ];
  for (const mode of modes) {
    const sel = m.mode === mode.id;
    ctx.fillStyle = sel ? '#ffd43b' : 'rgba(255,255,255,0.12)';
    rr(ctx, 390, mode.y, 500, 38, 8); ctx.fill();
    ctx.fillStyle = sel ? '#111' : '#fff';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(mode.label, 640, mode.y + 25);
    m.menuButtons.push({ x: 390, y: mode.y, w: 500, h: 38, mode: mode.id });
  }
  // Stage buttons.
  m.stageButtons = [];
  const names = ['1 · PIER', '2 · FOUNDRY', '3 · CAVERN'];
  names.forEach((label, i) => {
    const x = 390 + i * 170;
    const sel = m.stageIndex === i;
    ctx.fillStyle = sel ? '#3bc9db' : 'rgba(255,255,255,0.12)';
    rr(ctx, x, 610, 160, 34, 8); ctx.fill();
    ctx.fillStyle = sel ? '#111' : '#fff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(label, x + 80, 632);
    m.stageButtons.push({ x, y: 610, w: 160, h: 34, stage: i });
  });
  ctx.fillStyle = '#adb5bd';
  ctx.font = '14px monospace';
  ctx.fillText('Click a mode and a stage, then press ENTER or click START — H shows the move list', 640, 706);
  m.startButton = { x: 560, y: 652, w: 160, h: 26 };
  ctx.fillStyle = '#51cf66';
  rr(ctx, 560, 652, 160, 26, 6); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('▶ START', 640, 670);
  ctx.restore();
}

function drawFighterCard(ctx, f, cx, y) {
  ctx.save();
  ctx.translate(cx, y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, -150, -20, 300, 200, 12); ctx.fill();
  ctx.strokeStyle = f.def.accent;
  ctx.lineWidth = 2;
  rr(ctx, -150, -20, 300, 200, 12); ctx.stroke();
  // Pose the fighter standing on the card, facing the VS in the middle.
  const saved = { x: f.x, y: f.y, facing: f.facing, state: f.state };
  f.x = 0; f.y = 120; f.facing = f.def.id === 'kara' ? 1 : -1; f.state = 'idle';
  drawFighter(ctx, f);
  Object.assign(f, saved);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(f.def.name, cx, y + 146);
  ctx.fillStyle = f.def.accent;
  ctx.font = '14px monospace';
  ctx.fillText(f.def.title, cx, y + 168);
  ctx.restore();
}

export function drawMoveList(ctx, m) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.82)';
  ctx.fillRect(180, 90, 920, 540);
  ctx.strokeStyle = '#ffd43b';
  ctx.lineWidth = 2;
  ctx.strokeRect(180, 90, 920, 540);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('MOVE LIST — 8 MOVES EACH', 640, 136);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#fff';
  const rows = [
    ['Move', 'P1 (Kara)', 'P2 (Selin)', 'Range / Damage'],
    ['Jab', 'F', ',', 'short · 5'],
    ['Heavy Swing', 'G', '.', 'long · 11'],
    ['Sky Launcher (W + G / Up + .)', 'W+G', 'Up+.', 'anti-air · 10'],
    ['Low Sweep (S + G / Down + .)', 'S+G', 'Down+.', 'knockdown · 8'],
    ['Bolt / Wave (projectile)', 'H', '/', 'full screen · 8'],
    ['Cyclone Spin (50 meter)', 'J', "'", 'multi-hit · 12'],
    ['Rush Strike (lunge)', 'K', ';', 'long · 9'],
    ['Dive Kick (in the air)', 'F in air', ', in air', 'air · 8'],
    ['Block (hold)', 'S', 'Down', 'chip 1 only'],
    ['Dash / Jump', 'A D / W', '← → / ↑', '—'],
  ];
  let y = 168;
  for (const [a, b, c, d] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd43b';
    ctx.fillText(a, 210, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(b, 560, y);
    ctx.fillText(c, 700, y);
    ctx.fillStyle = '#adb5bd';
    ctx.fillText(d, 880, y);
    y += 30;
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ced4da';
  ctx.font = '15px monospace';
  ctx.fillText('P pause · M mute · R rematch after a round · H closes this list', 640, 600);
  ctx.restore();
}

export function drawMatchEnd(ctx, m) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const w = m.winner;
  ctx.fillStyle = w.def.accent;
  ctx.font = 'bold 72px monospace';
  ctx.fillText(`${w.def.short.toUpperCase()} WINS`, 640, 260);
  ctx.fillStyle = '#fff';
  ctx.font = '24px monospace';
  ctx.fillText(`${w.def.name} takes the duel ${w.wins}–${m.loser.wins} at the ${m.stage.name}`, 640, 310);
  ctx.font = '18px monospace';
  ctx.fillStyle = '#ced4da';
  ctx.fillText(`Rounds: ${m.roundHistory.map((r) => r).join('  ·  ')}`, 640, 350);
  ctx.fillStyle = '#51cf66';
  rr(ctx, 520, 400, 240, 46, 8); ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('REMATCH (R)', 640, 430);
  m.rematchButton = { x: 520, y: 400, w: 240, h: 46 };
  ctx.fillStyle = '#adb5bd';
  ctx.font = '15px monospace';
  ctx.fillText('Press R or click REMATCH — Esc returns to the menu', 640, 480);
  ctx.restore();
}
