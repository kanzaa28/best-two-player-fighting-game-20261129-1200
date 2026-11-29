# EMBER & TIDE — Forge Duel at the Broken Lighthouse — build notes

Entry for `best-two-player-fighting-game-20261129-1200` ("Make the best two-player
fighting game", $100, 50 paid places, closes 30 Nov 2026 20:00 WITA).
Package root (this directory) is the GitHub repo root. BUILD ONLY — not
bundled, not submitted, nothing signed.

## What was built

An original two-player fighting game, static files under `game/`, no build
step, no network requests, all sound synthesised live with WebAudio, all art
drawn on canvas (no copied assets, names, or characters).

**The duel:** Kara Emberforge, ember-smith of the last forge (hammer, orange),
vs Selin Tidewarden, tide-duelist of the drowned court (trident, teal). They
fight for the lighthouse that never lit again — a named protagonist, a named
rival, and a 60-second clock on every round.

**Moves — 8 attacks per fighter + block + dash + jump (10 each):**
jab, heavy swing, sky launcher (anti-air), low sweep (knockdown), ranged
projectile (Ember Bolt / Tide Wave), meter spin (Forge Cyclone / Whirlpool
Spin, 50 meter, multi-hit), lunging rush strike, air dive kick. Each move has
its own startup / active / recovery frames, reach, damage and knockback, so
ranges genuinely differ (jab 72px … rush 112px … projectile full screen).

**Feel:** hit-stop freeze frames (3–5 by move weight), knockback, blockstun
with chip damage (1), combo counter with a 72-frame window, damage numbers,
hit sparks, screen shake on K.O., launchers that lift the foe, sweeps that
knock down.

**Modes:** Versus (2 players, one keyboard), VS CPU (an AI that reads range:
approaches, attacks, blocks, jumps, fires projectiles, spends meter), Training
(dummy stands still, no timer, damage numbers on). Mouse menu: click mode,
stage, START, REMATCH. In-game move list (H), pause (P), mute (M).

**Arenas (3, each with a real hazard, not decor):**
- Broken Lighthouse Pier — rain, a sweeping lighthouse beam, wind gusts every
  ~8s that push both fighters.
- Ember Foundry — lava pools at both edges burn 6 damage per tick; anvil and
  rising embers in the middle.
- Tide Cavern — still water in the middle slows movement; a floating stone
  shelf is safe ground you can stand on; stalactites and glowing crystals.

**Match structure:** 60-second round clock, best of 3 (first to 2 rounds),
round ends by K.O. or time-up (health leader takes it), round history line on
the victory screen, rematch with R, return to menu with Esc.

**Files** (`game/` = 10 files):
- `game/index.html` — shell, canvas, inline data: favicon (no external refs)
- `game/src/config.js` — fighters, move tables, arenas, controls
- `game/src/fighter.js` — physics, attack state machine, hitboxes, blocking, meter, combos
- `game/src/stage.js` — arenas, hazards, projectiles
- `game/src/match.js` — menu, countdown, rounds, timer, CPU AI, training
- `game/src/render.js` — canvas fighters, HUD, sparks, damage numbers, menus
- `game/src/audio.js` — WebAudio synth SFX + music
- `game/src/input.js` — keyboard + mouse
- `game/src/shots.js` — staged `?shot=` scenes + the `?test=1` self-test
- `game/src/main.js` — bootstrap + 60fps loop
- `main.ts` — entrypoint: copies game/ + screenshots/ to /output, writes
  dossier.json via vendored `vendor/makefun-game.ts` (kit copy, unchanged;
  sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- `LICENSE` — MIT (kit starter text).

## How to run it

`python3 -m http.server --directory game 8080`, open http://localhost:8080.
`?shot=menu|fight|stage2|ko` freezes one staged frame; `?test=1` runs the
scripted play-test and prints PASS/FAIL into the page.

## Measured verification (headless Chromium, Playwright build)

- **Self-test `?test=1`: 10/10 PASS** — menu shown; Enter starts the match;
  countdown finishes; timer counts down; jab lands and the round ends with a
  winner; round 2 starts; second K.O. ends the match; R rematches with wins
  reset; timeout awards the round to the health leader; block turns a heavy
  swing (11) into chip damage (1). Title reads TEST PASS.
- **Console errors: 0** across all four screenshot loads and the play-test.
- **Network requests: 0 external** — the only requests are same-origin local
  files (index.html + 9 src modules); no http(s) URL anywhere in the game.
- **Screenshots (1280×720, real renders via CDP):**
  - `1-menu.png` — title + both fighter cards + mode/stage select + START
  - `2-fight.png` — pier mid-fight, health bars 68/74, timer 42, heavy swing
    connecting, Tide Wave in flight, "-11" + "3 HITS" damage numbers
  - `3-stage2.png` — foundry, Forge Cyclone spin, lava pools at both edges,
    timer 27, "-4" + "2 HITS"
  - `4-ko.png` — K.O.! banner, "R1: Kara K.O.", Selin down, Kara standing,
    round dot filled, timer 31
- **Kit check (main.ts, two independent runs):** see dossier sha256 below —
  both runs byte-identical (dossier.json sha256 compared).
- **Caps:** game/ 10 files, well under 993 files / 48 MiB; index.html 1,077
  bytes (cap 1 MiB); screenshots 4 files, each under 256 KiB, 1280×720.

## What's missing / known limits

- No gamepad support (keyboard + mouse only, per the bounty).
- CPU AI is a range-reading state machine, not a learned opponent; it does not
  adapt across rounds.
- Fighters are canvas-drawn stylised figures (no sprite sheets); attack poses
  are procedural arm/weapon angles.
- No online play; local versus only.
