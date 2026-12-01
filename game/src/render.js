// Everything the eye sees: the island, its creatures, the day-night light, the HUD and
// the title / pause / end screens. All art is drawn shapes — no image files at all.
import { VIEW, WORLD, COLORS, LIGHT, RECIPES } from './config.js';
import { ITEM_LABEL, ITEM_ICON, craftableList } from './craft.js';
import { KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_TUFT } from './world.js';
import { clamp, dist } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // The night overlay lives on its own canvas: cutting light holes into it with
    // destination-out must never touch the world drawn on the main canvas.
    this.light = document.createElement('canvas');
    this.light.width = VIEW.width;
    this.light.height = VIEW.height;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = VIEW.width * dpr;
    this.canvas.height = VIEW.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Camera that keeps the player centred, clamped to the island.
  cameraFor(player) {
    const scale = 1;
    const x = clamp(player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width);
    const y = clamp(player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height);
    return { x, y, scale };
  }

  draw(game) {
    const { ctx } = this;
    const { island, player, screen } = game;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    const cam = this.cameraFor(player);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    this.drawWater(ctx, cam);
    this.drawGround(ctx, cam, island);
    this.drawStructures(ctx, island, game.now);
    this.drawNodes(ctx, island, game.now);
    this.drawPlayer(ctx, player, game.now);
    this.drawWolves(ctx, island);
    this.drawParticles(ctx, island);
    this.drawFloaters(ctx, island);
    ctx.restore();
    this.drawLighting(ctx, game, cam);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSE) this.drawHud(ctx, game);
    if (screen === SCREEN_TITLE) this.drawTitle(ctx, game);
    if (screen === SCREEN_PAUSE) this.drawPause(ctx, game);
    if (screen === SCREEN_OVER) this.drawEnd(ctx, game, false);
    if (screen === SCREEN_WIN) this.drawEnd(ctx, game, true);
    return cam;
  }

  drawWater(ctx, cam) {
    ctx.fillStyle = COLORS.waterDeep;
    ctx.fillRect(cam.x - 40, cam.y - 40, VIEW.width + 80, VIEW.height + 80);
    ctx.fillStyle = COLORS.water;
    // Animated wave rings around the island.
    const t = performance.now() / 1000;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const rx = WORLD.width / 2 + Math.sin(t * 0.4 + i) * 8;
      const ry = WORLD.height / 2 + Math.cos(t * 0.3 + i) * 6;
      ctx.beginPath();
      ctx.ellipse(rx, ry, WORLD.width / 2 - 40 + i * 26, WORLD.height / 2 - 40 + i * 26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGround(ctx, cam, island) {
    // Sand beach ring, then grass with seeded patches.
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2, WORLD.height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.grass;
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2, WORLD.height / 2, WORLD.width / 2 - WORLD.beach, WORLD.height / 2 - WORLD.beach, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.grassDark;
    for (const p of island.patches) {
      if (p.light) continue;
      ellipse(ctx, p.x, p.y, p.rx, p.ry);
    }
    ctx.fillStyle = COLORS.grassLight;
    for (const p of island.patches) {
      if (!p.light) continue;
      ellipse(ctx, p.x, p.y, p.rx * 0.7, p.ry * 0.7);
    }
    // Landing clearing where the castaway washed up.
    ctx.fillStyle = '#c9a86e';
    ellipse(ctx, WORLD.width / 2, WORLD.height / 2 + 40, 150, 96);
    ctx.fillStyle = '#8a6b46';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— washed ashore here —', WORLD.width / 2, WORLD.height / 2 + 132);
    // A small pond in the north-west.
    ctx.fillStyle = '#3f7d9e';
    ellipse(ctx, 560, 420, 150, 92);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ellipse(ctx, 530, 400, 70, 34);
  }

  drawNodes(ctx, island, now) {
    const nodes = [...island.nodes].sort((a, b) => a.y - b.y);
    for (const n of nodes) {
      if (n.hits <= 0 && n.kind !== KIND_BUSH) continue;
      const sway = Math.sin(now * 1.4 + n.sway) * 2;
      if (n.kind === KIND_TREE) {
        ctx.fillStyle = COLORS.treeTrunk;
        ctx.fillRect(n.x - 4, n.y - 8, 8, 22);
        ctx.fillStyle = COLORS.treeTop;
        circle(ctx, n.x + sway, n.y - 26, 24 * n.size);
        ctx.fillStyle = COLORS.treeTop2;
        circle(ctx, n.x - 10 + sway, n.y - 34, 15 * n.size);
        circle(ctx, n.x + 12 + sway, n.y - 32, 13 * n.size);
        if (n.hits < n.maxHits) this.drawHits(ctx, n.x, n.y - 56, n.hits, n.maxHits);
      } else if (n.kind === KIND_ROCK) {
        ctx.fillStyle = COLORS.rockDark;
        ctx.beginPath();
        ctx.moveTo(n.x - 22, n.y + 8);
        ctx.lineTo(n.x - 12, n.y - 18);
        ctx.lineTo(n.x + 8, n.y - 22);
        ctx.lineTo(n.x + 22, n.y + 4);
        ctx.lineTo(n.x + 10, n.y + 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COLORS.rock;
        ctx.beginPath();
        ctx.moveTo(n.x - 14, n.y + 2);
        ctx.lineTo(n.x - 8, n.y - 14);
        ctx.lineTo(n.x + 6, n.y - 16);
        ctx.lineTo(n.x + 14, n.y + 2);
        ctx.closePath();
        ctx.fill();
        if (n.hits < n.maxHits) this.drawHits(ctx, n.x, n.y - 30, n.hits, n.maxHits);
      } else if (n.kind === KIND_BUSH) {
        ctx.fillStyle = '#3c7a3a';
        circle(ctx, n.x - 10, n.y, 14 * n.size);
        circle(ctx, n.x + 10, n.y, 14 * n.size);
        circle(ctx, n.x, n.y - 10, 15 * n.size);
        if (n.hits > 0) {
          ctx.fillStyle = COLORS.berry;
          circle(ctx, n.x - 8, n.y - 6, 3.5);
          circle(ctx, n.x + 6, n.y - 12, 3.5);
          circle(ctx, n.x + 10, n.y - 2, 3.5);
        }
      } else if (n.kind === KIND_TUFT) {
        ctx.strokeStyle = '#7fae56';
        ctx.lineWidth = 2.5;
        for (let i = -2; i <= 2; i += 1) {
          ctx.beginPath();
          ctx.moveTo(n.x + i * 5, n.y + 4);
          ctx.quadraticCurveTo(n.x + i * 6 + sway, n.y - 8, n.x + i * 7 + sway * 1.4, n.y - 16);
          ctx.stroke();
        }
      }
    }
  }

  drawHits(ctx, x, y, hits, max) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 16, y - 7, 32, 12, 6);
    ctx.fillStyle = '#ffd34d';
    for (let i = 0; i < max; i += 1) {
      circle(ctx, x - 10 + i * 10, y - 1, i < hits ? 3.5 : 2.5);
      if (i >= hits) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        circle(ctx, x - 10 + i * 10, y - 1, 3.5);
        ctx.fillStyle = '#ffd34d';
      }
    }
  }

  drawStructures(ctx, island, now) {
    for (const s of island.structures) {
      if (s.kind === 'campfire') {
        ctx.fillStyle = '#7a7a80';
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * Math.PI * 2;
          circle(ctx, s.x + Math.cos(a) * 22, s.y + Math.sin(a) * 14, 6);
        }
        ctx.fillStyle = '#5d3a22';
        ctx.fillRect(s.x - 14, s.y - 4, 28, 6);
        ctx.fillRect(s.x - 10, s.y - 8, 20, 5);
        if (s.lit) {
          const fl = 1 + Math.sin(now * 9 + s.x) * 0.18;
          ctx.fillStyle = '#ff9d2e';
          ctx.beginPath();
          ctx.moveTo(s.x - 12, s.y - 4);
          ctx.quadraticCurveTo(s.x - 8, s.y - 34 * fl, s.x, s.y - 20 * fl);
          ctx.quadraticCurveTo(s.x + 8, s.y - 34 * fl, s.x + 12, s.y - 4);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffe08a';
          ctx.beginPath();
          ctx.moveTo(s.x - 6, s.y - 4);
          ctx.quadraticCurveTo(s.x - 4, s.y - 22 * fl, s.x, s.y - 12 * fl);
          ctx.quadraticCurveTo(s.x + 4, s.y - 22 * fl, s.x + 6, s.y - 4);
          ctx.closePath();
          ctx.fill();
        }
      } else if (s.kind === 'shelter') {
        ctx.fillStyle = '#7c5a36';
        ctx.fillRect(s.x - 42, s.y - 26, 84, 52);
        ctx.fillStyle = '#8f6c42';
        for (let i = 0; i < 4; i += 1) ctx.fillRect(s.x - 42 + i * 22, s.y - 26, 3, 52);
        ctx.fillStyle = '#5d7a3a';
        ctx.beginPath();
        ctx.moveTo(s.x - 50, s.y - 24);
        ctx.lineTo(s.x, s.y - 58);
        ctx.lineTo(s.x + 50, s.y - 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#2c1f14';
        ctx.fillRect(s.x - 12, s.y - 6, 24, 32);
        ctx.fillStyle = '#ffd34d';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHELTER — rest to heal', s.x, s.y - 66);
      }
    }
  }

  drawPlayer(ctx, player, now) {
    const bob = player.moving ? Math.sin(player.steps) * 2 : Math.sin(now * 2) * 0.8;
    const x = player.x;
    const y = player.y + bob * 0.4;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ellipse(ctx, x, player.y + 16, 16, 6);
    // Spear in hand
    if (player.hasSpear) {
      const a = player.angle;
      const hx = x + Math.cos(a) * 14;
      const hy = y + Math.sin(a) * 14;
      ctx.strokeStyle = '#8a6b46';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx - Math.cos(a) * 16, hy - Math.sin(a) * 16);
      ctx.lineTo(hx + Math.cos(a) * 30, hy + Math.sin(a) * 30);
      ctx.stroke();
      ctx.fillStyle = '#c9c9cf';
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * 38, hy + Math.sin(a) * 38);
      ctx.lineTo(hx + Math.cos(a) * 28 - Math.sin(a) * 5, hy + Math.sin(a) * 28 + Math.cos(a) * 5);
      ctx.lineTo(hx + Math.cos(a) * 28 + Math.sin(a) * 5, hy + Math.sin(a) * 28 - Math.cos(a) * 5);
      ctx.closePath();
      ctx.fill();
    }
    // Cloak body
    ctx.fillStyle = COLORS.playerCloak;
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.quadraticCurveTo(x + 15, y - 8, x + 13, y + 12);
    ctx.lineTo(x - 13, y + 12);
    ctx.quadraticCurveTo(x - 15, y - 8, x, y - 18);
    ctx.closePath();
    ctx.fill();
    // Hood + face
    ctx.fillStyle = '#9c3a26';
    circle(ctx, x, y - 16, 10);
    ctx.fillStyle = COLORS.playerSkin;
    circle(ctx, x + Math.cos(player.angle) * 3, y - 15 + Math.sin(player.angle) * 2, 6.5);
    // Torch glow in hand
    if (player.hasTorch) {
      const hx = x + Math.cos(player.angle) * 18;
      const hy = y + Math.sin(player.angle) * 12;
      ctx.strokeStyle = '#6b4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      const fl = 1 + Math.sin(now * 11) * 0.2;
      ctx.fillStyle = '#ff9d2e';
      circle(ctx, hx, hy - 4, 6 * fl);
      ctx.fillStyle = '#ffe08a';
      circle(ctx, hx, hy - 4, 3 * fl);
    }
    // Hurt flash
    if (now - player.hurtAt < 0.18) {
      ctx.fillStyle = 'rgba(255,40,40,0.35)';
      circle(ctx, x, y - 4, 24);
    }
    // Name tag
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 26, y - 40, 52, 14, 7);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASH', x, y - 30);
  }

  drawWolves(ctx, island) {
    for (const w of island.wolves) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ellipse(ctx, w.x, w.y + 12, 15, 5);
      ctx.fillStyle = w.flash > 0 ? '#c9c9cf' : COLORS.wolf;
      ellipse(ctx, w.x, w.y, 20, 11);
      circle(ctx, w.x + Math.cos(w.angle) * 16, w.y + Math.sin(w.angle) * 6 - 6, 8);
      // Ears
      ctx.fillStyle = COLORS.wolfDark;
      const ex = w.x + Math.cos(w.angle) * 14;
      const ey = w.y + Math.sin(w.angle) * 6 - 12;
      ctx.beginPath();
      ctx.moveTo(ex - 5, ey);
      ctx.lineTo(ex - 2, ey - 8);
      ctx.lineTo(ex + 2, ey);
      ctx.closePath();
      ctx.fill();
      // Tail
      ctx.strokeStyle = COLORS.wolfDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w.x - Math.cos(w.angle) * 18, w.y - Math.sin(w.angle) * 6);
      ctx.quadraticCurveTo(w.x - Math.cos(w.angle) * 30, w.y - 10, w.x - Math.cos(w.angle) * 26, w.y - 18);
      ctx.stroke();
      // Eyes glow
      ctx.fillStyle = '#ff3b30';
      circle(ctx, w.x + Math.cos(w.angle) * 20 - Math.sin(w.angle) * 3, w.y + Math.sin(w.angle) * 6 - 8, 2.2);
      circle(ctx, w.x + Math.cos(w.angle) * 20 + Math.sin(w.angle) * 3, w.y + Math.sin(w.angle) * 6 - 5, 2.2);
      // HP pips
      if (w.hp < w.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        rr(ctx, w.x - 16, w.y - 26, 32, 5, 2);
        ctx.fillStyle = '#ff5b4d';
        rr(ctx, w.x - 16, w.y - 26, 32 * (w.hp / w.maxHp), 5, 2);
      }
    }
  }

  drawParticles(ctx, island) {
    for (const p of island.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6);
      ctx.fillStyle = p.color;
      circle(ctx, p.x, p.y, 2.5);
    }
    ctx.globalAlpha = 1;
    // Rain streaks
    if (island.raining) {
      ctx.strokeStyle = 'rgba(180,210,235,0.5)';
      ctx.lineWidth = 1.5;
      for (const r of island.rain) {
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - 6, r.y + 18);
        ctx.stroke();
      }
    }
    // Clouds drift over the world
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const c of island.clouds) {
      ellipse(ctx, c.x, c.y, 60 * c.s, 20 * c.s);
      ellipse(ctx, c.x + 34 * c.s, c.y + 6, 42 * c.s, 16 * c.s);
      ellipse(ctx, c.x - 36 * c.s, c.y + 6, 40 * c.s, 15 * c.s);
    }
  }

  drawFloaters(ctx, island) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px sans-serif';
    for (const f of island.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 1.4);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y - (1.1 - f.life) * 34);
    }
    ctx.globalAlpha = 1;
  }

  // Night darkens the world; fires, torch and the player punch holes of warm light in it.
  // The dark layer is built on the offscreen canvas and composited over the world.
  drawLighting(ctx, game, cam) {
    const { island, player } = game;
    const frac = island.dayFrac(100);
    let dark = 0;
    if (frac >= 0.55 && frac < 0.65) dark = (frac - 0.55) / 0.1 * 0.45;
    else if (frac >= 0.65 && frac < 0.95) dark = 0.45 + Math.sin((frac - 0.65) / 0.3 * Math.PI) * 0.28;
    else if (frac >= 0.95) dark = 0.45 * (1 - (frac - 0.95) / 0.05);
    if (dark > 0.01) {
      const lctx = this.light.getContext('2d');
      lctx.clearRect(0, 0, VIEW.width, VIEW.height);
      lctx.globalCompositeOperation = 'source-over';
      lctx.fillStyle = `rgba(8,12,38,${dark.toFixed(3)})`;
      lctx.fillRect(0, 0, VIEW.width, VIEW.height);
      // Cut light holes out of the dark layer only.
      lctx.globalCompositeOperation = 'destination-out';
      const holes = [];
      const px = player.x - cam.x;
      const py = player.y - cam.y;
      holes.push([px, py, player.hasTorch ? LIGHT.torch : LIGHT.player]);
      for (const s of island.structures) {
        if (s.kind === 'campfire' && s.lit) {
          holes.push([s.x - cam.x, s.y - cam.y, LIGHT.campfire * (0.95 + Math.sin(game.now * 7 + s.x) * 0.05)]);
        }
      }
      for (const [hx, hy, hr] of holes) {
        const g = lctx.createRadialGradient(hx, hy, 10, hx, hy, hr);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = g;
        circle(lctx, hx, hy, hr);
      }
      lctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.light, 0, 0);
    }
    // Stars at night, drawn over the dark.
    if (frac >= 0.65 && frac < 0.96) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 60; i += 1) {
        const sx = (i * 173.3) % VIEW.width;
        const sy = (i * 97.7) % 220;
        ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(game.now * 0.7 + i));
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // Moon
    if (frac >= 0.65 && frac < 0.96) {
      const mx = VIEW.width - 120;
      const my = 90;
      ctx.fillStyle = '#f4f1de';
      circle(ctx, mx, my, 26);
      ctx.fillStyle = '#d9d4b8';
      circle(ctx, mx - 8, my - 6, 6);
      circle(ctx, mx + 7, my + 8, 4);
    }
    // Sun arc during the day
    if (frac < 0.55) {
      const sx = 90 + frac / 0.55 * (VIEW.width - 180);
      const sy = 120 - Math.sin(frac / 0.55 * Math.PI) * 70;
      ctx.fillStyle = '#ffd34d';
      circle(ctx, sx, sy, 24);
      ctx.fillStyle = 'rgba(255,211,77,0.25)';
      circle(ctx, sx, sy, 38);
    }
  }

  bar(ctx, x, y, w, h, frac, fill, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 2, y - 2, w + 4, h + 4, 7);
    ctx.fillStyle = '#2c2c30';
    rr(ctx, x, y, w, h, 5);
    ctx.fillStyle = fill;
    if (frac > 0) rr(ctx, x, y, Math.max(8, w * clamp(frac, 0, 1)), h, 5);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${value}`, x + 8, y + h / 2 + 4);
  }

  drawHud(ctx, game) {
    const { island, player } = game;
    const frac = island.dayFrac(100);
    const night = island.isNight(100);
    // Top-left vitals
    this.bar(ctx, 16, 14, 230, 20, player.health / 100, player.health < 30 ? '#e5484d' : '#5ec95e', '♥ HEALTH', Math.ceil(player.health));
    this.bar(ctx, 16, 42, 230, 20, player.hunger / 100, player.hunger < 30 ? '#e8a13c' : '#d9a441', '🍗 HUNGER', Math.ceil(player.hunger));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, 16, 70, 230, 24, 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    const clock = this.clockText(island);
    ctx.fillText(`DAY ${island.day}  ·  ${clock}  ${night ? '🌙 NIGHT — wolves hunt' : frac >= 0.55 ? '🌇 DUSK — find fire' : '☀️ DAYTIME'}`, 26, 87);
    // Day dial: sun/moon arc
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(300, 40, 26, Math.PI, 0);
    ctx.stroke();
    const a = Math.PI + frac * Math.PI;
    const dx = 300 + Math.cos(a) * 26;
    ctx.fillStyle = night ? '#f4f1de' : '#ffd34d';
    circle(ctx, dx, 40 + Math.sin(a) * 26, 8);
    // Top-right score
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, VIEW.width - 246, 14, 230, 66, 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`🌲 Gathered: ${island.gathered}`, VIEW.width - 28, 33);
    ctx.fillText(`🐺 Wolves driven off: ${island.wolvesDrivenOff}`, VIEW.width - 28, 53);
    ctx.fillText(`🔥 Campfires: ${player.campfires}   🏕 Shelters: ${player.shelters}`, VIEW.width - 28, 73);
    // Objective
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    const obj = this.objective(game);
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    const ow = ctx.measureText(obj).width + 24;
    rr(ctx, (VIEW.width - ow) / 2, VIEW.height - 162, ow, 26, 8);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(obj, VIEW.width / 2, VIEW.height - 144);
    // Toast
    if (game.toast && game.now - game.toastAt < 3.2) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const tw = ctx.measureText(game.toast).width + 28;
      rr(ctx, (VIEW.width - tw) / 2, VIEW.height - 196, tw, 26, 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(game.toast, VIEW.width / 2, VIEW.height - 178);
    }
    // Hotbar
    const items = ['wood', 'stone', 'berry', 'fiber', 'meat', 'meal', 'cookedMeat'];
    const slotW = 74;
    const totalW = items.length * slotW + (items.length - 1) * 6;
    let x = (VIEW.width - totalW) / 2;
    const y = VIEW.height - 132;
    ctx.font = '11px sans-serif';
    items.forEach((id) => {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      rr(ctx, x, y, slotW, 62, 8);
      ctx.fillStyle = '#fff';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ITEM_ICON[id], x + slotW / 2, y + 26);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`×${player.inv[id] || 0}`, x + slotW / 2, y + 46);
      ctx.font = '10px sans-serif';
      ctx.fillStyle = '#d8d8d8';
      ctx.fillText(ITEM_LABEL[id], x + slotW / 2, y + 58);
      x += slotW + 6;
    });
    // Craft strip
    const list = craftableList(player.inv, island.nearFire(player.x, player.y, 170) !== null);
    ctx.font = '12px sans-serif';
    let cx = 16;
    const cy = VIEW.height - 40;
    for (const r of list) {
      const label = `[${r.key}] ${r.name} (${Object.entries(r.cost).map(([k, n]) => `${n} ${ITEM_LABEL[k]}`).join('+')})`;
      const w = ctx.measureText(label).width + 18;
      ctx.fillStyle = r.afford ? 'rgba(46,125,50,0.85)' : 'rgba(0,0,0,0.5)';
      rr(ctx, cx, cy - 4, w, 22, 7);
      ctx.fillStyle = r.afford ? '#d6ffd6' : '#bdbdbd';
      ctx.textAlign = 'left';
      ctx.fillText(label, cx + 9, cy + 12);
      cx += w + 8;
    }
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('[F] eat berry · [G] eat meal · [E] gather · Click: chop / mine / attack · [Esc] pause', VIEW.width - 16, 104);
    // Low-health vignette
    if (player.health < 30) {
      const pulse = 0.18 + 0.1 * Math.sin(game.now * 5);
      const g = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 200, VIEW.width / 2, VIEW.height / 2, 620);
      g.addColorStop(0, 'rgba(200,0,0,0)');
      g.addColorStop(1, `rgba(200,0,0,${pulse.toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    // Crafted gear tags
    if (player.hasTorch || player.hasSpear) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      rr(ctx, 16, 102, 230, 24, 8);
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${player.hasTorch ? '🔥 Torch lit' : ''}${player.hasTorch && player.hasSpear ? '   ' : ''}${player.hasSpear ? '🗡 Spear ready' : ''}`, 26, 119);
    }
  }

  clockText(island) {
    const frac = island.dayFrac(100);
    const hour = 6 + frac * 24;
    const h = Math.floor(hour) % 24;
    const m = Math.floor((hour % 1) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  objective(game) {
    const { island, player } = game;
    if (island.day === 1 && island.gathered < 4) return 'Gather wood & stone — chop trees, mine rocks (click or E)';
    if (player.campfires === 0) return 'Craft a campfire [1] before nightfall — wolves fear its light';
    if (!player.hasSpear) return 'Craft a spear [3] so you can fight the wolves';
    if (island.day < 5) return `Survive until dawn of Day 5 — ${5 - island.day} night${5 - island.day === 1 ? '' : 's'} to go`;
    return 'Hold on until dawn!';
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(6,10,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('EMBERFALL ISLE', VIEW.width / 2, 190);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText('Washed ashore with nothing. Survive 5 days.', VIEW.width / 2, 232);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('☀️ Gather by day  ·  🔥 Build fire before dark  ·  🐺 Wolves hunt at night', VIEW.width / 2, 268);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, VIEW.width / 2 - 300, 300, 600, 150, 12);
    ctx.fillStyle = '#fff';
    ctx.font = '15px sans-serif';
    ctx.fillText('WASD / Arrows — move        Mouse click / Space — chop · mine · attack', VIEW.width / 2, 330);
    ctx.fillText('E — gather nearest        1–6 — craft        F — eat berry        G — eat meal', VIEW.width / 2, 358);
    ctx.fillText('M — mute        Esc — pause', VIEW.width / 2, 386);
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('— Press ENTER or click to begin —', VIEW.width / 2, 424);
    ctx.fillStyle = '#cfcfcf';
    ctx.font = '13px sans-serif';
    ctx.fillText('An original survival game · art, sounds and names made for this entry', VIEW.width / 2, 660);
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(6,10,24,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('PAUSED', VIEW.width / 2, 300);
    ctx.font = '18px sans-serif';
    ctx.fillText('Press Esc to resume · R to restart', VIEW.width / 2, 340);
  }

  drawEnd(ctx, game, won) {
    ctx.fillStyle = won ? 'rgba(10,40,16,0.72)' : 'rgba(24,6,6,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#8dff8d' : '#ff8d7a';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(won ? '🏝️ YOU SURVIVED!' : '💀 THE ISLE CLAIMS YOU', VIEW.width / 2, 240);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(
      won ? `Five dawns on Emberfall Isle — the rescue boat sees your fire.` : `You lasted ${game.island.day - 1} day${game.island.day - 1 === 1 ? '' : 's'} on Emberfall Isle.`,
      VIEW.width / 2, 288,
    );
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(
      `Days: ${game.island.day - 1}   ·   Gathered: ${game.island.gathered}   ·   Wolves driven off: ${game.island.wolvesDrivenOff}   ·   Campfires: ${game.player.campfires}`,
      VIEW.width / 2, 326,
    );
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('— Press R to play again —', VIEW.width / 2, 380);
  }
}
