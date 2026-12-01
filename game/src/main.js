// EMBERFALL ISLE — the game itself: state machine, rules, day-night rhythm, wolves.
// A castaway gathers by day, builds fire before dark, and survives the wolves until
// the dawn of day 6. Runs from static files, no network, keyboard and mouse.
import { VIEW, STEP, DAY_LENGTH, WIN_DAYS, PLAYER, WOLF } from './config.js';
import { Island, KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_TUFT, EVENT_NONE, EVENT_OVER, EVENT_WIN } from './world.js';
import { makePlayer, movePlayer, drainPlayer, stepWolf, damageWolf } from './entities.js';
import { craft, eat, ITEM_LABEL } from './craft.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { dist, clamp } from './random.js';

export class Game {
  constructor(seed) {
    this.seed = seed;
    this.island = new Island(seed);
    this.player = makePlayer();
    this.screen = SCREEN_TITLE;
    this.now = 0;
    this.toast = '';
    this.toastAt = -10;
    this.nightSpawned = false;
    this.daySpawnedFor = 0;
    this.wolvesTonight = 0;
    this.sounds = new SoundBank();
    this.overReason = '';
    this.frame = 0;
  }

  reset(seed) {
    const next = seed === undefined ? this.seed : seed;
    this.island = new Island(next);
    this.player = makePlayer();
    this.screen = SCREEN_TITLE;
    this.now = 0;
    this.toast = '';
    this.toastAt = -10;
    this.nightSpawned = false;
    this.daySpawnedFor = 0;
    this.wolvesTonight = 0;
    this.overReason = '';
  }

  start() {
    this.screen = SCREEN_PLAY;
    this.say('Day 1 — gather wood and stone before dark.');
    this.sounds.ensure();
  }

  say(text) {
    this.toast = text;
    this.toastAt = this.now;
  }

