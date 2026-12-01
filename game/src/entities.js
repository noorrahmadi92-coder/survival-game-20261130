// The castaway and the wolves: movement, hunger, health, bites and the fear of fire.
import { PLAYER, WOLF, WORLD, LIGHT } from './config.js';
import { clamp, dist, angleTo } from './random.js';

export function makePlayer() {
  return {
    x: WORLD.width / 2, y: WORLD.height / 2 + 40,
    vx: 0, vy: 0, angle: -Math.PI / 2, moving: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, meal: 0, cookedMeat: 0 },
    hasTorch: false, hasSpear: false, campfires: 0, shelters: 0,
    actionAt: -10, hurtAt: -10, eatAt: -10, swing: 0,
    steps: 0, chops: 0,
  };
}

export function movePlayer(player, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    dx /= len;
    dy /= len;
    player.x = clamp(player.x + dx * PLAYER.speed * dt, 90, WORLD.width - 90);
    player.y = clamp(player.y + dy * PLAYER.speed * dt, 90, WORLD.height - 90);
    player.angle = Math.atan2(dy, dx);
    player.steps += dt * 8;
  }
  if (input.aimX !== undefined) {
    player.angle = angleTo(player.x, player.y, input.aimX, input.aimY);
  }
  if (player.swing > 0) player.swing -= dt;
}

export function drainPlayer(player, island, dt) {
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  if (player.hunger <= 0) {
    player.health -= PLAYER.starveDrain * dt;
  } else if (player.hunger > 70) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenFed * dt);
  }
  const fire = island.nearFire(player.x, player.y, 130);
  if (fire) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenFire * dt);
  const shelter = island.insideShelter(player.x, player.y);
  if (shelter) player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenShelter * dt);
}

export function playerLightRadius(player) {
  return player.hasTorch ? LIGHT.torch : LIGHT.player;
}

// A wolf chases the player, but will not close on a lit campfire or a carried torch,
// and a spear hit drives it off. Returns true when it lands a bite this step.
export function stepWolf(wolf, player, island, dt, now) {
  const d = dist(wolf.x, wolf.y, player.x, player.y);
  const fire = island.nearFire(wolf.x, wolf.y, WOLF.fireKeepAway);
  const torchClose = player.hasTorch && d < WOLF.torchKeepAway;
  wolf.flash = Math.max(0, wolf.flash - dt);
  if (fire || torchClose) {
    // Back away from the flame, circling.
    const away = angleTo(player.x, player.y, wolf.x, wolf.y);
    const fx = fire ? fire.x : player.x;
    const fy = fire ? fire.y : player.y;
    const fa = angleTo(fx, fy, wolf.x, wolf.y);
    const a = (away + fa) / 2;
    wolf.x += Math.cos(a) * WOLF.speed * 0.7 * dt;
    wolf.y += Math.sin(a) * WOLF.speed * 0.7 * dt;
    wolf.angle = a;
    return false;
  }
  if (d > 26) {
    const a = angleTo(wolf.x, wolf.y, player.x, player.y);
    wolf.x += Math.cos(a) * WOLF.speed * dt;
    wolf.y += Math.sin(a) * WOLF.speed * dt;
    wolf.angle = a;
  }
  if (d < 40 && now - wolf.biteAt > WOLF.biteCooldown) {
    wolf.biteAt = now;
    return true;
  }
  return false;
}

export function damageWolf(wolf, dmg) {
  wolf.hp -= dmg;
  wolf.flash = 0.18;
}
