// main.js — bootstrap and the game loop: one canvas, one match, 60fps.
// ?shot=menu|fight|stage2|ko freezes one staged frame for screenshots.
// ?test=1 runs the scripted playtest and prints PASS/FAIL into the page.

import { VIEW } from './config.js';
import { drawStage } from './stage.js';
import { installInput, input } from './input.js';
import { ensureAudio, startMusic } from './audio.js';
import { makeMatch, stepMatch } from './match.js';
import { runSelfTest, stageShot } from './shots.js';
import {
  SCREEN_FIGHT, SCREEN_MATCH_END, SCREEN_MENU, SCREEN_ROUND_END,
  drawBanner, drawEffects, drawFighter, drawHUD, drawMatchEnd, drawMenu, drawMoveList,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const testMode = params.get('test') === '1';

const match = makeMatch();
installInput(canvas);
fitCanvas();
window.addEventListener('resize', fitCanvas);

/** Draw the current match state, whatever screen it is on. */
export function renderMatch(m) {
  ctx.save();
  if (m.shake > 0) ctx.translate((Math.random() - 0.5) * m.shake, (Math.random() - 0.5) * m.shake);
  drawStage(ctx, m.stageState);
  if (m.screen === SCREEN_MENU) {
    // The menu's fighter cards already show both fighters; no ground pair.
    drawMenu(ctx, m);
  } else {
    drawFighter(ctx, m.p1);
    drawFighter(ctx, m.p2);
    drawEffects(ctx, m);
    drawHUD(ctx, m);
    if (m.banner && m.bannerT > 0) {
      const sub = m.screen === SCREEN_ROUND_END
        ? `${m.roundHistory[m.roundHistory.length - 1] || ''} — press R for rematch`
        : (m.countdownT > 60 ? `First to ${2} rounds · ${m.stage.name}` : null);
      drawBanner(ctx, m.banner, sub);
    }
    if (m.screen === SCREEN_MATCH_END) drawMatchEnd(ctx, m);
    if (m.paused) drawBanner(ctx, 'PAUSED', 'P to resume · H for the move list');
  }
  if (m.showMoves) drawMoveList(ctx, m);
  ctx.restore();
}

function describeScreen(m) {
  if (m.screen === SCREEN_MENU) return 'Menu: Ember and Tide, pick a mode and a stage, press Enter to fight.';
  if (m.screen === SCREEN_MATCH_END) return `${m.winner ? m.winner.def.name : ''} wins the duel. Press R to rematch.`;
  return `Round ${m.round}: ${m.p1.def.short} ${Math.ceil(m.p1.hp)} health, ${m.p2.def.short} ${Math.ceil(m.p2.hp)} health, ${Math.ceil(m.timer)} seconds left.`;
}

if (shotName) {
  // Staged screenshot: pose the scene, draw one frozen frame, never step.
  stageShot(match, shotName);
  match.p1.x = shotName === 'menu' ? 420 : match.p1.x;
  match.p2.x = shotName === 'menu' ? 860 : match.p2.x;
  renderMatch(match);
  status.textContent = `Screenshot scene: ${shotName}.`;
} else if (testMode) {
  // Self-test: drive the real game with real key events, report in the DOM.
  const result = runSelfTest(match, stepMatch);
  renderMatch(match);
  const div = document.createElement('pre');
  div.id = 'test-results';
  div.textContent = result.lines.join('\n');
  document.body.appendChild(div);
  document.title = result.pass ? 'TEST PASS' : 'TEST FAIL';
  status.textContent = result.lines.join(' | ');
} else {
  startMusic('menu');
  canvas.addEventListener('pointerdown', ensureAudio, { once: true });
  window.addEventListener('keydown', ensureAudio, { once: true });
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    acc += dt;
    while (acc >= 1000 / 60) {
      stepMatch(match);
      input.endFrame();
      acc -= 1000 / 60;
    }
    renderMatch(match);
    status.textContent = describeScreen(match);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