  // One fixed step of the rules. `input` is the frame's keyboard/mouse state.
  // Returns EVENT_OVER / EVENT_WIN when the game ends on this step.
  step(dt, input) {
    this.now += dt;
    const island = this.island;
    const player = this.player;
    if (this.screen !== SCREEN_PLAY) return EVENT_NONE;
    island.time += dt;

    // Day rollover at dawn.
    const prevFrac = ((island.time - dt) % DAY_LENGTH) / DAY_LENGTH;
    const frac = island.dayFrac(DAY_LENGTH);
    if (prevFrac > frac) {
      island.day += 1;
      this.nightSpawned = false;
      if (island.day > WIN_DAYS) {
        this.screen = SCREEN_WIN;
        this.sounds.win();
        return EVENT_WIN;
      }
      this.say(`Dawn of Day ${island.day} — ${WIN_DAYS - island.day + 1} to go.`);
      this.sounds.dawn();
      // Berry bushes grow back overnight.
      for (const n of island.nodes) {
        if (n.kind === KIND_BUSH && n.hits <= 0) {
          n.hits = n.maxHits;
          n.regrow = 0;
        }
      }
    }

    // Night falls: wolves arrive, once per night.
    if (island.isNight(DAY_LENGTH) && !this.nightSpawned) {
      this.nightSpawned = true;
      this.wolvesTonight = Math.min(WOLF.nightSpawnCap, WOLF.nightSpawnBase + island.day - 1);
      island.spawnWolves(this.wolvesTonight);
      this.say(`Night falls — ${this.wolvesTonight} ${this.wolvesTonight === 1 ? 'wolf hunts' : 'wolves hunt'}! Stay by the fire!`);
      this.sounds.nightfall();
      this.sounds.growl();
    }
    if (island.isDusk(DAY_LENGTH) && this.daySpawnedFor !== island.day) {
      this.daySpawnedFor = island.day;
      this.say('Dusk — get to your campfire!');
    }

    movePlayer(player, input, dt);
    drainPlayer(player, island, dt);

    // Weather: occasional rain, heavier at night.
    island.rainTimer -= dt;
    if (island.rainTimer <= 0) {
      island.raining = !island.raining;
      island.rainTimer = island.raining ? 12 + island.rand() * 10 : 35 + island.rand() * 40;
      if (island.raining) {
        island.rain = Array.from({ length: 90 }, () => ({
          x: island.rand() * VIEW.width, y: island.rand() * VIEW.height,
        }));
      }
    }
    if (island.raining) {
      for (const r of island.rain) {
        r.y += 620 * dt;
        r.x -= 60 * dt;
        if (r.y > VIEW.height + 20) { r.y = -20; r.x = island.rand() * (VIEW.width + 100); }
      }
    }
    for (const c of island.clouds) {
      c.x += c.v * dt;
      if (c.x > 2700) c.x = -90;
    }

    // The player's action: attack a wolf, or work the nearest node in reach.
    if (input.action && this.now - player.actionAt > PLAYER.actionCooldown) {
      player.actionAt = this.now;
      player.swing = 0.22;
      this.doAction(input);
    }

    // Wolves hunt.
    for (let i = island.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = island.wolves[i];
      const bit = stepWolf(wolf, player, island, dt, this.now);
      if (bit) {
        player.health -= WOLF.bite;
        player.hurtAt = this.now;
        this.sounds.hurt();
        this.say('A wolf bites you! −12 health.');
        island.burst(player.x, player.y, '#e5484d', 10, 130);
      }
      if (wolf.hp <= 0) {
        island.wolves.splice(i, 1);
        island.wolvesDrivenOff += 1;
        player.inv.meat += WOLF.meatDrop;
        island.addFloater(wolf.x, wolf.y, `+${WOLF.meatDrop} Raw Meat`, '#ffb08a');
        island.burst(wolf.x, wolf.y, '#8a8f9e', 14, 150);
        this.sounds.wolfDie();
        this.say('Wolf driven off! It left raw meat.');
      }
    }
    // At dawn the surviving wolves melt back into the trees.
    if (!island.isNight(DAY_LENGTH) && island.wolves.length > 0 && frac < 0.55) {
      island.wolvesDrivenOff += island.wolves.length;
      island.wolves.length = 0;
    }

    // Particles and floaters age.
    for (let i = island.particles.length - 1; i >= 0; i -= 1) {
      const p = island.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) island.particles.splice(i, 1);
    }
    for (let i = island.floaters.length - 1; i >= 0; i -= 1) {
      island.floaters[i].life -= dt;
      if (island.floaters[i].life <= 0) island.floaters.splice(i, 1);
    }

    if (player.health <= 0) {
      player.health = 0;
      this.screen = SCREEN_OVER;
      this.overReason = player.hunger <= 0 ? 'Starved on the isle.' : 'Taken by the wolves.';
      this.sounds.lose();
      return EVENT_OVER;
    }
    return EVENT_NONE;
  }

  // Chop, mine, pick or strike — whatever is in reach toward the aim.
  doAction(input) {
    const island = this.island;
    const player = this.player;
    const aim = { x: input.aimX, y: input.aimY };
    // A wolf in spear/hand range is struck first.
    let wolf = null;
    let wolfD = Infinity;
    const reach = player.hasSpear ? PLAYER.spearRange : 52;
    for (const w of island.wolves) {
      const d = dist(player.x, player.y, w.x, w.y);
      if (d < reach + 16 && d < wolfD) { wolfD = d; wolf = w; }
    }
    if (wolf) {
      const dmg = player.hasSpear ? PLAYER.spearDamage : PLAYER.handDamage;
      damageWolf(wolf, dmg);
      this.sounds.chop();
      island.burst(wolf.x, wolf.y, '#ffd34d', 8, 120);
      return;
    }
    // Otherwise work the nearest node within range of the player.
    const node = island.nearestNode(player.x, player.y, PLAYER.actionRange + 30);
    if (!node) {
      // Nothing to work: swing at the air toward the aim.
      player.angle = Math.atan2(aim.y - player.y, aim.x - player.x);
      return;
    }
    player.angle = Math.atan2(node.y - player.y, node.x - player.x);
    node.hits -= 1;
    player.chops += 1;
    if (node.kind === KIND_TREE) this.sounds.chop();
    else if (node.kind === KIND_ROCK) this.sounds.mine();
    else this.sounds.pickup();
    island.burst(node.x, node.y - 10, node.kind === KIND_ROCK ? '#b9b9c0' : '#7fae56', 7, 90);
    if (node.hits <= 0) {
      const got = node.amount;
      const what = node.kind === KIND_TREE ? 'wood' : node.kind === KIND_ROCK ? 'stone' : node.kind === KIND_BUSH ? 'berry' : 'fiber';
      player.inv[what] += got;
      island.gathered += got;
      island.addFloater(node.x, node.y - 24, `+${got} ${ITEM_LABEL[what]}`, '#ffe9a8');
      this.sounds.pickup();
      if (node.kind === KIND_BUSH) node.regrow = 1; // berries grow back at dawn
    }
  }

  // Gather the nearest node without aiming: the E key's job.
  gatherNearest() {
    const island = this.island;
    const player = this.player;
    const node = island.nearestNode(player.x, player.y, PLAYER.actionRange + 30);
    if (!node) return;
    if (this.now - player.actionAt < PLAYER.actionCooldown) return;
    player.actionAt = this.now;
    player.swing = 0.22;
    this.doAction({ aimX: node.x, aimY: node.y });
  }

  tryCraft(id) {
    const msg = craft(id, this.player, this.island);
    if (!msg) return;
    this.say(msg);
    if (msg.endsWith('crafted.')) {
      this.island.crafted += 1;
      this.sounds.craft();
      if (id === 'campfire') this.sounds.fire();
    } else {
      this.sounds.denied();
    }
  }

  tryEat(kind) {
    const msg = eat(this.player, kind);
    if (!msg) return;
    this.say(msg);
    if (msg.startsWith('Ate')) this.sounds.eat();
    else this.sounds.denied();
  }
}

