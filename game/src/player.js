// EMBERWOOD — the player: Ash, a woodcutter.
// One clear job: movement, the axe, health and hunger, the inventory, and
// everything Ash can build or craft from what was gathered.

import {
  PLAYER_SPEED,
  PLAYER_RADIUS,
  AXE_RANGE,
  AXE_SWING_TIME,
  TREE_HITS,
  ROCK_HITS,
  WOOD_PER_TREE,
  STONE_PER_ROCK,
  BERRIES_PER_BUSH,
  CAMPFIRE_WOOD,
  CAMPFIRE_STONE,
  CAMPFIRE_LIGHT,
  WALL_WOOD,
  TORCH_WOOD,
  MAX_HEALTH,
  HUNGER_MAX,
  HUNGER_DRAIN_PER_SECOND,
  HUNGER_STARVE_PER_SECOND,
  BERRY_HUNGER,
  BERRY_HEALTH,
  MEAT_HUNGER,
  MEAT_HEALTH,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from './config.js';
import { nearestNode, nodeRadius, insideFirelight } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: 1, // -1 left, 1 right
    moving: false,
    walkPhase: 0,
    health: MAX_HEALTH,
    hunger: HUNGER_MAX,
    wood: 0,
    stone: 0,
    berries: 0,
    meat: 0,
    torch: false,
    swing: 0, // seconds left of the current axe swing
    swingTarget: null,
    hurtFlash: 0,
    eatFlash: 0,
    steps: 0,
  };
}

export function movePlayer(player, input, dt, world) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
  const nx = player.x + dx * PLAYER_SPEED * dt;
  const ny = player.y + dy * PLAYER_SPEED * dt;
  // Trees and rocks are solid; the pond is wadeable but slow.
  const blocked = world.trees.some((t) => !t.fallen && Math.hypot(t.x - nx, t.y - ny) < 30)
    || world.rocks.some((r) => !r.gone && Math.hypot(r.x - nx, r.y - ny) < 28);
  if (!blocked) {
    player.x = Math.max(24, Math.min(WORLD_WIDTH - 24, nx));
    player.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, ny));
    player.walkPhase += dt * 10;
    player.steps += dt * PLAYER_SPEED;
  }
}

// Swing the axe at whatever gatherable is in reach in front of Ash.
export function swingAxe(player, world, onEvent) {
  if (player.swing > 0) return;
  player.swing = AXE_SWING_TIME;
  const reach = AXE_RANGE + PLAYER_RADIUS;
  const target = nearestNode(world, player.x, player.y, reach);
  player.swingTarget = target;
  if (!target) return;
  const { node, kind } = target;
  if (kind === 'tree') {
    node.hits += 1;
    onEvent('chop', node);
    if (node.hits >= TREE_HITS) {
      node.fallen = true;
      player.wood += WOOD_PER_TREE;
      onEvent('fell', node);
    }
  } else if (kind === 'rock') {
    node.hits += 1;
    onEvent('mine', node);
    if (node.hits >= ROCK_HITS) {
      node.gone = true;
      player.stone += STONE_PER_ROCK;
      onEvent('mined', node);
    }
  } else if (kind === 'bush') {
    node.berries = 0;
    node.regrow = 45; // berries grow back after 45 seconds
    player.berries += BERRIES_PER_BUSH;
    onEvent('picked', node);
  }
}

// What the axe is aimed at right now (for the highlight ring).
export function axeTarget(player, world) {
  return nearestNode(world, player.x, player.y, AXE_RANGE + PLAYER_RADIUS);
}

export function canBuildCampfire(player) {
  return player.wood >= CAMPFIRE_WOOD && player.stone >= CAMPFIRE_STONE;
}

export function buildCampfire(player, world, onEvent) {
  if (!canBuildCampfire(player)) return false;
  player.wood -= CAMPFIRE_WOOD;
  player.stone -= CAMPFIRE_STONE;
  const fx = player.x + player.facing * 64;
  const fy = player.y + 30;
  world.campfires.push({ x: fx, y: fy, light: CAMPFIRE_LIGHT, flame: 0 });
  world.woodPiles.push({ x: player.x - player.facing * 46, y: player.y + 44, logs: 5 });
  onEvent('campfire', { x: fx, y: fy });
  return true;
}

export function canBuildWall(player) {
  return player.wood >= WALL_WOOD;
}

export function buildWall(player, world, onEvent) {
  if (!canBuildWall(player)) return false;
  player.wood -= WALL_WOOD;
  const wx = player.x + player.facing * 70;
  const wy = player.y + 26;
  world.walls.push({ x: wx, y: wy });
  onEvent('wall', { x: wx, y: wy });
  return true;
}

export function canCraftTorch(player) {
  return !player.torch && player.wood >= TORCH_WOOD;
}

export function craftTorch(player, onEvent) {
  if (!canCraftTorch(player)) return false;
  player.wood -= TORCH_WOOD;
  player.torch = true;
  onEvent('torch', null);
  return true;
}

// Eat the best food on hand: berries first, then meat.
export function eatFood(player, onEvent) {
  if (player.berries > 0) {
    player.berries -= 1;
    player.hunger = Math.min(HUNGER_MAX, player.hunger + BERRY_HUNGER);
    player.health = Math.min(MAX_HEALTH, player.health + BERRY_HEALTH);
    player.eatFlash = 0.6;
    onEvent('ate-berry', null);
    return true;
  }
  if (player.meat > 0) {
    player.meat -= 1;
    player.hunger = Math.min(HUNGER_MAX, player.hunger + MEAT_HUNGER);
    player.health = Math.min(MAX_HEALTH, player.health + MEAT_HEALTH);
    player.eatFlash = 0.6;
    onEvent('ate-meat', null);
    return true;
  }
  return false;
}

// Hunger ticks down; an empty belly eats health. Standing by a campfire
// warms Ash up and slowly mends wounds.
export function tickNeeds(player, world, raining, dt) {
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN_PER_SECOND * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - HUNGER_STARVE_PER_SECOND * dt);
  }
  const fire = insideFirelight(world, player.x, player.y, raining);
  if (fire && player.health < MAX_HEALTH) {
    player.health = Math.min(MAX_HEALTH, player.health + 2.5 * dt);
  }
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.eatFlash > 0) player.eatFlash -= dt;
  if (player.swing > 0) {
    player.swing -= dt;
    if (player.swing <= 0) {
      player.swing = 0;
      player.swingTarget = null;
    }
  }
}

export function hurtPlayer(player, amount, fromX, fromY) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  // A bite shoves Ash away from the wolf.
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const len = Math.hypot(dx, dy) || 1;
  player.x = Math.max(24, Math.min(WORLD_WIDTH - 24, player.x + (dx / len) * 26));
  player.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, player.y + (dy / len) * 26));
}

export function isAlive(player) {
  return player.health > 0;
}
