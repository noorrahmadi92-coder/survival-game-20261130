// The screenshot scenes behind ?shot=start|day|night|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (gather the nearest node by day, build a campfire, cook and eat when hungry, stand by
// the fire at night and spear any wolf that closes in), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { STEP, DAY_LENGTH, WIN_DAYS, PLAYER } from './config.js';
import { EVENT_OVER, EVENT_WIN, KIND_BUSH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { dist } from './random.js';

const SAMPLE = STEP;

/** Steer the player: gather by day, tend the fire and fight by night. */
function autopilot(game) {
  const { island, player } = game;
  const input = { left: false, right: false, up: false, down: false, action: false, aimX: player.x, aimY: player.y };
  if (game.screen !== SCREEN_PLAY) return input;
  const night = island.isNight(DAY_LENGTH);
  const fire = island.nearFire(player.x, player.y, 170);
  const dusk = island.isDusk(DAY_LENGTH);

  // Eat when hungry and food is at hand.
  if (player.hunger < 55 && player.inv.berry > 0) game.tryEat('berry');
  else if (player.hunger < 45 && player.inv.meal > 0) game.tryEat('meal');
  else if (player.hunger < 45 && player.inv.cookedMeat > 0) game.tryEat('cookedMeat');

  // Craft what the moment needs, in order. One campfire is enough: after the first,
  // the autopilot walks back to it at night instead of building another.
  if (player.campfires === 0 && player.inv.wood >= 5 && player.inv.stone >= 3) game.tryCraft('campfire');
  else if (!player.hasTorch && player.inv.wood >= 2 && player.inv.fiber >= 1) game.tryCraft('torch');
  else if (!player.hasSpear && player.inv.wood >= 3 && player.inv.stone >= 2) game.tryCraft('spear');
  else if (fire && player.inv.berry >= 3) game.tryCraft('meal');
  else if (fire && player.inv.meat >= 2) game.tryCraft('cookedMeat');
  else if (!player.shelters && player.inv.wood >= 8 && player.inv.fiber >= 4 && island.day >= 2) game.tryCraft('shelter');

  // A wolf in reach gets speared.
  let wolf = null;
  let wolfD = Infinity;
  for (const w of island.wolves) {
    const d = dist(player.x, player.y, w.x, w.y);
    if (d < wolfD) { wolfD = d; wolf = w; }
  }
  if (wolf && wolfD < (player.hasSpear ? PLAYER.spearRange : 52) + 10) {
    input.action = true;
    input.aimX = wolf.x;
    input.aimY = wolf.y;
    return input;
  }

  // At night (or dusk) head for the campfire and stay by it.
  const home = island.nearestStructure(player.x, player.y, 'campfire', 9999);
  if ((night || dusk) && home) {
    const d = dist(player.x, player.y, home.x, home.y);
    if (d > 90) return steer(input, player, home.x, home.y - 20);
    return input; // stand by the fire
  }
  if (night && !home) {
    // No fire yet: keep moving toward the nearest trees to finish gathering.
    const node = island.nearestNode(player.x, player.y, 9999);
    if (node) return steer(input, player, node.x, node.y);
    return input;
  }

  // Daytime: work the nearest node.
  const node = island.nearestNode(player.x, player.y, 9999);
  if (!node) return input;
  const d = dist(player.x, player.y, node.x, node.y);
  if (d < PLAYER.actionRange + 20) {
    input.action = true;
    input.aimX = node.x;
    input.aimY = node.y;
    return input;
  }
  return steer(input, player, node.x, node.y);
}

function steer(input, player, tx, ty) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  input.left = dx < -12;
  input.right = dx > 12;
  input.up = dy < -12;
  input.down = dy > 12;
  input.aimX = tx;
  input.aimY = ty;
  return input;
}

function runFor(game, seconds, pilot) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const ev = game.step(SAMPLE, pilot ? autopilot(game) : { left: false, right: false, up: false, down: false, action: false, aimX: game.player.x, aimY: game.player.y });
    if (ev === EVENT_OVER || ev === EVENT_WIN) return ev;
  }
  return 0;
}

/**
 * Set `game` to the named scene and return the screen to draw and a toast to show.
 * start: the title over a quiet dawn island. day: mid-morning, gathering with a
 * campfire already built. night: deep night by a lit campfire, wolves closing in.
 * end: played forward until the game ends — victory at the dawn of day 6, or the
 * game-over screen with the days survived.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'day') {
    game.start();
    runFor(game, 42, true);
    return { screen: SCREEN_PLAY, toast: 'Day 1 — gather wood and stone before dark.' };
  }
  if (name === 'night') {
    game.start();
    runFor(game, 68, true);
    // Deepen the night and bring two wolves into the frame by the firelight.
    game.island.time = 0.78 * DAY_LENGTH;
    game.island.wolves.length = 0;
    game.island.spawnWolves(2);
    for (const w of game.island.wolves) {
      const a = Math.atan2(w.y - game.player.y, w.x - game.player.x);
      w.x = game.player.x + Math.cos(a) * 300;
      w.y = game.player.y + Math.sin(a) * 200;
    }
    game.island.nightSpawned = true;
    runFor(game, 1.0, true);
    return { screen: SCREEN_PLAY, toast: 'Night falls — wolves hunt! Stay by the fire!' };
  }
  if (name === 'end') {
    game.start();
    const ev = runFor(game, WIN_DAYS * DAY_LENGTH + 20, true);
    if (ev === EVENT_WIN) return { screen: SCREEN_WIN, toast: '' };
    if (ev === EVENT_OVER) return { screen: SCREEN_OVER, toast: '' };
    // The autopilot is still alive past the deadline: show the victory screen
    // the game would reach at the next dawn.
    game.island.day = WIN_DAYS + 1;
    game.screen = SCREEN_WIN;
    return { screen: SCREEN_WIN, toast: '' };
  }
  // start (and anything unknown): a quiet dawn behind the title.
  runFor(game, 4, false);
  return { screen: SCREEN_TITLE, toast: '' };
}