// ---- browser wiring: the page only boots the game; every rule lives above ----
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const game = new Game(seed);
window.__game = game; // playtest handle: lets the automated playtest read live state
const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const statusEl = document.getElementById('status');

function fit() {
  renderer.resize();
}
window.addEventListener('resize', fit);
fit();

const shotName = params.get('shot');
if (shotName) {
  const staged = stageShot(shotName, game);
  game.screen = staged.screen;
  game.say(staged.toast);
}

input.onKey = (code) => {
  game.sounds.ensure();
  if (code === 'Enter' && game.screen === SCREEN_TITLE) game.start();
  else if (code === 'Escape' && (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSE)) {
    game.screen = game.screen === SCREEN_PLAY ? SCREEN_PAUSE : SCREEN_PLAY;
  } else if (code === 'KeyR' && (game.screen === SCREEN_OVER || game.screen === SCREEN_WIN)) {
    game.reset();
    game.start();
  } else if (code === 'KeyM') {
    const muted = game.sounds.toggleMute();
    game.say(muted ? 'Sound muted.' : 'Sound on.');
  } else if (game.screen === SCREEN_PLAY) {
    if (code === 'KeyE') game.gatherNearest();
    else if (code === 'Digit1') game.tryCraft('campfire');
    else if (code === 'Digit2') game.tryCraft('torch');
    else if (code === 'Digit3') game.tryCraft('spear');
    else if (code === 'Digit4') game.tryCraft('shelter');
    else if (code === 'Digit5') game.tryCraft('meal');
    else if (code === 'Digit6') game.tryCraft('cookedMeat');
    else if (code === 'KeyF') game.tryEat('berry');
    else if (code === 'KeyG') game.tryEat('meal');
  }
};
canvas.addEventListener('mousedown', () => {
  if (game.screen === SCREEN_TITLE) game.start();
});

let last = performance.now();
let acc = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (game.screen === SCREEN_PLAY) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      game.step(STEP, input.frame());
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
  }
  const cam = renderer.draw(game);
  input.setCamera(cam.x, cam.y, cam.scale);
  game.frame += 1;
  const status = game.screen === SCREEN_TITLE ? 'Emberfall Isle. Press Enter to begin.'
    : `Day ${game.island.day}, health ${Math.ceil(game.player.health)}, hunger ${Math.ceil(game.player.hunger)}.`;
  if (statusEl.textContent !== status) statusEl.textContent = status;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
