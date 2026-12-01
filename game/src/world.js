// The island: one seeded scatter of resource nodes on grass inside a sand ring, plus
// everything the player builds (campfires, shelters) and the wolves that hunt at night.
import { WORLD, NODE_HITS, YIELD, WOLF } from './config.js';
import { mulberry32, range, intRange, dist, clamp } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_TUFT = 'tuft';
export const EVENT_NONE = 0;
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

export function makeNode(kind, x, y, rand) {
  return {
    kind, x, y,
    hits: NODE_HITS[kind],
    maxHits: NODE_HITS[kind],
    amount: YIELD[kind],
    sway: rand() * Math.PI * 2,
    size: range(rand, 0.85, 1.2),
    regrow: kind === KIND_BUSH ? 0 : -1, // bushes grow their berries back
  };
}

export class Island {
  constructor(seed) {
    this.seed = seed;
    this.rand = mulberry32(seed);
    this.nodes = [];
    this.structures = []; // { kind: 'campfire'|'shelter', x, y, lit, fuel }
    this.wolves = [];
    this.particles = [];
    this.floaters = []; // pickup feedback texts
    this.clouds = [];
    this.rain = [];
    this.time = 0; // seconds since dawn of day 1
    this.day = 1;
    this.gathered = 0;
    this.wolvesDrivenOff = 0;
    this.crafted = 0;
    this.raining = false;
    this.rainTimer = 45;
    this.patches = []; // fixed grass patches, drawn once per frame from stored spots
    this.generate();
  }

  generate() {
    const rand = this.rand;
    const cx = WORLD.width / 2;
    const cy = WORLD.height / 2;
    const rx = WORLD.width / 2 - WORLD.beach;
    const ry = WORLD.height / 2 - WORLD.beach;
    const inside = (x, y) => {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      return dx * dx + dy * dy < 0.92;
    };
    const scatter = (kind, count, minGap) => {
      let placed = 0;
      let guard = 0;
      while (placed < count && guard < count * 40) {
        guard += 1;
        const x = range(rand, WORLD.beach, WORLD.width - WORLD.beach);
        const y = range(rand, WORLD.beach, WORLD.height - WORLD.beach);
        if (!inside(x, y)) continue;
        if (dist(x, y, cx, cy) < 150) continue; // keep the landing clearing open
        let ok = true;
        for (const n of this.nodes) {
          if (dist(x, y, n.x, n.y) < minGap) { ok = false; break; }
        }
        if (!ok) continue;
        this.nodes.push(makeNode(kind, x, y, rand));
        placed += 1;
      }
    };
    scatter(KIND_TREE, 46, 64);
    scatter(KIND_ROCK, 26, 70);
    scatter(KIND_BUSH, 30, 60);
    scatter(KIND_TUFT, 40, 48);
    for (let i = 0; i < 7; i += 1) {
      this.clouds.push({ x: rand() * WORLD.width, y: rand() * WORLD.height * 0.6, s: range(rand, 0.7, 1.6), v: range(rand, 6, 14) });
    }
    for (let i = 0; i < 260; i += 1) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand());
      this.patches.push({
        x: WORLD.width / 2 + Math.cos(a) * r * (WORLD.width / 2 - WORLD.beach - 60),
        y: WORLD.height / 2 + Math.sin(a) * r * (WORLD.height / 2 - WORLD.beach - 60),
        rx: 26 + rand() * 40, ry: 16 + rand() * 26, light: rand() < 0.32,
      });
    }
  }

  // Seconds into the current day (0 = 06:00 dawn). Day is DAY_LENGTH long.
  dayTime(dayLength) {
    return this.time % dayLength;
  }
  // 0..1 across the day; <0.55 daylight, 0.55..0.65 dusk, 0.65..0.95 night, >0.95 dawn.
  dayFrac(dayLength) {
    return this.dayTime(dayLength) / dayLength;
  }
  isNight(dayLength) {
    const f = this.dayFrac(dayLength);
    return f >= 0.62 && f < 0.96;
  }
  isDusk(dayLength) {
    const f = this.dayFrac(dayLength);
    return f >= 0.55 && f < 0.62;
  }
  // Sun/moon dial position for the HUD: 0 = dawn horizon, 0.5 = noon, 1 = next dawn.
  sunAngle(dayLength) {
    return this.dayFrac(dayLength) * Math.PI;
  }

  nearestNode(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const n of this.nodes) {
      if (n.hits <= 0) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  nearestStructure(x, y, kind, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const s of this.structures) {
      if (kind && s.kind !== kind) continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  nearFire(x, y, radius) {
    for (const s of this.structures) {
      if (s.kind === 'campfire' && s.lit && dist(x, y, s.x, s.y) < radius) return s;
    }
    return null;
  }

  insideShelter(x, y) {
    for (const s of this.structures) {
      if (s.kind === 'shelter' && dist(x, y, s.x, s.y) < 74) return s;
    }
    return null;
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color: color || '#ffffff', life: 1.1 });
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rand() * Math.PI * 2;
      const v = speed * (0.4 + this.rand() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + this.rand() * 0.4, color });
    }
  }

  spawnWolves(count) {
    const rand = this.rand;
    for (let i = 0; i < count; i += 1) {
      const a = rand() * Math.PI * 2;
      const r = 700 + rand() * 250;
      const cx = clamp(WORLD.width / 2 + Math.cos(a) * r, 120, WORLD.width - 120);
      const cy = clamp(WORLD.height / 2 + Math.sin(a) * r, 120, WORLD.height - 120);
      this.wolves.push({ x: cx, y: cy, hp: WOLF.hp, maxHp: WOLF.hp, biteAt: 0, growlAt: -10, angle: 0, flash: 0 });
    }
  }
}
