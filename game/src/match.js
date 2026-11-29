// match.js — the match itself: menu, countdown, rounds, the 60-second clock,
// best of 3, K.O. and time-up, rematch, the CPU duelist, and training mode.
// It owns the fighters, the stage, projectiles, particles, damage numbers.

import { FIGHTERS, ROUNDS_TO_WIN, ROUND_TIME, STAGES } from './config.js';
import { makeFighter, stepFighter } from './fighter.js';
import { makeStageState, spawnProjectile, stepProjectiles, stepStage } from './stage.js';
import { input, menuPressed, readFighterInput } from './input.js';
import { sfx, startMusic, stopMusic, toggleMute } from './audio.js';
import { SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_MENU, SCREEN_ROUND_END } from './render.js';

export function makeMatch() {
  const p1 = makeFighter(FIGHTERS.kara, 420, 1);
  const p2 = makeFighter(FIGHTERS.selin, 860, -1);
  return {
    screen: SCREEN_MENU,
    mode: 'versus',
    stageIndex: 0,
    stage: STAGES[0],
    stageState: makeStageState(STAGES[0]),
    p1, p2,
    round: 1, timer: ROUND_TIME,
    banner: null, bannerT: 0,
    hazardBanner: null,
    projectiles: [], particles: [], damageNumbers: [],
    hitstop: 0, shake: 0,
    roundHistory: [],
    winner: null, loser: null,
    showMoves: false, paused: false,
    countdownT: 0, roundEndT: 0,
    menuButtons: [], stageButtons: [], startButton: null, rematchButton: null,
    cpuT: 0, cpuPlan: null,
    testLog: [],
  };
}

function resetRound(m) {
  m.p1.hp = 100; m.p2.hp = 100;
  m.p1.meter = Math.min(100, m.p1.meter * 0.5);
  m.p2.meter = Math.min(100, m.p2.meter * 0.5);
  m.p1.x = 420; m.p2.x = 860;
  m.p1.y = 620; m.p2.y = 620;
  m.p1.vx = 0; m.p2.vx = 0; m.p1.vy = 0; m.p2.vy = 0;
  m.p1.facing = 1; m.p2.facing = -1;
  for (const f of [m.p1, m.p2]) {
    f.state = 'idle'; f.stateT = 0; f.attack = null; f.combo = 0; f.comboT = 0; f.flash = 0;
  }
  m.projectiles = [];
  m.particles = [];
  m.damageNumbers = [];
  m.timer = ROUND_TIME;
  m.countdownT = 150; // ~2.5s: ROUND n … FIGHT!
  m.screen = SCREEN_FIGHT;
  m.banner = `ROUND ${m.round}`;
  m.bannerT = 90;
  m.hazardBanner = m.stage.hazardText;
  sfx.roundStart();
}

export function startMatch(m) {
  m.p1.wins = 0; m.p2.wins = 0;
  m.round = 1;
  m.roundHistory = [];
  m.winner = null; m.loser = null;
  m.stage = STAGES[m.stageIndex];
  m.stageState = makeStageState(m.stage);
  resetRound(m);
  startMusic('fight');
}

function endRound(m, winner, loser, how) {
  winner.wins += 1;
  const label = how === 'time'
    ? `${winner.def.short} ${winner.hp}–${loser.hp} on time`
    : `${winner.def.short} K.O.`;
  m.roundHistory.push(`R${m.round}: ${label}`);
  m.banner = how === 'time' ? 'TIME UP' : 'K.O.!';
  m.bannerT = 150;
  m.screen = SCREEN_ROUND_END;
  m.roundEndT = 0;
  sfx.ko();
  if (winner.wins >= ROUNDS_TO_WIN) {
    m.winner = winner; m.loser = loser;
    m.screen = SCREEN_MATCH_END;
    stopMusic();
    startMusic('menu');
  }
}

function spawnSparks(m, x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
    const sp = 2 + Math.random() * 5;
    m.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 14 + (i % 8), max: 22, color });
  }
}

