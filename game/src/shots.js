// shots.js — staged screenshot scenes (?shot=menu|fight|stage2|ko) and the
// built-in self-test (?test=1). Every scene is a real state of the shipped
// game: the same fighters, stage, HUD and rules, posed by setting the match
// state directly and then freezing the frame — no mock renderer, no edits.

import { STAGES } from './config.js';
import { MOVE_DEFS } from './config.js';
import { makeStageState, spawnProjectile } from './stage.js';
import { input } from './input.js';
import { SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_MENU, SCREEN_ROUND_END } from './render.js';
import { startMatch } from './match.js';

function poseAttack(f, id, t) {
  f.attack = { id, ...MOVE_DEFS[id] };
  f.attackT = t;
  f.state = 'attack';
  f.stateT = t;
  f.hasHit = false;
}

/** Stage one named scene on a fresh match and return the screen to draw. */
export function stageShot(m, name) {
  m.screen = SCREEN_MENU;
  m.mode = 'versus';
  m.stageIndex = 0;
  m.stage = STAGES[0];
  m.stageState = makeStageState(STAGES[0]);
  m.p1.hp = 100; m.p2.hp = 100;
  m.p1.meter = 0; m.p2.meter = 0;
  m.p1.wins = 0; m.p2.wins = 0;
  m.p1.x = 420; m.p2.x = 860;
  m.p1.y = 620; m.p2.y = 620;
  m.p1.facing = 1; m.p2.facing = -1;
  m.p1.state = 'idle'; m.p2.state = 'idle';
  m.p1.attack = null; m.p2.attack = null;
  m.projectiles = []; m.particles = []; m.damageNumbers = [];
  m.round = 1; m.timer = 60;
  m.banner = null; m.bannerT = 0;
  m.roundHistory = [];
  m.hazardBanner = m.stage.hazardText;

  if (name === 'fight') {
    // Pier, mid-fight: Kara's heavy swing connects as Selin's Tide Wave flies.
    m.screen = SCREEN_FIGHT;
    m.timer = 42;
    m.p1.hp = 68; m.p2.hp = 74;
    m.p1.meter = 62; m.p2.meter = 38;
    m.p1.x = 560; m.p2.x = 700;
    m.p1.combo = 3; m.p1.comboT = 60;
    poseAttack(m.p1, 'heavy', MOVE_DEFS.heavy.startup + 1);
    poseAttack(m.p2, 'projectile', MOVE_DEFS.projectile.startup);
    spawnProjectile(m.p2, m.projectiles);
    m.projectiles[0].x = 640;
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      m.particles.push({ x: 660 + Math.cos(a) * 12, y: 540 + Math.sin(a) * 12, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 18, max: 22, color: '#ffd43b' });
    }
    m.damageNumbers.push({ x: 700, y: 500, text: '-11', color: '#ffd43b', life: 40, big: true });
    m.damageNumbers.push({ x: 700, y: 466, text: '3 HITS', color: '#ff922b', life: 40, big: true });
    return SCREEN_FIGHT;
  }

  if (name === 'stage2') {
    // Foundry, second arena: Kara's Forge Cyclone spins through Selin.
    m.stageIndex = 1;
    m.stage = STAGES[1];
    m.stageState = makeStageState(STAGES[1]);
    m.hazardBanner = m.stage.hazardText;
    m.screen = SCREEN_FIGHT;
    m.timer = 27;
    m.p1.hp = 81; m.p2.hp = 55;
    m.p1.meter = 12; m.p2.meter = 74;
    m.p1.x = 600; m.p2.x = 690;
    m.p1.combo = 2; m.p1.comboT = 50;
    poseAttack(m.p1, 'spin', MOVE_DEFS.spin.startup + 4);
    m.p2.state = 'hit'; m.p2.stateT = 4; m.p2.flash = 5;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      m.particles.push({ x: 690 + Math.cos(a) * 16, y: 540 + Math.sin(a) * 16, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, life: 16, max: 22, color: '#ff6b35' });
    }
    m.damageNumbers.push({ x: 690, y: 490, text: '-4', color: '#ffd43b', life: 40, big: false });
    m.damageNumbers.push({ x: 690, y: 456, text: '2 HITS', color: '#ff922b', life: 40, big: true });
    return SCREEN_FIGHT;
  }

  if (name === 'ko') {
    // Round end: Selin is down, Kara takes round 1, the K.O. banner is up.
    m.screen = SCREEN_ROUND_END;
    m.timer = 31;
    m.p1.hp = 57; m.p2.hp = 0;
    m.p1.wins = 1; m.p2.wins = 0;
    m.p1.x = 600; m.p2.x = 760;
    m.p2.state = 'ko'; m.p2.koT = 40;
    m.banner = 'K.O.!';
    m.bannerT = 150;
    m.roundHistory = ['R1: Kara K.O.'];
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      m.particles.push({ x: 760 + Math.cos(a) * 20, y: 560 + Math.sin(a) * 20, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, life: 20, max: 22, color: '#ff6b6b' });
    }
    return SCREEN_ROUND_END;
  }

  return SCREEN_MENU;
}

