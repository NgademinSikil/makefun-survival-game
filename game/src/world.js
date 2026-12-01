// EMBERWOOD — the forest itself.
// One clear job: build the world from a seed (trees, rocks, berry bushes,
// a pond, flowers, stumps) and answer "what is near this point?" for
// gathering, building and the wolves' pathing.

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    tufts: [],
    stumps: [],
    pond: { x: 430, y: 330, rx: 210, ry: 130 },
    campfires: [],
    walls: [],
    woodPiles: [],
  };

  // Keep the middle clearing open: the player starts there and the first
  // campfire goes there, so the cover shot has room to breathe.
  const clearX = WORLD_WIDTH / 2;
  const clearY = WORLD_HEIGHT / 2;
  const inClearing = (x, y) => {
    const dx = x - clearX;
    const dy = y - clearY;
    return dx * dx + dy * dy < 300 * 300;
  };
  const inPond = (x, y) => {
    const dx = (x - world.pond.x) / world.pond.rx;
    const dy = (y - world.pond.y) / world.pond.ry;
    return dx * dx + dy * dy < 1.15;
  };

  for (let i = 0; i < 96; i++) {
    const x = range(rng, 60, WORLD_WIDTH - 60);
    const y = range(rng, 60, WORLD_HEIGHT - 60);
    if (inClearing(x, y) || inPond(x, y)) continue;
    world.trees.push({
      x,
      y,
      kind: rng() < 0.55 ? 'pine' : 'oak',
      size: range(rng, 0.85, 1.3),
      sway: range(rng, 0, Math.PI * 2),
      hits: 0,
      fallen: false,
    });
  }
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 60, WORLD_WIDTH - 60);
    const y = range(rng, 60, WORLD_HEIGHT - 60);
    if (inClearing(x, y) || inPond(x, y)) continue;
    world.rocks.push({ x, y, size: range(rng, 0.8, 1.4), hits: 0, gone: false });
  }
  for (let i = 0; i < 15; i++) {
    const x = range(rng, 80, WORLD_WIDTH - 80);
    const y = range(rng, 80, WORLD_HEIGHT - 80);
    if (inClearing(x, y) || inPond(x, y)) continue;
    world.bushes.push({ x, y, berries: 3, regrow: 0 });
  }
  for (let i = 0; i < 70; i++) {
    const x = range(rng, 40, WORLD_WIDTH - 40);
    const y = range(rng, 40, WORLD_HEIGHT - 40);
    if (inPond(x, y)) continue;
    world.flowers.push({ x, y, color: ['#e86a92', '#f2d06b', '#ffffff', '#c99df2'][rangeInt(rng, 0, 3)] });
  }
  for (let i = 0; i < 160; i++) {
    const x = range(rng, 30, WORLD_WIDTH - 30);
    const y = range(rng, 30, WORLD_HEIGHT - 30);
    if (inPond(x, y)) continue;
    world.tufts.push({ x, y, lean: range(rng, -0.4, 0.4) });
  }
  for (let i = 0; i < 8; i++) {
    const x = range(rng, 100, WORLD_WIDTH - 100);
    const y = range(rng, 100, WORLD_HEIGHT - 100);
    if (inClearing(x, y) || inPond(x, y)) continue;
    world.stumps.push({ x, y, size: range(rng, 0.8, 1.2) });
  }
  return world;
}

// The nearest gatherable node inside `reach` of (x, y), if any.
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const consider = (node, kind) => {
    const dx = node.x - x;
    const dy = node.y - y;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      bestD = d;
      best = { node, kind, dist: d };
    }
  };
  for (const t of world.trees) if (!t.fallen) consider(t, 'tree');
  for (const r of world.rocks) if (!r.gone) consider(r, 'rock');
  for (const b of world.bushes) if (b.berries > 0) consider(b, 'bush');
  return best;
}

export function nodeRadius(kind) {
  if (kind === 'tree') return 34;
  if (kind === 'rock') return 30;
  return 26; // bush
}

// A campfire's light radius right now (rain shrinks it).
export function campfireRadius(fire, raining) {
  const base = fire.light;
  return raining ? base * 0.75 : base;
}

// Is (x, y) inside any campfire's safe light?
export function insideFirelight(world, x, y, raining) {
  for (const fire of world.campfires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < campfireRadius(fire, raining)) return fire;
  }
  return null;
}

// Do the walls block movement from (x, y) to (nx, ny)? Walls are short
// log segments; a wolf or player bumps against them instead of passing.
export function blockedByWall(world, x, y, nx, ny) {
  for (const wall of world.walls) {
    const dx = nx - wall.x;
    const dy = ny - wall.y;
    if (Math.abs(dx) < 34 && Math.abs(dy) < 14) return true;
  }
  return false;
}

export function treeCount(world) {
  return world.trees.filter((t) => !t.fallen).length;
}
