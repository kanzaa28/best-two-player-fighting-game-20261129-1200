// audio.js — every sound is synthesised live with WebAudio oscillators.
// No audio files, no network: hit thuds, whooshes, blocks, K.O. stings, a
// low menu drone and a fight pulse. Created lazily on the first gesture.

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

// A minor-key pulse for fights: root notes walk down as the round clock runs.
const MUSIC_NOTES = [110, 110, 130.81, 98, 110, 87.31, 98, 82.41];

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.4;
  return muted;
}

/** One oscillator blip: frequency slide, shape, length, loudness. */
function blip(freqFrom, freqTo, seconds, type, volume, delay = 0) {
  if (!ctx || !master || muted) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  } catch { /* audio is garnish, never fatal */ }
}

/** Filtered noise burst for impacts and whooshes. */
function noise(seconds, volume, filterFreq, delay = 0) {
  if (!ctx || !master || muted) return;
  try {
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch { /* audio is garnish, never fatal */ }
}

export const sfx = {
  jab() { blip(220, 140, 0.07, 'square', 0.25); noise(0.05, 0.2, 3000); },
  heavy() { blip(160, 60, 0.16, 'sawtooth', 0.4); noise(0.12, 0.35, 1200); },
  launcher() { blip(180, 520, 0.18, 'sawtooth', 0.3); },
  sweep() { noise(0.14, 0.3, 900); blip(140, 70, 0.12, 'triangle', 0.3); },
  projectile() { blip(600, 240, 0.22, 'sine', 0.3); noise(0.18, 0.15, 2400); },
  spin() { blip(300, 900, 0.25, 'sawtooth', 0.28); noise(0.2, 0.2, 4000); },
  dash() { noise(0.12, 0.25, 1800); blip(200, 420, 0.1, 'triangle', 0.18); },
  block() { blip(440, 330, 0.08, 'square', 0.18); },
  jump() { blip(280, 460, 0.1, 'sine', 0.15); },
  hit() { blip(200, 90, 0.1, 'square', 0.35); noise(0.08, 0.3, 2000); },
  ko() {
    blip(520, 520, 0.12, 'square', 0.35);
    blip(392, 392, 0.12, 'square', 0.35, 0.12);
    blip(311, 311, 0.3, 'square', 0.4, 0.24);
    noise(0.5, 0.4, 800, 0.05);
  },
  roundStart() { blip(440, 440, 0.09, 'square', 0.3); blip(660, 660, 0.14, 'square', 0.35, 0.1); },
  select() { blip(520, 780, 0.08, 'sine', 0.25); },
  denied() { blip(160, 110, 0.15, 'square', 0.25); },
  countdown() { blip(330, 330, 0.1, 'square', 0.3); },
  hazard() { noise(0.3, 0.25, 600); blip(90, 60, 0.3, 'sawtooth', 0.25); },
};

export function startMusic(mode) {
  stopMusic();
  if (!ctx) return;
  musicStep = 0;
  const beat = mode === 'menu' ? 520 : 300;
  musicTimer = window.setInterval(() => {
    if (!ctx || muted) return;
    const note = MUSIC_NOTES[musicStep % MUSIC_NOTES.length];
    blip(note, note * 0.99, 0.28, 'triangle', mode === 'menu' ? 0.08 : 0.12);
    if (musicStep % 4 === 2) blip(note * 2, note * 2, 0.16, 'sine', 0.06);
    musicStep += 1;
  }, beat);
}

export function stopMusic() {
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}
