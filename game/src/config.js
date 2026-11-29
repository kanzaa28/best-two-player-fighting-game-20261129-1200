// EMBER & TIDE — Forge Duel at the Broken Lighthouse.
// config.js: every number the game runs on — fighters, moves, stages, tuning.
// Two original fighters, 8 attacks each + block + dash + jump, 3 arenas.

export const VIEW = { width: 1280, height: 720 };
export const FLOOR_Y = 620; // ground line on every stage
export const ROUND_TIME = 60; // seconds on the round clock — the hard deadline
export const ROUNDS_TO_WIN = 2; // best of 3
export const MAX_HP = 100;
export const GRAVITY = 0.85;
export const ARENA = { left: 70, right: 1210 }; // fighters stay inside this band

// One move entry: frames at 60fps, reach in pixels, damage, knockback, meter gained.
export const MOVE_DEFS = {
  jab: { name: 'Jab', startup: 4, active: 3, recovery: 8, range: 72, damage: 5, knockback: 2.5, height: 78, meter: 7 },
  heavy: { name: 'Heavy Swing', startup: 10, active: 4, recovery: 16, range: 98, damage: 11, knockback: 6, height: 88, meter: 10 },
  launcher: { name: 'Sky Launcher', startup: 12, active: 4, recovery: 18, range: 82, damage: 10, knockback: 4, height: 100, meter: 10, launch: -10 },
  sweep: { name: 'Low Sweep', startup: 9, active: 4, recovery: 18, range: 88, damage: 8, knockback: 5, height: 46, meter: 9, knockdown: true },
  projectile: { name: 'Bolt / Wave', startup: 14, active: 1, recovery: 20, range: 0, damage: 8, knockback: 4, height: 60, meter: 8, ranged: true },
  spin: { name: 'Cyclone Spin', startup: 8, active: 10, recovery: 18, range: 84, damage: 4, knockback: 3, height: 96, meter: 0, multi: 3, cost: 50 },
  dashAttack: { name: 'Rush Strike', startup: 6, active: 6, recovery: 14, range: 112, damage: 9, knockback: 7, height: 74, meter: 9, lunge: 9 },
  jumpKick: { name: 'Dive Kick', startup: 0, active: 99, recovery: 0, range: 74, damage: 8, knockback: 5, height: 70, meter: 8, air: true },
};

export const FIGHTERS = {
  kara: {
    id: 'kara',
    name: 'KARA EMBERFORGE',
    short: 'Kara',
    title: 'Ember-Smith of the Last Forge',
    body: '#e8590c', dark: '#8a2f04', light: '#ffd43b', accent: '#ff922b',
    weapon: 'hammer', speed: 3.4, jump: -13.2, weight: 1.15,
    projectile: { name: 'Ember Bolt', color: '#ff6b35', speed: 9.5, size: 14 },
    spinName: 'Forge Cyclone',
    blurb: 'Her hammer still rings from the night the forge went cold.',
    moves: { jab: 'Hammer Tap', heavy: 'Anvil Swing', launcher: 'Updraft Slam', sweep: 'Coal Sweep', projectile: 'Ember Bolt', spin: 'Forge Cyclone', dashAttack: 'Ember Rush', jumpKick: 'Meteor Drop' },
  },
  selin: {
    id: 'selin',
    name: 'SELIN TIDEWARDEN',
    short: 'Selin',
    title: 'Tide-Duelist of the Drowned Court',
    body: '#1098ad', dark: '#075e6d', light: '#99e9f2', accent: '#3bc9db',
    weapon: 'trident', speed: 3.9, jump: -13.8, weight: 0.95,
    projectile: { name: 'Tide Wave', color: '#22b8cf', speed: 8.5, size: 16 },
    spinName: 'Whirlpool Spin',
    blurb: 'She duels for the tide that never came back for her city.',
    moves: { jab: 'Trident Flick', heavy: 'Tide Thrust', launcher: 'Geyser Kick', sweep: 'Undertow Sweep', projectile: 'Tide Wave', spin: 'Whirlpool Spin', dashAttack: 'Tide Surge', jumpKick: 'Gull Dive' },
  },
};

export const STAGES = [
  {
    id: 'pier', name: 'BROKEN LIGHTHOUSE PIER', sub: 'Rain, a sweeping beam, and a 60-second clock',
    sky: ['#0b1026', '#1b2a52'], ground: '#232a3a', groundTop: '#3a4a66',
    hazard: 'wind', hazardText: 'WIND GUSTS push both fighters',
    accent: '#ffd43b', decor: 'lighthouse',
  },
  {
    id: 'foundry', name: 'EMBER FOUNDRY', sub: 'Lava pools burn at both edges — mind your footing',
    sky: ['#1a0a06', '#3d1503'], ground: '#2b1a12', groundTop: '#59371f',
    hazard: 'lava', hazardText: 'LAVA at both edges burns 6 damage',
    accent: '#ff6b35', decor: 'foundry',
  },
  {
    id: 'cavern', name: 'TIDE CAVERN', sub: 'A floating shelf above still water — the pool slows you',
    sky: ['#04141c', '#0a2e3d'], ground: '#12262e', groundTop: '#2a4a56',
    hazard: 'water', hazardText: 'STILL WATER slows movement — the shelf is safe',
    accent: '#3bc9db', decor: 'cavern',
  },
];

export const MODES = [
  { id: 'versus', key: '1', label: 'VERSUS — 2 PLAYERS', desc: 'P1 keyboard left · P2 keyboard right · best of 3' },
  { id: 'cpu', key: '2', label: 'VS CPU — SELIN FIGHTS BACK', desc: 'P1 vs an AI duelist that reads range and blocks' },
  { id: 'training', key: '3', label: 'TRAINING — DUMMY', desc: 'Selin stands still · damage numbers on · no timer' },
];

// P1: WASD move + F/G/H/J/K attacks. P2: arrows + , . / ' ; attacks.
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH', spin: 'KeyJ', dash: 'KeyK' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash', spin: 'Quote', dash: 'Semicolon' },
};

export const MENU_KEYS = {
  start: ['Enter', 'Space'], rematch: ['KeyR'], pause: ['KeyP'], mute: ['KeyM'],
  help: ['KeyH'], back: ['Escape'], mode1: ['Digit1'], mode2: ['Digit2'], mode3: ['Digit3'],
  stage1: ['Digit1'], stage2: ['Digit2'], stage3: ['Digit3'],
};
