// EMBERWOOD — everything the eye sees.
// One clear job: draw the world, the creatures, the firelight and the HUD
// on one canvas, in one warm wood-and-parchment art style, so the HUD
// reads as part of the forest instead of pasted on top of it.

import {
  PALETTE,
  VIEW_WIDTH,
  VIEW_HEIGHT,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  MAX_HEALTH,
  HUNGER_MAX,
  CAMPFIRE_WOOD,
  CAMPFIRE_STONE,
  WALL_WOOD,
  TORCH_WOOD,
} from './config.js';
import { darkness, phaseName, sunPosition, moonPosition, rainStreaks } from './weather.js';
import { campfireRadius } from './world.js';
import { mulberry32 } from './random.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_WIDTH;
lightCanvas.height = VIEW_HEIGHT;

// Grass patches are fixed per world seed so the ground never shimmers.
const patchCache = new Map();
function grassPatches(seed) {
  if (patchCache.has(seed)) return patchCache.get(seed);
  const rng = mulberry32(seed + 913);
  const patches = [];
  for (let i = 0; i < 240; i++) {
    patches.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      r: 26 + rng() * 70,
      color: rng() < 0.5 ? PALETTE.grassDark : PALETTE.grassDry,
      alpha: 0.12 + rng() * 0.16,
    });
  }
  patchCache.set(seed, patches);
  return patches;
}