function handleEvents(m, events) {
  for (const e of events) {
    if (e.type === 'hit') {
      m.hitstop = Math.max(m.hitstop, e.hitstop);
      m.shake = 5;
      spawnSparks(m, e.x, e.y, '#ffd43b', 10);
      m.damageNumbers.push({ x: e.x + (Math.random() * 20 - 10), y: e.y - 10, text: `-${e.damage}`, color: '#ffd43b', life: 40, big: e.damage >= 10 });
      if (e.combo >= 2) m.damageNumbers.push({ x: e.x, y: e.y - 44, text: `${e.combo} HITS`, color: '#ff922b', life: 40, big: true });
    } else if (e.type === 'block') {
      m.hitstop = Math.max(m.hitstop, e.hitstop);
      spawnSparks(m, e.x, e.y, '#99e9f2', 5);
      m.damageNumbers.push({ x: e.x, y: e.y - 10, text: 'BLOCK', color: '#99e9f2', life: 30, big: false });
    } else if (e.type === 'projectile') {
      spawnProjectile(e.from, m.projectiles);
    } else if (e.type === 'ko') {
      spawnSparks(m, e.loser.x, e.loser.y - 60, '#ff6b6b', 22);
      m.shake = 10;
    } else if (e.type === 'hazard') {
      m.damageNumbers.push({ x: e.x, y: e.y, text: e.label, color: '#ff6b35', life: 40, big: false });
      sfx.hazard();
    } else if (e.type === 'gust') {
      m.hazardBanner = 'WIND GUST — hold your ground!';
      setTimeout(() => { m.hazardBanner = m.stage.hazardText; }, 2000);
    }
  }
}

/** CPU duelist: reads range, approaches, attacks, blocks, jumps, fires. */
function cpuIntent(m) {
  const me = m.p2;
  const foe = m.p1;
  const dist = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  m.cpuT -= 1;
  if (m.cpuT <= 0) {
    m.cpuT = 24 + Math.floor(Math.random() * 30);
    const roll = Math.random();
    if (dist > 320 && roll < 0.35) m.cpuPlan = 'projectile';
    else if (dist > 130) m.cpuPlan = 'approach';
    else if (roll < 0.45) m.cpuPlan = 'attack';
    else if (roll < 0.6) m.cpuPlan = 'block';
    else if (roll < 0.7) m.cpuPlan = 'jump';
    else if (me.meter >= 50 && roll < 0.8) m.cpuPlan = 'spin';
    else m.cpuPlan = 'attack';
  }
  const plan = m.cpuPlan;
  const intent = {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false, spin: false, dash: false,
    down: false, up: false,
  };
  if (plan === 'approach') { if (dir === 1) intent.right = true; else intent.left = true; }
  if (plan === 'attack' && dist < 110) {
    intent.light = Math.random() < 0.6;
    intent.heavy = !intent.light && Math.random() < 0.5;
    if (dist < 70 && Math.random() < 0.2) intent.dash = true;
  }
  if (plan === 'block') intent.block = true;
  if (plan === 'jump') intent.jump = true;
  if (plan === 'projectile') intent.special = true;
  if (plan === 'spin') intent.spin = true;
  return intent;
}

function trainingIntent() {
  return { left: false, right: false, jump: false, block: false, light: false, heavy: false, special: false, spin: false, dash: false, down: false, up: false };
}

function inside(b, x, y) { return b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h; }

