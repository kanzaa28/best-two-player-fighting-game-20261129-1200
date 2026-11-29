// fighter.js — one fighter: physics, the attack state machine, hitboxes,
// blocking, knockback, meter, and the projectiles a fighter throws.
// A fighter is a plain state object; every frame the match calls stepFighter.

import { ARENA, FLOOR_Y, GRAVITY, MAX_HP, MOVE_DEFS } from './config.js';
import { sfx } from './audio.js';

export const BODY_W = 56;
export const BODY_H = 108;

export function makeFighter(def, x, facing) {
  return {
    def, x, y: FLOOR_Y, vx: 0, vy: 0, facing, // facing: 1 right, -1 left
    hp: MAX_HP, meter: 0, state: 'idle', // idle|walk|jump|attack|block|hit|down|ko
    stateT: 0, attack: null, attackT: 0, hasHit: false, multiHits: 0,
    blocking: false, onGround: true, wins: 0,
    combo: 0, comboT: 0, airAttack: false,
    flash: 0, walkPhase: 0, koT: 0, downT: 0,
  };
}

export function fighterRect(f) {
  const crouch = f.state === 'block' || (f.attack && f.attack.id === 'sweep');
  const h = crouch ? BODY_H * 0.72 : BODY_H;
  return { x: f.x - BODY_W / 2, y: f.y - h, w: BODY_W, h };
}

function startAttack(f, id, inAir) {
  const def = MOVE_DEFS[id];
  if (id === 'spin' && f.meter < def.cost) { sfx.denied(); return false; }
  if (id === 'spin') f.meter -= def.cost;
  f.attack = { id, ...def };
  f.attackT = 0;
  f.hasHit = false;
  f.multiHits = 0;
  f.state = 'attack';
  f.stateT = 0;
  if (id === 'dashAttack') f.vx = f.facing * def.lunge;
  if (id === 'jumpKick') { f.airAttack = true; }
  if (id === 'projectile') sfx.projectile();
  else if (id === 'spin') sfx.spin();
  else if (id === 'heavy' || id === 'launcher') sfx.heavy();
  else if (id === 'sweep') sfx.sweep();
  else if (id === 'dashAttack') sfx.dash();
  else sfx.jab();
  return true;
}

/** Try to start an attack from intent; returns true when one began. */
export function tryAttack(f, intent) {
  if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'jump' && f.state !== 'block') return false;
  const inAir = !f.onGround;
  if (inAir) {
    if (intent.light || intent.heavy) return startAttack(f, 'jumpKick', true);
    return false;
  }
  if (intent.spin) return startAttack(f, 'spin', false);
  if (intent.dash) return startAttack(f, 'dashAttack', false);
  if (intent.special) return startAttack(f, 'projectile', false);
  if (intent.heavy && intent.up) return startAttack(f, 'launcher', false);
  if (intent.heavy && intent.down) return startAttack(f, 'sweep', false);
  if (intent.heavy) return startAttack(f, 'heavy', false);
  if (intent.light) return startAttack(f, 'jab', false);
  return false;
}

function attackHitbox(f) {
  const a = f.attack;
  if (!a || a.id === 'projectile') return null;
  const t = f.attackT;
  if (t < a.startup || t >= a.startup + a.active) return null;
  const reach = a.range;
  const hx = f.facing === 1 ? f.x + BODY_W / 2 - 6 : f.x - BODY_W / 2 + 6 - reach;
  const hy = a.id === 'sweep' ? f.y - 46 : f.y - a.height;
  return { x: hx, y: hy, w: reach, h: a.height };
}

/**
 * Step one fighter one frame. `foe` is the other fighter (for facing + hits),
 * `stage` gives hazards, `events` collects {type, ...} for the match to score
 * (hit, block, ko, projectile, spark, damageNumber).
 */
