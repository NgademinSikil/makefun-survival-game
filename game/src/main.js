// EMBERWOOD — the game itself.
// One clear job: own the loop. It wires input, sky, player, wolves and the
// renderer together, keeps the camera on Ash, hands out objectives and
// toasts, and freezes a chosen moment when a screenshot is asked for.

import { GAME_NAME, VIEW_WIDTH, VIEW_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, WOLF_BITE, WOLVES_PER_NIGHT } from './config.js';
import { createWorld } from './world.js';
import { createPlayer, movePlayer, swingAxe, buildCampfire, buildWall, craftTorch, eatFood, tickNeeds, hurtPlayer, isAlive } from './player.js';
import { spawnNightWolves, updateWolf, hitWolf, wolvesAlive } from './wolf.js';
import { createSky, updateSky, phaseOf } from './weather.js';
import { createInput, endFrame, justPressed } from './input.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';
import { mulberry32 } from './random.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1);
const shotName = params.get('shot') || '';

const canvas = document.getElementById('game');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;
const ctx = canvas.getContext('2d');

const game = {
  state: 'title', // title | play | over
  world: createWorld(seed),
  player: createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2),
  wolves: [],
  sky: createSky(seed),
  camera: { x: WORLD_WIDTH / 2 - VIEW_WIDTH / 2, y: WORLD_HEIGHT / 2 - VIEW_HEIGHT / 2, locked: false },
  toasts: [],
  objective: 'Gather wood and stone before dusk',
  score: 0,
  nightSpawned: false,
  lastPhase: 'day',
  time: 0,
  input: createInput(canvas),
};

function toast(text) {
  game.toasts.push({ text, life: 3.5 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function onEvent(kind, data) {
  if (kind === 'chop') game.score += 0;
  if (kind === 'fell') toast('Timber! +3 wood');
  if (kind === 'mine') game.score += 0;
  if (kind === 'mined') toast('+2 stone');
  if (kind === 'picked') toast('+3 berries — press F to eat');
  if (kind === 'campfire') toast('Campfire built — wolves keep their distance');
  if (kind === 'wall') toast('Wall raised — it holds the wolves back');
  if (kind === 'torch') toast('Torch lit — wolves keep their distance');
  if (kind === 'ate-berry') toast('Ate berries — hunger restored');
  if (kind === 'ate-meat') toast('Ate cooked meat — a full belly');
  if (kind === 'bite') {
    hurtPlayer(game.player, WOLF_BITE, data.x, data.y);
    toast('A wolf bit you! Get to the fire!');
  }
  if (kind === 'wolf-hit') toast('The wolf yelps and staggers back');
  if (kind === 'wolf-down') toast('Wolf down! +2 meat');
}

function startGame() {
  game.state = 'play';
  toast('Day 1 — gather wood and stone before dusk');
}

function resetGame() {
  const fresh = {
    world: createWorld(seed),
    player: createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2),
    wolves: [],
    sky: createSky(seed),
    toasts: [],
    objective: 'Gather wood and stone before dusk',
    score: 0,
    nightSpawned: false,
    lastPhase: 'day',
  };
  Object.assign(game, fresh);
  game.state = 'play';
  game.camera.locked = false;
  toast('Day 1 — gather wood and stone before dusk');
}

function update(dt) {
  const { player, world, sky, input } = game;
  game.time += dt;

  if (game.state === 'title') {
    if (input.clicked) startGame();
    return;
  }
  if (game.state === 'over') {
    if (justPressed(input, 'KeyR') || input.clicked) resetGame();
    return;
  }

  // Shot mode: the moment is frozen — no clock, no wolves, no hunger.
  if (shotName) {
    for (const fire of world.campfires) fire.flame += dt;
    return;
  }

  updateSky(sky, dt, world, player);
  const phase = phaseOf(sky.time);
  if (phase !== game.lastPhase) {
    if (phase === 'dusk') {
      game.objective = 'Dusk — get to your campfire';
      toast('Dusk falls — night is coming. Light a fire!');
    }
    if (phase === 'night' && !game.nightSpawned) {
      game.nightSpawned = true;
      game.objective = 'Survive the night — stay in the light';
      toast('Night falls — the wolves are out!');
      const rng = mulberry32(seed * 1000 + sky.day);
      game.wolves = spawnNightWolves(world, player, WOLVES_PER_NIGHT, rng);
    }
    if (phase === 'day' && game.lastPhase === 'night') {
      game.nightSpawned = false;
      game.wolves = [];
      game.objective = 'Gather wood and stone before dusk';
      toast(`Day ${sky.day} — you survived the night!`);
    }
    game.lastPhase = phase;
  }

  movePlayer(player, input, dt, world);
  tickNeeds(player, world, sky.rain > 0.4, dt);

  // Axe: click, or Space. The swing can hit a tree, a rock, a bush — or a
  // wolf that got too close.
  if (input.clicked || justPressed(input, 'Space')) {
    const before = player.swing;
    swingAxe(player, world, onEvent);
    if (before <= 0) {
      // Was there a wolf in range instead of a tree?
      for (const wolf of game.wolves) {
        if (wolf.dead) continue;
        const d = Math.hypot(wolf.x - player.x, wolf.y - player.y);
        if (d < 90) hitWolf(wolf, player, onEvent);
      }
    }
  }
  if (justPressed(input, 'Digit1')) buildCampfire(player, world, onEvent);
  if (justPressed(input, 'Digit2')) buildWall(player, world, onEvent);
  if (justPressed(input, 'Digit3')) craftTorch(player, onEvent);
  if (justPressed(input, 'KeyF')) {
    if (!eatFood(player, onEvent)) toast('Nothing to eat — pick berries first');
  }

  for (const wolf of game.wolves) {
    updateWolf(wolf, player, world, sky.rain > 0.4, dt, onEvent);
  }
  game.wolves = game.wolves.filter((w) => !w.dead);

  // Bushes grow their berries back.
  for (const bush of world.bushes) {
    if (bush.berries === 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.berries = 3;
    }
  }

  // Camera follows Ash, clamped to the world.
  if (!game.camera.locked) {
    const tx = player.x - VIEW_WIDTH / 2;
    const ty = player.y - VIEW_HEIGHT / 2;
    game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 5);
    game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 5);
    game.camera.x = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, game.camera.x));
    game.camera.y = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, game.camera.y));
  }

  for (const t of game.toasts) t.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  game.score = player.wood + player.stone + player.berries + player.meat + (sky.day - 1) * 20;

  if (!isAlive(player)) {
    game.state = 'over';
  }
  endFrame(input);
}

// Screenshot mode: build the chosen moment, settle it with a few fixed
// steps so particles and flames sit naturally, then hold it still.
if (shotName) {
  game.state = 'play';
  applyShot(game, shotName, seed);
  for (let i = 0; i < 40; i++) {
    updateSky(game.sky, 1 / 60, game.world, game.player);
    for (const fire of game.world.campfires) fire.flame += 1 / 60;
  }
  // The clock is frozen from here: the shot must not drift.
  drawGame(ctx, game, performance.now());
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    drawGame(ctx, game, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

document.title = GAME_NAME;