export function drawGame(ctx, game, now) {
  const { world, player, wolves, sky, camera, toasts } = game;
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  drawGround(ctx, world);
  drawPond(ctx, world);
  drawGroundDetails(ctx, world);

  // Painter's order: everything standing on the ground draws by its feet.
  const actors = [];
  for (const t of world.trees) if (!t.fallen) actors.push({ y: t.y, draw: () => drawTree(ctx, t, now) });
  for (const r of world.rocks) if (!r.gone) actors.push({ y: r.y, draw: () => drawRock(ctx, r) });
  for (const b of world.bushes) actors.push({ y: b.y, draw: () => drawBush(ctx, b) });
  for (const w of world.walls) actors.push({ y: w.y, draw: () => drawWall(ctx, w) });
  for (const p of world.woodPiles) actors.push({ y: p.y, draw: () => drawWoodPile(ctx, p) });
  for (const f of world.campfires) actors.push({ y: f.y, draw: () => drawCampfireBase(ctx, f) });
  for (const wolf of wolves) if (!wolf.dead) actors.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, now) });
  actors.push({ y: player.y, draw: () => drawPlayer(ctx, player, now) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // Flames and glow sit above everything standing near them.
  for (const f of world.campfires) drawCampfireFlame(ctx, f, now, sky.rain);
  drawParticles(ctx, sky, camera);
  ctx.restore();

  drawLighting(ctx, game);
  drawRain(ctx, sky, camera);
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${player.hurtFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  // The title screen is the game on its own: no HUD behind it.
  if (game.state !== 'title') {
    drawHud(ctx, game);
    drawToasts(ctx, toasts);
  }
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'over') drawGameOver(ctx, game);
}

function drawGround(ctx, world) {
  ctx.fillStyle = PALETTE.grassLight;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  for (const p of grassPatches(world.seed)) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A worn dirt clearing where Ash makes camp.
  ctx.fillStyle = PALETTE.dirt;
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 260, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.dirtDark;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 180, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPond(ctx, world) {
  const p = world.pond;
  ctx.fillStyle = PALETTE.waterEdge;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx + 12, p.ry + 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.beginPath();
  ctx.ellipse(p.x - 20, p.y + 10, p.rx * 0.55, p.ry * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, p.rx * 0.6, p.ry * 0.45, 0, 0.3, 1.2);
  ctx.stroke();
}

function drawGroundDetails(ctx, world) {
  for (const s of world.stumps) {
    ctx.fillStyle = PALETTE.trunkDark;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 20 * s.size, 14 * s.size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wood;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y, 15 * s.size, 10 * s.size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.grassDark;
  ctx.lineWidth = 2;
  for (const t of world.tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + t.lean * 10 - 4, t.y - 12);
    ctx.moveTo(t.x + 4, t.y);
    ctx.lineTo(t.x + 4 + t.lean * 10, t.y - 14);
    ctx.moveTo(t.x + 8, t.y);
    ctx.lineTo(t.x + 12 + t.lean * 10, t.y - 11);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.berryLeaf;
    ctx.beginPath();
    ctx.arc(f.x + 5, f.y + 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, tree, now) {
  const sway = Math.sin(now / 900 + tree.sway) * 2 * tree.size;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(tree.x, tree.y + 6, 26 * tree.size, 9 * tree.size, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(tree.x - 6 * tree.size, tree.y - 34 * tree.size, 12 * tree.size, 40 * tree.size);
  if (tree.kind === 'pine') {
    ctx.fillStyle = PALETTE.pineDark;
    triangle(ctx, tree.x + sway, tree.y - 108 * tree.size, 46 * tree.size, 62 * tree.size);
    ctx.fillStyle = PALETTE.pineLight;
    triangle(ctx, tree.x + sway, tree.y - 82 * tree.size, 56 * tree.size, 58 * tree.size);
    triangle(ctx, tree.x + sway, tree.y - 52 * tree.size, 66 * tree.size, 52 * tree.size);
  } else {
    ctx.fillStyle = PALETTE.oakDark;
    ctx.beginPath();
    ctx.arc(tree.x + sway - 20 * tree.size, tree.y - 52 * tree.size, 26 * tree.size, 0, Math.PI * 2);
    ctx.arc(tree.x + sway + 22 * tree.size, tree.y - 48 * tree.size, 24 * tree.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.oakLight;
    ctx.beginPath();
    ctx.arc(tree.x + sway, tree.y - 66 * tree.size, 30 * tree.size, 0, Math.PI * 2);
    ctx.arc(tree.x + sway - 26 * tree.size, tree.y - 44 * tree.size, 18 * tree.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop marks show the tree is being worked.
  if (tree.hits > 0) {
    ctx.strokeStyle = '#fff2c0';
    ctx.lineWidth = 2;
    for (let i = 0; i < tree.hits; i++) {
      ctx.beginPath();
      ctx.moveTo(tree.x - 8 * tree.size, tree.y - 20 * tree.size + i * 6);
      ctx.lineTo(tree.x + 2 * tree.size, tree.y - 16 * tree.size + i * 6);
      ctx.stroke();
    }
  }
}

function triangle(ctx, cx, topY, halfW, height) {
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx - halfW, topY + height);
  ctx.lineTo(cx + halfW, topY + height);
  ctx.closePath();
  ctx.fill();
}

function drawRock(ctx, rock) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(rock.x, rock.y + 8, 26 * rock.size, 8 * rock.size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(rock.x - 24 * rock.size, rock.y + 8);
  ctx.lineTo(rock.x - 14 * rock.size, rock.y - 18 * rock.size);
  ctx.lineTo(rock.x + 12 * rock.size, rock.y - 22 * rock.size);
  ctx.lineTo(rock.x + 26 * rock.size, rock.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(rock.x + 12 * rock.size, rock.y - 22 * rock.size);
  ctx.lineTo(rock.x + 26 * rock.size, rock.y + 8);
  ctx.lineTo(rock.x - 2 * rock.size, rock.y + 8);
  ctx.closePath();
  ctx.fill();
  if (rock.hits > 0) {
    ctx.strokeStyle = '#fff2c0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rock.x - 6, rock.y - 12);
    ctx.lineTo(rock.x + 6, rock.y - 4);
    ctx.stroke();
  }
}

function drawBush(ctx, bush) {
  ctx.fillStyle = PALETTE.berryLeaf;
  ctx.beginPath();
  ctx.arc(bush.x - 12, bush.y - 6, 15, 0, Math.PI * 2);
  ctx.arc(bush.x + 12, bush.y - 6, 15, 0, Math.PI * 2);
  ctx.arc(bush.x, bush.y - 16, 17, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    const spots = [[-10, -14], [6, -20], [14, -8], [-2, -4], [10, -16]];
    for (let i = 0; i < bush.berries; i++) {
      ctx.beginPath();
      ctx.arc(bush.x + spots[i][0], bush.y + spots[i][1], 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWall(ctx, wall) {
  ctx.fillStyle = PALETTE.trunkDark;
  ctx.fillRect(wall.x - 34, wall.y - 10, 68, 20);
  ctx.fillStyle = PALETTE.wood;
  ctx.fillRect(wall.x - 34, wall.y - 16, 68, 9);
  ctx.fillStyle = PALETTE.woodDark;
  ctx.fillRect(wall.x - 34, wall.y + 2, 68, 9);
  ctx.fillStyle = PALETTE.trunk;
  ctx.beginPath();
  ctx.arc(wall.x - 34, wall.y - 11, 5, 0, Math.PI * 2);
  ctx.arc(wall.x + 34, wall.y - 11, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWoodPile(ctx, pile) {
  ctx.fillStyle = PALETTE.trunkDark;
  for (let i = 0; i < pile.logs; i++) {
    const lx = pile.x + (i % 3) * 14 - 14;
    const ly = pile.y - Math.floor(i / 3) * 10;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.wood;
  for (let i = 0; i < pile.logs; i++) {
    const lx = pile.x + (i % 3) * 14 - 14;
    const ly = pile.y - Math.floor(i / 3) * 10;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfireBase(ctx, fire) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 10, 34, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(fire.x + Math.cos(a) * 24, fire.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.trunkDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(fire.x - 16, fire.y + 6);
  ctx.lineTo(fire.x + 16, fire.y - 4);
  ctx.moveTo(fire.x + 16, fire.y + 6);
  ctx.lineTo(fire.x - 16, fire.y - 4);
  ctx.stroke();
}

function drawCampfireFlame(ctx, fire, now, rain) {
  const flicker = Math.sin(now / 90 + fire.x) * 0.5 + Math.sin(now / 47) * 0.5;
  const height = (34 + flicker * 6) * (rain > 0.4 ? 0.8 : 1);
  const grad = ctx.createRadialGradient(fire.x, fire.y - 12, 2, fire.x, fire.y - 12, 90);
  grad.addColorStop(0, 'rgba(255, 190, 80, 0.5)');
  grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(fire.x, fire.y - 12, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireEdge;
  flameShape(ctx, fire.x, fire.y, height * 0.9, 15);
  ctx.fillStyle = PALETTE.fireMid;
  flameShape(ctx, fire.x, fire.y, height * 0.65, 10);
  ctx.fillStyle = PALETTE.fireCore;
  flameShape(ctx, fire.x, fire.y, height * 0.4, 6);
}

function flameShape(ctx, x, y, h, w) {
  ctx.beginPath();
  ctx.moveTo(x - w, y);
  ctx.quadraticCurveTo(x - w * 0.7, y - h * 0.6, x, y - h);
  ctx.quadraticCurveTo(x + w * 0.7, y - h * 0.6, x + w, y);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, player, now) {
  const bob = player.moving ? Math.sin(player.walkPhase) * 3 : 0;
  const x = player.x;
  const y = player.y + bob * 0.3;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, player.y + 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 16);
  ctx.quadraticCurveTo(x - 16, y - 6, x - 8, y - 12);
  ctx.lineTo(x + 8, y - 12);
  ctx.quadraticCurveTo(x + 16, y - 6, x + 13, y + 16);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = PALETTE.trunkDark;
  ctx.fillRect(x - 13, y + 2, 26, 4);
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  ctx.beginPath();
  ctx.arc(x, y - 20, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(x + player.facing * 4, y - 19, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1c10';
  ctx.beginPath();
  ctx.arc(x + player.facing * 7, y - 21, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Axe: rests on the shoulder, swings in an arc while working.
  const swing = player.swing > 0 ? Math.sin((1 - player.swing / 0.28) * Math.PI) : 0;
  const axeAngle = -0.9 + swing * 1.9;
  ctx.save();
  ctx.translate(x + player.facing * 10, y - 4);
  ctx.rotate(player.facing * axeAngle);
  ctx.strokeStyle = PALETTE.trunkDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(player.facing * 22, -14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(player.facing * 22, -14);
  ctx.lineTo(player.facing * 30, -22);
  ctx.lineTo(player.facing * 30, -8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Torch glow in hand.
  if (player.torch) {
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(x - player.facing * 12, y - 8, 5 + Math.sin(now / 120) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aim ring on the node the axe can reach.
  if (player.swingTarget) {
    const t = player.swingTarget.node;
    ctx.strokeStyle = 'rgba(255, 242, 192, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 34, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, wolf, now) {
  const x = wolf.x;
  const y = wolf.y + Math.sin(wolf.phase) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const facing = wolf.face || 1;
  // Tail.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - facing * 26, y - 2);
  ctx.quadraticCurveTo(x - facing * 38, y - 10, x - facing * 34, y - 18);
  ctx.stroke();
  // Body.
  ctx.fillStyle = PALETTE.wolfFur;
  ctx.beginPath();
  ctx.ellipse(x, y, 28, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head (up when howling).
  const hx = x + facing * 26;
  const hy = wolf.howl > 0 ? y - 16 : y - 8;
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  // Snout.
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.moveTo(hx + facing * 6, hy - 2);
  ctx.lineTo(hx + facing * 16, hy + 2);
  ctx.lineTo(hx + facing * 6, hy + 6);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = PALETTE.wolfFur;
  triangle(ctx, hx - 4, hy - 14, 5, 9);
  triangle(ctx, hx + 5, hy - 14, 5, 9);
  // Legs.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 4;
  const step = Math.sin(wolf.phase) * 4;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 6);
  ctx.lineTo(x - 16 + step, y + 16);
  ctx.moveTo(x - 4, y + 8);
  ctx.lineTo(x - 4 - step, y + 16);
  ctx.moveTo(x + 10, y + 8);
  ctx.lineTo(x + 10 + step, y + 16);
  ctx.moveTo(x + 20, y + 6);
  ctx.lineTo(x + 20 - step, y + 16);
  ctx.stroke();
  // Eyes glow after dark.
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(hx + facing * 4, hy - 3, 2, 0, Math.PI * 2);
  ctx.fill();
  // Wound marks after axe hits.
  if (wolf.hp < 3) {
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 8);
    ctx.lineTo(x + 2, y - 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, sky, camera) {
  for (const p of sky.particles) {
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    if (sx < -20 || sx > VIEW_WIDTH + 20 || sy < -20 || sy > VIEW_HEIGHT + 20) continue;
    if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(255, 170, 60, ${Math.min(1, p.life)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'firefly') {
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(p.wobble));
      ctx.fillStyle = `rgba(220, 255, 130, ${glow * Math.min(1, p.life)})`;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(p.wobble) * 6, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(190, 160, 60, ${Math.min(0.8, p.life * 0.5)})`;
      ctx.beginPath();
      ctx.ellipse(sx, sy, p.size, p.size * 0.5, p.wobble, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Night falls as a dark veil with holes cut where firelight, torch and
// lamplight live; dusk warms the whole scene orange.
function drawLighting(ctx, game) {
  const { sky, world, player } = game;
  const dark = darkness(sky.time);
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  if (dark <= 0.01 && sky.rain < 0.05) return;
  if (dark > 0.01) {
    lctx.fillStyle = PALETTE.nightTint;
    lctx.globalAlpha = Math.min(1, dark);
    lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'destination-out';
    const cut = (sx, sy, r) => {
      const g = lctx.createRadialGradient(sx, sy, 10, sx, sy, r);
      g.addColorStop(0, 'rgba(0,0,0,0.95)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, r, 0, Math.PI * 2);
      lctx.fill();
    };
    for (const f of world.campfires) {
      cut(f.x - game.camera.x, f.y - game.camera.y, campfireRadius(f, sky.rain > 0.4));
    }
    if (player.torch) cut(player.x - game.camera.x, player.y - game.camera.y, 130);
    cut(player.x - game.camera.x, player.y - game.camera.y, 70);
    lctx.globalCompositeOperation = 'source-over';
  }
  ctx.drawImage(lightCanvas, 0, 0);
  if (sky.time >= 0.5 && sky.time < 0.67) {
    ctx.fillStyle = PALETTE.duskTint;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  if (sky.rain > 0.05) {
    ctx.fillStyle = PALETTE.rainTint;
    ctx.globalAlpha = sky.rain * 0.8;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalAlpha = 1;
  }
}

function drawRain(ctx, sky, camera) {
  const streaks = rainStreaks(sky, camera.x, camera.y, VIEW_WIDTH, VIEW_HEIGHT);
  if (streaks.length === 0) return;
  ctx.strokeStyle = 'rgba(200, 220, 240, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const s of streaks) {
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x - 4, s.y + s.len);
  }
  ctx.stroke();
}

// ---- HUD: hearts, hunger, clock, inventory, objectives ----

function drawHud(ctx, game) {
  const { player, sky } = game;
  panel(ctx, 14, 12, 300, 96);
  // Hearts: 5 hearts, each worth 20 health.
  for (let i = 0; i < 5; i++) {
    const hx = 34 + i * 30;
    const hy = 34;
    const fill = Math.max(0, Math.min(1, (player.health - i * 20) / 20));
    drawHeart(ctx, hx, hy, 11, PALETTE.heartEmpty);
    if (fill > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(hx - 12, hy - 12, 24 * fill, 24);
      ctx.clip();
      drawHeart(ctx, hx, hy, 11, PALETTE.heartFull);
      ctx.restore();
    }
  }
  // Hunger bar with a drumstick.
  ctx.fillStyle = PALETTE.hungerBack;
  ctx.fillRect(24, 56, 170, 14);
  ctx.fillStyle = PALETTE.hungerFill;
  ctx.fillRect(24, 56, 170 * (player.hunger / HUNGER_MAX), 14);
  ctx.strokeStyle = PALETTE.hudPanelBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 56, 170, 14);
  drawDrumstick(ctx, 208, 63);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${sky.day} — ${phaseName(sky.time)}`, 24, 92);
  drawClockDial(ctx, 288, 40, sky);

  // Objective, top right.
  const objective = game.objective;
  ctx.font = 'bold 15px system-ui, sans-serif';
  const ow = ctx.measureText(objective).width + 28;
  panel(ctx, VIEW_WIDTH - ow - 14, 12, ow, 34);
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'center';
  ctx.fillText(objective, VIEW_WIDTH - ow / 2 - 14, 34);

  drawInventory(ctx, player);
  drawControlsHint(ctx, player);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudPanelBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawHeart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.3, y, x - s * 0.7, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.3, y, x, y + s * 0.9);
  ctx.fill();
}

function drawDrumstick(ctx, x, y) {
  ctx.fillStyle = '#c98a4b';
  ctx.beginPath();
  ctx.ellipse(x, y, 8, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 4);
  ctx.lineTo(x + 12, y + 10);
  ctx.stroke();
}

function drawClockDial(ctx, cx, cy, sky) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudPanelBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const sun = sunPosition(sky.time);
  const moon = moonPosition(sky.time);
  const angle = sun >= 0 ? Math.PI * (1 - sun) : Math.PI * (1 - moon);
  const ox = cx + Math.cos(angle) * 16;
  const oy = cy - Math.sin(angle) * 16;
  if (sun >= 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.arc(ox + 2, oy - 1, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Horizon line.
  ctx.strokeStyle = PALETTE.hudTextDim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy);
  ctx.lineTo(cx + 20, cy);
  ctx.stroke();
}

function drawInventory(ctx, player) {
  const slots = [
    { label: 'Wood', count: player.wood, icon: 'log' },
    { label: 'Stone', count: player.stone, icon: 'stone' },
    { label: 'Berries', count: player.berries, icon: 'berry' },
    { label: 'Meat', count: player.meat, icon: 'meat' },
  ];
  const slotW = 92;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  const startX = (VIEW_WIDTH - totalW) / 2;
  const y = VIEW_HEIGHT - 62;
  for (let i = 0; i < slots.length; i++) {
    const x = startX + i * (slotW + 8);
    panel(ctx, x, y, slotW, 50);
    drawSlotIcon(ctx, slots[i].icon, x + 20, y + 25);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(slots[i].count), x + 38, y + 31);
    ctx.fillStyle = PALETTE.hudTextDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(slots[i].label, x + 10, y + 45);
  }
}

function drawSlotIcon(ctx, icon, x, y) {
  if (icon === 'log') {
    ctx.fillStyle = PALETTE.trunkDark;
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wood;
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (icon === 'stone') {
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 5);
    ctx.lineTo(x - 5, y - 8);
    ctx.lineTo(x + 8, y - 6);
    ctx.lineTo(x + 10, y + 5);
    ctx.closePath();
    ctx.fill();
  } else if (icon === 'berry') {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(x - 4, y - 2, 5, 0, Math.PI * 2);
    ctx.arc(x + 5, y + 2, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#b06a4a';
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath();
    ctx.arc(x + 8, y + 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawControlsHint(ctx, player) {
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 230, 200, 0.85)';
  ctx.textAlign = 'center';
  const hints = [
    'WASD move · Click chop / fight',
    `1 Campfire (${CAMPFIRE_WOOD} wood + ${CAMPFIRE_STONE} stone) · 2 Wall (${WALL_WOOD} wood) · 3 Torch (${TORCH_WOOD} wood) · F eat`,
  ];
  ctx.fillText(hints[0], VIEW_WIDTH / 2, VIEW_HEIGHT - 100);
  ctx.fillText(hints[1], VIEW_WIDTH / 2, VIEW_HEIGHT - 82);
}

function drawToasts(ctx, toasts) {
  ctx.textAlign = 'center';
  let y = 122;
  for (const t of toasts) {
    ctx.globalAlpha = Math.min(1, t.life);
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(t.text).width + 30;
    panel(ctx, (VIEW_WIDTH - w) / 2, y, w, 32);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(t.text, VIEW_WIDTH / 2, y + 22);
    y += 40;
  }
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(12, 20, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERWOOD', VIEW_WIDTH / 2, 250);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('Gather by day. Build by dusk. Survive the night.', VIEW_WIDTH / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudTextDim;
  ctx.fillText('Chop wood, mine stone, pick berries — then raise a campfire', VIEW_WIDTH / 2, 350);
  ctx.fillText('before the wolves come out. Walls hold them back; fire keeps them away.', VIEW_WIDTH / 2, 378);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Click to begin', VIEW_WIDTH / 2, 450);
  ctx.fillStyle = PALETTE.hudTextDim;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to move · Click to chop and fight · 1 campfire · 2 wall · 3 torch · F eat', VIEW_WIDTH / 2, 500);
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10, 8, 8, 0.6)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b4b4';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('The forest claims another…', VIEW_WIDTH / 2, 300);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Ash survived ${game.sky.day} day${game.sky.day === 1 ? '' : 's'} and gathered ${game.score} supplies.`, VIEW_WIDTH / 2, 350);
  ctx.fillStyle = PALETTE.hudTextDim;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press R to try again — the next dawn is always kinder.', VIEW_WIDTH / 2, 400);
}
