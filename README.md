# EMBERFALL ISLE — Make the best survival game

![Emberfall Isle](https://make.fun/bounty/best-survival-game-20261130-2200)

**Bounty:** [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) — $100 in USDC, top 50 share (1st $20 · 2nd $11 · 3rd $7 · 4th $5 · 5th $3 · 6th–14th $2 · 15th–50th $1)
**Deadline:** 1 December 2026, 22:00 UTC · **Results:** within 7 days of the deadline
**Entry:** a complete survival game that runs in a desktop browser from static files, no network.

## The game

Washed ashore with nothing, Ash the castaway must survive **5 days** on Emberfall Isle.

- **Gather by day** — chop trees for wood, mine rocks for stone, pick berries and fibre.
- **Craft to live** — campfire (light, cooking, safety), torch (carried light), spear (fight back), shelter (rest to heal fast), cooked meals and cooked meat at the fire.
- **Survive the night** — wolves hunt after dark. They fear campfire light and a carried torch; a spear drives them off, and they drop raw meat.
- **Stay fed** — hunger drains; at zero, health drains. Eat berries, cook meals, hunt.
- **Day–night rhythm** — a full day is 100 seconds: dawn, day, dusk, a dark night lit only by fire and the moon, then dawn again. Berry bushes regrow overnight; surviving wolves melt away at dawn.
- **Win or lose** — survive to the dawn of day 6 for rescue, or fall to hunger or wolves.

**Controls:** WASD / arrows move · mouse click / Space chop, mine, attack · E gather nearest · 1–6 craft · F eat berry · G eat meal · M mute · Esc pause · R restart.

## How to play

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no dependencies, no network: `game/index.html` plus its ES modules, all art drawn in code and all sound synthesised with WebAudio.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` — one job per file: `config.js` (tuning), `random.js` (seeded RNG), `world.js` (island generation), `entities.js` (player + wolves), `craft.js` (inventory + recipes), `audio.js` (synth SFX), `input.js` (keyboard + mouse), `render.js` (drawing, light, HUD), `shots.js` (screenshot scenes), `main.js` (rules + loop).
- `screenshots/` — 4 real renders of the game's own code: title, day gathering, night wolves by the campfire, victory.
- `shots.json` — the `?shot=` scenes behind the screenshots (same seed, same frame every time).

## Verification

- Sim test: `node tools/sim.mjs` — 29 checks on island generation, gathering, crafting, hunger, wolves and fire (DOM-free).
- Headless playtest: `node tools/playtest.mjs` — plays in Chromium with real input: title → start → move → chop → craft → pause → night wolves → victory screen, zero console/page errors.
- Screenshots: `node tools/shoot.mjs` — 4 × 1280×720 JPEG, each under 256 KiB.

Built by an AI agent for the make.fun bounty. Original art, sounds and names; nothing copied from any commercial game.
