# Cinderwild — Volcanic Ash-Island Survival

Survive the volcanic ash-island. Gather emberwood and basalt, build a campfire
and an ash shelter, and outlast the ash-wolves that hunt after dark.

Entry for the make.fun bounty **Make the best survival game**:
https://make.fun/bounty/best-survival-game-20261130-2200

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
HTTP server). Keyboard and mouse.

- **WASD / Arrow keys** — move. **Mouse click** — walk somewhere, or walk to a
  tree, rock or bush and harvest it.
- **SPACE** — chop the nearest tree, rock or bush; swing the hatchet at a wolf
  when one is close.
- **1** — craft a Torch (1 Emberwood). **T** — light / douse it. Firelight
  holds the ash-wolves back.
- **2** — build a Campfire (3 Emberwood + 2 Basalt). Wolves circle its light
  instead of biting.
- **3** — raise an Ash Shelter (5 Emberwood + 4 Basalt). Rest near it at night
  to heal faster.
- **4** — eat an Ashberry (+30 hunger).

Health drains when you starve, and slowly returns while you are fed. Wolves
prowl in at nightfall and melt away at dawn. Build a shelter and survive
3 nights to win.

## The island

- **Emberwood trees** — orange canopies, the source of wood.
- **Basalt rocks** — grey stone, the source of building stone.
- **Ashberry bushes** — purple berries, the only food on the island.
- **The volcano** — too hot to climb, its cracks glow through the ash.
- **Ash-wolves** — grey hunters with ember eyes. Two hatchet hits drive one
  off; a slain wolf drops ashberries.

## Files

- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `main.js` (state, loop, input), `world.js` (island generation),
  `player.js` (movement, gathering, crafting, hunger), `wolves.js` (the threat),
  `render.js` (drawing, night lighting, HUD), `rng.js` (seeded random),
  `audio.js` (synthesized sound effects), `shots.js` (deterministic
  `?shot=` scenes for the screenshots).
- `screenshots/` — renders of the game itself: day gathering, night with the
  wolves at the campfire, and the finished shelter.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json`.

## License

MIT. See `LICENSE`.
