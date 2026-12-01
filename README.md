# EMBERWOOD — a survival game

[![competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/NgademinSikil/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/NgademinSikil/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete survival game for the
[make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200)
($100 pool, 50 winners, free entry). You are Ash, a woodcutter alone in a
living forest. Gather by day, build by dusk, survive the night.

## How to play

- **Move** with WASD or the arrow keys. **Click** (or Space) to swing the axe.
- **Chop trees** for wood, **mine rocks** for stone, **pick berry bushes** for food.
- **1 — Campfire** (5 wood + 3 stone): its light holds the wolves back, and
  standing near it slowly heals you. Rain shrinks its safe circle.
- **2 — Wooden wall** (4 wood): wolves cannot pass through it.
- **3 — Torch** (2 wood): light in your hand; wolves keep their distance.
- **F — Eat**: berries first, then meat from a wolf you put down.
- **Hunger** drains as you work; an empty belly eats your health. A
  campfire, a wall and a torch are how you answer the dark.

The day is 3 minutes long: a bright morning for gathering, an orange dusk
as warning, then a night when wolves come out of the trees. Rain rolls in
on its own schedule and makes the firelight smaller. Survive as many nights
as you can — the score counts your supplies and the days you lived.

## Running it

Static files, no build step, no network. Serve `game/` with any static
server and open `game/index.html` in desktop Chrome:

```sh
cd game && python3 -m http.server 8080
```

Screenshot scenes are deterministic: open `game/index.html?shot=cover&seed=1`
(or `day`, `night`, `dawn`) to see the exact frame the screenshots were
taken from.

## Layout

- `game/src/config.js` — tuning, palette and constants
- `game/src/random.js` — seeded random numbers
- `game/src/world.js` — the forest: trees, rocks, bushes, pond, building
- `game/src/player.js` — Ash: movement, axe, health, hunger, inventory, crafting
- `game/src/wolf.js` — the wolves: stalking, circling firelight, biting
- `game/src/weather.js` — day and night, rain, drifting leaves and embers
- `game/src/render.js` — everything drawn on the canvas, HUD included
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the screenshot scenes
- `game/src/main.js` — the game loop and state machine

---

Built for the [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200?ref=ds1567x3) best survival game bounty.