/** One frame of the whole match. Called from the main loop. */
export function stepMatch(m) {
  // Global keys.
  if (menuPressed('KeyM')) toggleMute();
  if (m.showMoves) {
    if (menuPressed('KeyH') || menuPressed('Escape')) m.showMoves = false;
    return;
  }
  if (menuPressed('KeyH')) { m.showMoves = true; return; }

  // Mouse clicks on menu / victory buttons.
  while (input.clicks.length > 0) {
    const c = input.clicks.shift();
    if (m.screen === SCREEN_MENU) {
      for (const b of m.menuButtons) if (inside(b, c.x, c.y)) { m.mode = b.mode; sfx.select(); }
      for (const b of m.stageButtons) if (inside(b, c.x, c.y)) { m.stageIndex = b.stage; sfx.select(); }
      if (inside(m.startButton, c.x, c.y)) startMatch(m);
    } else if (m.screen === SCREEN_MATCH_END) {
      if (inside(m.rematchButton, c.x, c.y)) startMatch(m);
    }
  }

  if (m.screen === SCREEN_MENU) {
    if (menuPressed('Digit1')) { m.mode = 'versus'; sfx.select(); }
    if (menuPressed('Digit2')) { m.mode = 'cpu'; sfx.select(); }
    if (menuPressed('Digit3')) { m.mode = 'training'; sfx.select(); }
    if (menuPressed('Enter') || menuPressed('Space')) startMatch(m);
    // Idle fighters pose on the menu.
    m.p1.stateT += 1; m.p2.stateT += 1;
    return;
  }

  if (m.screen === SCREEN_MATCH_END) {
    if (menuPressed('KeyR')) startMatch(m);
    if (menuPressed('Escape')) { m.screen = SCREEN_MENU; startMusic('menu'); }
    return;
  }

  if (m.paused) {
    if (menuPressed('KeyP') || menuPressed('Escape')) m.paused = false;
    return;
  }
  if (menuPressed('KeyP')) { m.paused = true; return; }

  // Countdown: ROUND n … FIGHT!
  if (m.countdownT > 0) {
    m.countdownT -= 1;
    if (m.countdownT === 60) { m.banner = 'FIGHT!'; m.bannerT = 50; sfx.countdown(); }
    if (m.bannerT > 0) m.bannerT -= 1;
    return;
  }
  if (m.bannerT > 0) m.bannerT -= 1;

  // Round-end pause, then next round or match end.
  if (m.screen === SCREEN_ROUND_END) {
    m.roundEndT += 1;
    if (m.roundEndT > 120) {
      if (m.winner) { m.screen = SCREEN_MATCH_END; return; }
      m.round += 1;
      resetRound(m);
    }
    return;
  }

  // Hit-stop freezes the sim for a few frames.
  if (m.hitstop > 0) { m.hitstop -= 1; return; }

  // Timer (training mode has none).
  if (m.mode !== 'training') {
    m.timer -= 1 / 60;
    if (m.timer <= 0) {
      m.timer = 0;
      const winner = m.p1.hp === m.p2.hp ? (m.p1.x < m.p2.x ? m.p1 : m.p2) : (m.p1.hp > m.p2.hp ? m.p1 : m.p2);
      const loser = winner === m.p1 ? m.p2 : m.p1;
      endRound(m, winner, loser, 'time');
      return;
    }
  }

  // Training: the dummy never dies, damage numbers stay on.
  if (m.mode === 'training') {
    m.p2.hp = Math.max(m.p2.hp, 1);
    m.timer = ROUND_TIME;
  }

  const events = [];
  const intent1 = readFighterInput('p1');
  const intent2 = m.mode === 'cpu' ? cpuIntent(m) : (m.mode === 'training' ? trainingIntent() : readFighterInput('p2'));
  stepFighter(m.p1, m.p2, intent1, m.stage, events, 1 / 60);
  stepFighter(m.p2, m.p1, intent2, m.stage, events, 1 / 60);
  stepStage(m.stageState, [m.p1, m.p2], events);
  stepProjectiles(m.projectiles, (f) => (f === m.p1 ? m.p2 : m.p1), events);
  handleEvents(m, events);

  // A K.O. inside the events ends the round.
  const ko = events.find((e) => e.type === 'ko');
  if (ko) {
    const winner = ko.winner;
    const loser = winner === m.p1 ? m.p2 : m.p1;
    endRound(m, winner, loser, 'ko');
    return;
  }

  // Particles + damage numbers drift and fade.
  for (let i = m.particles.length - 1; i >= 0; i -= 1) {
    const p = m.particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.2; p.life -= 1;
    if (p.life <= 0) m.particles.splice(i, 1);
  }
  for (let i = m.damageNumbers.length - 1; i >= 0; i -= 1) {
    const d = m.damageNumbers[i];
    d.y -= 1; d.life -= 1;
    if (d.life <= 0) m.damageNumbers.splice(i, 1);
  }
  if (m.shake > 0) m.shake -= 1;
}