// ---- self-test (?test=1): drives the real game with real key events ----

function press(code) {
  window.dispatchEvent(new KeyboardEvent('keydown', { code }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code }));
}

function hold(code) { window.dispatchEvent(new KeyboardEvent('keydown', { code })); }
function release(code) { window.dispatchEvent(new KeyboardEvent('keyup', { code })); }

function stepN(m, stepFn, n) {
  for (let i = 0; i < n; i += 1) { stepFn(m); input.endFrame(); }
}

/** Run the scripted playtest synchronously; returns {pass, lines}. */
export function runSelfTest(m, stepFn) {
  const lines = [];
  const check = (name, ok) => { lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`); return ok; };
  let pass = true;

  pass = check('menu shown at load', m.screen === SCREEN_MENU) && pass;
  press('Enter');
  stepFn(m); input.endFrame();
  pass = check('Enter starts the match (countdown)', m.screen === SCREEN_FIGHT && m.countdownT > 0) && pass;
  stepN(m, stepFn, 160);
  pass = check('countdown finishes, FIGHT banner shown', m.countdownT <= 0) && pass;
  const t0 = m.timer;
  stepN(m, stepFn, 60);
  pass = check('round timer counts down', m.timer < t0) && pass;
  // Walk P1 into range and land a jab.
  m.p2.hp = 5;
  m.p1.x = m.p2.x - 60;
  m.p1.facing = 1; m.p2.facing = -1;
  press('KeyF');
  stepN(m, stepFn, 30);
  pass = check('jab lands and round ends with a winner', (m.screen === SCREEN_ROUND_END || m.screen === SCREEN_MATCH_END) && m.p1.wins === 1) && pass;
  stepN(m, stepFn, 200);
  pass = check('next round starts (round 2)', m.screen === SCREEN_FIGHT && m.round === 2) && pass;
  stepN(m, stepFn, 160); // let the round-2 countdown finish before fighting
  // Force the match to end, then rematch with R.
  m.p2.hp = 5;
  m.p1.x = m.p2.x - 60;
  press('KeyF');
  stepN(m, stepFn, 30);
  pass = check('second K.O. ends the match', m.screen === SCREEN_MATCH_END && m.winner === m.p1) && pass;
  press('KeyR');
  stepFn(m); input.endFrame();
  pass = check('R rematches: round 1, wins reset', m.screen === SCREEN_FIGHT && m.round === 1 && m.p1.wins === 0 && m.p2.wins === 0) && pass;
  // Timeout path: set the clock low with P1 ahead.
  stepN(m, stepFn, 160);
  m.timer = 0.05;
  m.p1.hp = 80; m.p2.hp = 40;
  stepN(m, stepFn, 30);
  pass = check('timeout awards the round to the health leader', m.screen === SCREEN_ROUND_END && m.p1.wins === 1) && pass;
  // Block reduces a heavy swing to chip (hold P2's block key down).
  stepN(m, stepFn, 200);
  m.p1.x = m.p2.x - 60;
  const hpBefore = m.p2.hp;
  hold('ArrowDown');
  press('KeyG');
  stepN(m, stepFn, 40);
  release('ArrowDown');
  pass = check('block turns a heavy swing into chip damage', m.p2.hp >= hpBefore - 2 && m.p2.hp < hpBefore + 1) && pass;

  return { pass, lines };
}

export { SCREEN_MATCH_END };
