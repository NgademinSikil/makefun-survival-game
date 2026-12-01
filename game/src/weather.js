// EMBERWOOD — day, night and weather.
// One clear job: the clock. The sun and moon cross the sky, dusk warns the
// player that night is coming, rain rolls in on its own schedule, and the
// particles (leaves, embers, rain, fireflies) drift through the air.

import { DAY_LENGTH, DAY_FRACTION, DUSK_FRACTION } from './config.js';
import { mulberry32, range } from './random.js';

export function createSky(seed) {
  return {
    time: 0.06, // start on a bright morning, day 1
    day: 1,
    rain: 0, // 0 dry .. 1 pouring
    rainTarget: 0,
    nextRainIn: 42,
    particles: [],
    rng: mulberry32(seed + 77),
  };
}

// 0.00-0.56 day, 0.56-0.67 dusk, 0.67-1.00 night.
export function phaseOf(time) {
  if (time < DAY_FRACTION) return 'day';
  if (time < DUSK_FRACTION) return 'dusk';
  return 'night';
}

export function phaseName(time) {
  const phase = phaseOf(time);
  if (phase === 'day') return 'Day';
  if (phase === 'dusk') return 'Dusk';
  return 'Night';
}

// How dark the world is right now: 0 in full daylight, 1 at midnight.
export function darkness(time) {
  if (time < DAY_FRACTION) return 0;
  if (time < DUSK_FRACTION) return (time - DAY_FRACTION) / (DUSK_FRACTION - DAY_FRACTION) * 0.45;
  const nightT = (time - DUSK_FRACTION) / (1 - DUSK_FRACTION);
  return 0.45 + 0.55 * Math.sin(Math.min(1, nightT) * Math.PI * 0.5);
}

// Sun angle across the sky (0 sunrise, 0.5 noon, 1 sunset) for the dial.
export function sunPosition(time) {
  if (time < DUSK_FRACTION) return time / DUSK_FRACTION;
  return -1; // the sun is down
}

export function moonPosition(time) {
  if (time < DUSK_FRACTION) return -1;
  return (time - DUSK_FRACTION) / (1 - DUSK_FRACTION);
}

export function updateSky(sky, dt, world, player) {
  sky.time += dt / DAY_LENGTH;
  if (sky.time >= 1) {
    sky.time -= 1;
    sky.day += 1;
  }
  // Rain arrives in waves and leaves on its own.
  sky.nextRainIn -= dt;
  if (sky.nextRainIn <= 0) {
    sky.rainTarget = sky.rainTarget > 0.5 ? 0 : 1;
    sky.nextRainIn = sky.rainTarget > 0.5 ? range(sky.rng, 14, 24) : range(sky.rng, 40, 85);
  }
  sky.rain += (sky.rainTarget - sky.rain) * Math.min(1, dt * 0.5);

  // Ambient particles: drifting leaves by day, fireflies and embers at night.
  const phase = phaseOf(sky.time);
  const spawnChance = phase === 'night' ? 0.5 : 0.25;
  if (sky.rng() < spawnChance * dt * 60 * 0.12) {
    sky.particles.push(spawnParticle(sky, world, player, phase));
  }
  for (const p of sky.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.wobble += dt * 3;
  }
  sky.particles = sky.particles.filter((p) => p.life > 0);
}

function spawnParticle(sky, world, player, phase) {
  const cx = player.x;
  const cy = player.y;
  if (phase === 'night') {
    // Fireflies hover near the campfire; embers rise out of it.
    const fire = world.campfires[0];
    if (fire && sky.rng() < 0.5) {
      return {
        kind: 'ember', x: fire.x + range(sky.rng, -14, 14), y: fire.y - 6,
        vx: range(sky.rng, -8, 8), vy: range(sky.rng, -46, -22),
        life: range(sky.rng, 0.6, 1.4), wobble: 0, size: range(sky.rng, 2, 4),
      };
    }
    return {
      kind: 'firefly', x: cx + range(sky.rng, -380, 380), y: cy + range(sky.rng, -240, 240),
      vx: range(sky.rng, -12, 12), vy: range(sky.rng, -8, 8),
      life: range(sky.rng, 2, 4), wobble: range(sky.rng, 0, 6), size: 2.5,
    };
  }
  return {
    kind: 'leaf', x: cx + range(sky.rng, -420, 420), y: cy + range(sky.rng, -260, 240),
    vx: range(sky.rng, -24, -8), vy: range(sky.rng, 12, 26),
    life: range(sky.rng, 3, 6), wobble: range(sky.rng, 0, 6), size: range(sky.rng, 3, 5),
  };
}

// Rain streaks for the current frame, placed around the camera view.
export function rainStreaks(sky, camX, camY, viewW, viewH) {
  if (sky.rain < 0.05) return [];
  const count = Math.floor(90 * sky.rain);
  const streaks = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 2654435761) % 100000;
    const x = camX + ((seed * 37 + Math.floor(performance.now() / 16) * 7) % (viewW + 80)) - 40;
    const y = camY + ((seed * 91 + Math.floor(performance.now() / 16) * 23) % (viewH + 40)) - 20;
    streaks.push({ x, y, len: 16 + (seed % 10) });
  }
  return streaks;
}
