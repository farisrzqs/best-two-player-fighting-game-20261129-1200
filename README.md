# Atap Pasar Malam — Two-Player Fighting Game

![make.fun best two-player fighting game](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)

A complete two-player fighting game in the browser: **BARA** the short, wide night-market bull trades heavy fists at close range against **KILAT** the tall, thin Lightning Leg, whose long kicks poke from far away. Best of three rounds on a dusk rooftop strung with market lights. Built for the make.fun bounty [Make the best two-player fighting game](https://make.fun/c/best-two-player-fighting-game-20261129-1200).

![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/farisrzqs/best-two-player-fighting-game-20261129-1200/rank.svg)
![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/farisrzqs/best-two-player-fighting-game-20261129-1200/reward.svg)

## Play

Open `game/index.html` through any static server (for example `node serve.ts`, then http://localhost:8080). The game runs offline in desktop Chrome with keyboard and mouse; every script is a file under `game/`.

- **Modes:** 1 player vs AI (Santai / Normal / Ganas), 2 players on one keyboard, and an AI-vs-AI demo that starts by itself on the idle title screen.
- **Player 1 (BARA):** A/D move · W jump · S block · F light · G heavy · H special (Seruduk Bahu shoulder charge).
- **Player 2 (KILAT):** ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special (Tendangan Kilat sliding kick).
- **Match:** 100 health, 60-second rounds, first to 2 rounds. Blocking turns damage into small chip damage; whiffed heavies get punished.
- **Feel:** hitstop on every landed strike, screen shake on heavies, input buffering so presses land when intended, ghost health bars, hit sparks, and procedural WebAudio sound (M to mute, Esc/P to pause).

## The matchup

BARA wins by getting inside: his jab and market punch hit harder than anything KILAT owns, but his reach is short and his feet are slow. KILAT wins by keeping distance: long kicks control the mid-range and his sliding special closes gaps, but his damage per hit is smaller. Reading the opponent — blocking the charge, punishing the whiffed spin kick — decides rounds.

## Tech

- Canvas 2D at a fixed 60 Hz simulation step; fighters, stage, sparks and sound are all generated in code — no image or audio assets and no network requests.
- The AI plays through the same virtual input pad as a human keyboard, with distance-band tactics, reaction delay, blocking, whiff punishes and anti-airs, seeded for repeatable matches.
- Hand-in: `node main.ts` copies `game/` and `screenshots/` to the output folder and writes `dossier.json` via `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (frame data), `input.js` (pads + buffering), `fighter.js` (state machine), `combat.js` (hits, chip, hitstop), `ai.js` (virtual-pad brain), `match.js` (rounds + clock), `render.js` (stage, fighters, HUD), `audio.js` (procedural sound), `shots.js` (deterministic screenshot scenes), `main.js` (boot + loop).
- `screenshots/` — four live renders: title, mid-fight, heavy hit, K.O.
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE` — hand-in program and local server.

## License

MIT (see `LICENSE`).
