// EMBERWOOD — screenshot scenes.
// One clear job: put the game into a chosen moment for the camera. A shot
// is a fixed recipe (time of day, where Ash stands, what is built, where
// the wolves prowl) so the same `?shot=` URL renders the same frame every
// time. The cover shot is the one that matters: it must show the character,
// day and night light, health and hunger, the inventory, something gathered,
// something built, and a threat — all in one frame.

import { CAMPFIRE_LIGHT, WOLVES_PER_NIGHT } from './config.js';

export const SHOT_NAMES = ['cover', 'day', 'night', 'dawn'];

// Apply a shot preset to a fresh game. The game loop is frozen afterwards
// (time does not advance) so the screenshot is stable.
export function applyShot(game, name, seed) {
  const { world, player, sky } = game;
  const cx = 1200; // centre of the clearing
  const cy = 900;
  game.camera.x = cx - 640;
  game.camera.y = cy - 360;
  game.camera.locked = true;

  const giveSupplies = (wood, stone, berries, meat) => {
    player.wood = wood;
    player.stone = stone;
    player.berries = berries;
    player.meat = meat;
  };
  const raiseCampfire = (x, y) => {
    world.campfires.push({ x, y, light: CAMPFIRE_LIGHT, flame: 0 });
  };
  const pileLogs = (x, y, logs) => {
    world.woodPiles.push({ x, y, logs });
  };

  if (name === 'cover') {
    // Dusk, late: the sky is orange, the dark is coming on, the fire is
    // lit, a wolf waits at the edge of the light. Ash stands by the fire
    // with a full pack.
    sky.time = 0.65;
    sky.day = 1;
    sky.rain = 0;
    player.x = cx - 90;
    player.y = cy + 40;
    player.facing = 1;
    player.health = 92;
    player.hunger = 78;
    giveSupplies(12, 6, 4, 1);
    raiseCampfire(cx + 40, cy + 60);
    pileLogs(cx - 150, cy + 110, 5);
    world.walls.push({ x: cx - 190, y: cy - 60 });
    world.walls.push({ x: cx - 190, y: cy - 20 });
    const wolf = makePlacedWolf(cx + 300, cy - 30);
    wolf.face = -1;
    game.wolves = [wolf];
    game.objective = 'Night falls — hold the firelight';
    game.toasts = [{ text: 'The wolves are coming…', life: 3 }];
    return;
  }

  if (name === 'day') {
    // Bright morning: Ash chops a pine by the pond, berries in reach.
    sky.time = 0.18;
    sky.day = 1;
    sky.rain = 0;
    player.x = cx - 120;
    player.y = cy - 40;
    player.facing = 1;
    player.health = 100;
    player.hunger = 88;
    giveSupplies(6, 2, 3, 0);
    // Put a tree right in front of the axe and mark it half-chopped.
    const tree = nearestTreeTo(world, player.x + 60, player.y - 10);
    if (tree) {
      tree.x = player.x + 62;
      tree.y = player.y - 8;
      tree.hits = 2;
      player.swing = 0.14;
      player.swingTarget = { node: tree, kind: 'tree', dist: 40 };
    }
    game.objective = 'Gather wood and stone before dusk';
    game.toasts = [{ text: 'Chop trees · Mine rocks · Pick berries', life: 3 }];
    return;
  }

  if (name === 'night') {
    // Deep night, rain coming down: two wolves circle a campfire while Ash
    // holds a torch inside the light.
    sky.time = 0.82;
    sky.day = 1;
    sky.rain = 0.55;
    sky.rainTarget = 0.55;
    player.x = cx - 60;
    player.y = cy + 30;
    player.facing = -1;
    player.health = 76;
    player.hunger = 54;
    player.torch = true;
    giveSupplies(9, 4, 2, 2);
    raiseCampfire(cx + 30, cy + 50);
    pileLogs(cx - 140, cy + 100, 4);
    world.walls.push({ x: cx - 200, y: cy - 40 });
    const w1 = makePlacedWolf(cx + 290, cy - 60);
    w1.face = -1;
    const w2 = makePlacedWolf(cx + 250, cy + 140);
    w2.face = -1;
    game.wolves = [w1, w2];
    game.objective = 'Survive the night — stay in the light';
    game.toasts = [{ text: 'Wolves circle the fire…', life: 3 }];
    return;
  }

  // Dawn: the night is over, the wall held, the fire is embers, and Ash
  // gathers berries in the first light.
  sky.time = 0.03;
  sky.day = 2;
  sky.rain = 0;
  player.x = cx - 40;
  player.y = cy + 60;
  player.facing = 1;
  player.health = 100;
  player.hunger = 66;
  giveSupplies(14, 8, 6, 2);
  raiseCampfire(cx + 60, cy + 40);
  world.walls.push({ x: cx - 180, y: cy - 60 });
  world.walls.push({ x: cx - 180, y: cy - 20 });
  world.walls.push({ x: cx - 180, y: cy + 20 });
  pileLogs(cx - 150, cy + 110, 5);
  const bush = world.bushes[0];
  if (bush) {
    bush.x = player.x + 70;
    bush.y = player.y - 20;
    bush.berries = 3;
  }
  game.objective = 'Day 2 — the forest provides';
  game.toasts = [{ text: 'You survived the night!', life: 3 }];
}

function makePlacedWolf(x, y) {
  return {
    x, y, hp: 3, state: 'stalk', biteCooldown: 0, howl: 0,
    phase: 1.2, speed: 150, dead: false, face: -1,
  };
}

function nearestTreeTo(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of world.trees) {
    if (t.fallen) continue;
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

export function wolvesForNight() {
  return WOLVES_PER_NIGHT;
}