export function stepFighter(f, foe, intent, stage, events, dt) {
  f.stateT += 1;
  if (f.flash > 0) f.flash -= 1;
  if (f.comboT > 0) { f.comboT -= 1; if (f.comboT === 0) f.combo = 0; }
  if (f.state === 'ko') { f.koT += 1; return; }

  // Face the foe whenever free to act.
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  // --- hit / down recovery ---
  if (f.state === 'hit') {
    if (f.stateT >= 14) { f.state = 'idle'; f.stateT = 0; }
  } else if (f.state === 'down') {
    if (f.stateT >= 30) { f.state = 'idle'; f.stateT = 0; }
  }

  // --- blocking: hold block key, on the ground, not mid-attack ---
  const wantBlock = intent.block && f.onGround && (f.state === 'idle' || f.state === 'walk' || f.state === 'block');
  if (wantBlock && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'down') {
    if (f.state !== 'block') { f.state = 'block'; f.stateT = 0; }
    f.blocking = true;
  } else if (f.state === 'block') {
    f.state = 'idle'; f.stateT = 0; f.blocking = false;
  }

  // --- attacks ---
  if (f.state === 'idle' || f.state === 'walk' || f.state === 'block' || f.state === 'jump') {
    tryAttack(f, intent);
  }
  if (f.state === 'attack' && f.attack) {
    const a = f.attack;
    f.attackT += 1;
    // Projectile spawns at the end of startup.
    if (a.id === 'projectile' && f.attackT === a.startup + 1 && !f.hasHit) {
      f.hasHit = true;
      events.push({ type: 'projectile', from: f });
    }
    // Spin re-hits: up to `multi` separate hits across its active window.
    if (a.multi && f.attackT >= a.startup && f.attackT < a.startup + a.active) {
      if (f.attackT % 3 === 0) f.hasHit = false;
    }
    if (f.attackT >= a.startup + a.active + a.recovery) {
      f.attack = null; f.airAttack = false;
      f.state = f.onGround ? 'idle' : 'jump'; f.stateT = 0;
    }
  }

  // --- movement (not while attacking, hit, or down) ---
  const free = f.state === 'idle' || f.state === 'walk' || f.state === 'jump' || f.state === 'block';
  if (free) {
    let speed = f.def.speed;
    if (stage.hazard === 'water' && f.x > 480 && f.x < 800 && f.onGround) speed *= 0.6;
    if (intent.left && !intent.right) { f.vx = -speed; if (f.onGround && f.state !== 'block') { f.state = 'walk'; f.walkPhase += 0.25; } }
    else if (intent.right && !intent.left) { f.vx = speed; if (f.onGround && f.state !== 'block') { f.state = 'walk'; f.walkPhase += 0.25; } }
    else { f.vx *= 0.7; if (f.onGround && f.state === 'walk') { f.state = 'idle'; f.stateT = 0; } }
    if (intent.jump && f.onGround && f.state !== 'block') {
      f.vy = f.def.jump; f.onGround = false; f.state = 'jump'; f.stateT = 0; sfx.jump();
    }
  }
  if (f.state === 'attack' && f.attack && f.attack.id === 'dashAttack') {
    // lunge velocity set at attack start, decays on its own
    f.vx *= 0.92;
  } else if (f.state === 'attack') {
    f.vx *= 0.6;
  }

  // --- gravity + ground + arena walls ---
  f.vy += GRAVITY;
  f.x += f.vx;
  f.y += f.vy;
  // Cavern shelf: stand on the floating platform.
  if (stage.id === 'cavern' && f.vy >= 0 && f.y >= 430 && f.y <= 470 && f.x > 520 && f.x < 760 && f.prevY <= 430) {
    f.y = 430; f.vy = 0; f.onGround = true;
    if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
  }
  if (f.y >= FLOOR_Y) { f.y = FLOOR_Y; f.vy = 0; f.onGround = true; if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; f.airAttack = false; } }
  else if (f.y < FLOOR_Y - 2) { f.onGround = false; }
  f.prevY = f.y;
  if (f.x < ARENA.left) { f.x = ARENA.left; f.vx = 0; }
  if (f.x > ARENA.right) { f.x = ARENA.right; f.vx = 0; }

  // --- melee hit resolution (once per swing, or per spin tick) ---
  const box = attackHitbox(f);
  if (box && foe.state !== 'ko') {
    const fb = fighterRect(foe);
    const overlap = box.x < fb.x + fb.w && box.x + box.w > fb.x && box.y < fb.y + fb.h && box.y + box.h > fb.y;
    if (overlap && !f.hasHit) {
      f.hasHit = true;
      if (f.attack.multi) f.multiHits += 1;
      applyHit(f, foe, f.attack, events);
    }
  }
  // Air dive-kick: active while falling.
  if (f.airAttack && !f.onGround && foe.state !== 'ko') {
    const fb = fighterRect(foe);
    const overlap = Math.abs(f.x - foe.x) < 70 && f.y > fb.y - 20 && f.y < fb.y + fb.h;
    if (overlap && !f.hasHit) { f.hasHit = true; applyHit(f, foe, MOVE_DEFS.jumpKick, events); }
  }
}

/** Resolve one landed hit: damage, chip on block, knockback, meter, combo. */
export function applyHit(attacker, defender, move, events) {
  const blocked = defender.blocking && defender.state === 'block'
    && Math.sign(defender.facing) === Math.sign(attacker.x - defender.x || attacker.facing);
  const chip = blocked ? Math.max(1, Math.round(move.damage * 0.1)) : 0;
  const dmg = blocked ? chip : move.damage;
  defender.hp = Math.max(0, defender.hp - dmg);
  attacker.meter = Math.min(100, attacker.meter + move.meter);
  defender.meter = Math.min(100, defender.meter + Math.round(move.damage * 0.4));
  attacker.combo += 1;
  attacker.comboT = 72;
  const kb = blocked ? move.knockback * 0.3 : move.knockback;
  defender.vx = (defender.x >= attacker.x ? 1 : -1) * kb * (blocked ? 1 : 1.6);
  if (move.launch && !blocked) defender.vy = move.launch;
  if (move.knockdown && !blocked) { defender.state = 'down'; defender.stateT = 0; }
  else if (!blocked) { defender.state = 'hit'; defender.stateT = 0; }
  defender.flash = 6;
  events.push({
    type: blocked ? 'block' : 'hit', attacker, defender, damage: dmg,
    x: defender.x, y: defender.y - 70, combo: attacker.combo,
    hitstop: blocked ? 2 : (move.damage >= 10 ? 5 : 3),
  });
  if (blocked) sfx.block(); else sfx.hit();
  if (defender.hp <= 0 && defender.state !== 'ko') {
    defender.state = 'ko'; defender.koT = 0; defender.hp = 0;
    events.push({ type: 'ko', winner: attacker, loser: defender });
  }
}
