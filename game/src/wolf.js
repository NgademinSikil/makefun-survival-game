// EMBERWOOD — the wolves.
// One clear job: how a wolf hunts. Wolves come out at night, stalk Ash,
// circle outside a campfire's light, and bite when they get close. An axe
// swing drives one off; three good hits put it down for good.

import {
  WOLF_SPEED,
  WOLF_HP,
  WOLF_BITE,
  WOLF_ATTACK_RANGE,
  WOLF_BITE_COOLDOWN,
  CAMPFIRE_LIGHT,
  WORLD_WIDTH,
  WORLD_HEIGHT,
} from './config.js';
import { insideFirelight, blockedByWall } from './world.js';

export function createWolf(x, y) {
  return {
    x,
    y,
    hp: WOLF_HP,
    state: 'stalk', // stalk | circle | attack | flee | dead
    biteCooldown: 0,
    howl: 0, // seconds left of the howl pose after spawning
    phase: Math.random() * Math.PI * 2,
    speed: WOLF_SPEED * (0.9 + Math.random() * 0.25),
    dead: false,
  };
}

export function spawnNightWolves(world, player, count, rng) {
  const wolves = [];
  for (let i = 0; i < count; i++) {
    // Spawn at the world's edge, on the side away from the campfire so the
    // player sees them coming across open ground.
    const side = Math.floor(rng() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = rng() * WORLD_WIDTH; y = 60; }
    if (side === 1) { x = rng() * WORLD_WIDTH; y = WORLD_HEIGHT - 60; }
    if (side === 2) { x = 60; y = rng() * WORLD_HEIGHT; }
    if (side === 3) { x = WORLD_WIDTH - 60; y = rng() * WORLD_HEIGHT; }
    const wolf = createWolf(x, y);
    wolf.howl = 1.4;
    wolves.push(wolf);
  }
  return wolves;
}

// One wolf, one tick. `raining` shrinks the firelight it must respect.
export function updateWolf(wolf, player, world, raining, dt, onEvent) {
  if (wolf.dead) return;
  wolf.phase += dt * 6;
  if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
  if (wolf.howl > 0) {
    wolf.howl -= dt;
    return; // a newly spawned wolf howls before it hunts
  }

  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fire = insideFirelight(world, wolf.x, wolf.y, raining);
  const playerFire = insideFirelight(world, player.x, player.y, raining);

  if (fire) {
    // Inside the firelight a wolf will not hunt: it backs out to the edge
    // and circles there, waiting for the fire to die or the rain to come.
    wolf.state = 'circle';
    const fx = fire.x - wolf.x;
    const fy = fire.y - wolf.y;
    const fd = Math.hypot(fx, fy) || 1;
    const edge = fire.light * (raining ? 0.75 : 1) + 26;
    const tx = fire.x + (fx / fd) * edge;
    const ty = fire.y + (fy / fd) * edge;
    // Circle slowly around the fire instead of standing still.
    const tangent = Math.sin(wolf.phase * 0.4) * 0.6;
    moveToward(wolf, tx + -fy * tangent * 0.3, ty + fx * tangent * 0.3, wolf.speed * 0.55, world, dt);
    return;
  }

  if (playerFire && dist < 320) {
    // Ash is safe by the fire: the wolf prowls at the light's edge.
    wolf.state = 'circle';
    const px = player.x - wolf.x;
    const py = player.y - wolf.y;
    const pd = Math.hypot(px, py) || 1;
    const edge = playerFire.light * (raining ? 0.75 : 1) + 30;
    moveToward(wolf, player.x - (px / pd) * edge, player.y - (py / pd) * edge, wolf.speed * 0.7, world, dt);
    return;
  }

  // Open ground: stalk Ash. A torch keeps a wolf at arm's length.
  wolf.state = 'stalk';
  if (player.torch && dist < 110) {
    const nx = wolf.x - (dx / dist) * wolf.speed * dt;
    const ny = wolf.y - (dy / dist) * wolf.speed * dt;
    if (!blockedByWall(world, wolf.x, wolf.y, nx, ny)) {
      wolf.x = nx;
      wolf.y = ny;
    }
    return;
  }
  if (dist <= WOLF_ATTACK_RANGE) {
    wolf.state = 'attack';
    if (wolf.biteCooldown <= 0) {
      wolf.biteCooldown = WOLF_BITE_COOLDOWN;
      onEvent('bite', wolf);
    }
    return;
  }
  moveToward(wolf, player.x, player.y, wolf.speed, world, dt);
}

function moveToward(wolf, tx, ty, speed, world, dt) {
  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  if (Math.abs(dx) > 4) wolf.face = dx > 0 ? 1 : -1;
  const nx = wolf.x + (dx / d) * speed * dt;
  const ny = wolf.y + (dy / d) * speed * dt;
  if (!blockedByWall(world, wolf.x, wolf.y, nx, ny)) {
    wolf.x = Math.max(24, Math.min(WORLD_WIDTH - 24, nx));
    wolf.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, ny));
  }
}

// An axe swing landing on a wolf: it yelps, staggers back, and at 0 HP it
// falls and leaves meat behind.
export function hitWolf(wolf, player, onEvent) {
  if (wolf.dead) return false;
  wolf.hp -= 1;
  const dx = wolf.x - player.x;
  const dy = wolf.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  wolf.x = Math.max(24, Math.min(WORLD_WIDTH - 24, wolf.x + (dx / d) * 42));
  wolf.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, wolf.y + (dy / d) * 42));
  if (wolf.hp <= 0) {
    wolf.dead = true;
    wolf.state = 'dead';
    player.meat += 2;
    onEvent('wolf-down', wolf);
  } else {
    wolf.state = 'flee';
    onEvent('wolf-hit', wolf);
  }
  return true;
}

export function wolvesAlive(wolves) {
  return wolves.filter((w) => !w.dead).length;
}
