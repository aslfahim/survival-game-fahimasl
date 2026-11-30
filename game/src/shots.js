// Deterministic screenshot staging for Cinderwild. Each `?shot=` scene plays the
// real game forward from the fixed seed with a scripted autopilot — real movement,
// real gathering, real crafting, real wolves — then freezes on one frame. Nothing
// here is a mock: the staged frame is rendered by the same renderer as live play.

import { distance } from './rng.js';
import { nearestNodeOfKind } from './world.js';
import { gatherTick, craft, RECIPES } from './player.js';
import { createWolf } from './wolves.js';

const DT = 1 / 60;

// Drive the player toward a point for up to `seconds`, using the real update step.
function walkTo(state, update, x, y, seconds) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const d = distance(state.player.x, state.player.y, x, y);
    if (d < 14) break;
    state.input.moveTarget = { x, y };
    update(state, DT);
  }
  state.input.moveTarget = null;
}

// Walk to the nearest node of a kind and harvest nodes of that kind until the
// time budget runs out or `maxHits` resource hits have been landed, using the
// real gather rule (hold the action button in range). Returns the hit count.
function harvestNearest(state, update, kind, seconds, maxHits) {
  const steps = Math.floor(seconds / DT);
  let hits = 0;
  for (let i = 0; i < steps; i++) {
    if (hits >= maxHits) return hits;
    const node = nearestNodeOfKind(state.world, state.player.x, state.player.y, kind, 4000);
    if (!node) return hits;
    const d = distance(state.player.x, state.player.y, node.x, node.y);
    if (d > 70) {
      state.input.moveTarget = { x: node.x, y: node.y };
      update(state, DT);
      continue;
    }
    state.input.moveTarget = null;
    state.input.action = true;
    state.input.gatherTarget = node;
    const before = node.hp;
    update(state, DT);
    state.input.action = false;
    state.input.gatherTarget = null;
    if (node.hp < before) hits += 1;
  }
  return hits;
}

function idle(state, update, seconds) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i++) update(state, DT);
}

// Day scene: the survivor has gathered a little wood and stands by an emberwood
// grove in bright daylight, HUD and inventory visible.
export function stageStart(state, update) {
  state.status = 'playing';
  state.player.x = 1300;
  state.player.y = 1150;
  harvestNearest(state, update, 'tree', 14, 3);
  harvestNearest(state, update, 'bush', 8, 4);
  state.cycleT = 0.12;
  idle(state, update, 0.4);
}

// Mid-play scene: mid-chop on a basalt rock at noon, pockets already half full.
export function stagePlay(state, update) {
  state.status = 'playing';
  state.player.x = 1300;
  state.player.y = 1150;
  harvestNearest(state, update, 'tree', 12, 6);
  harvestNearest(state, update, 'rock', 10, 3);
  // Leave the survivor mid-swing on the next rock for the frame.
  const node = nearestNodeOfKind(state.world, state.player.x, state.player.y, 'rock', 4000);
  if (node) {
    walkTo(state, update, node.x, node.y, 6);
    state.input.action = true;
    update(state, DT);
    update(state, DT);
    update(state, DT);
  }
  state.cycleT = 0.3;
}

// Night scene: deep night, a campfire burning, the torch lit, two ash-wolves
// circling the firelight at the edge of the dark.
export function stageNight(state, update) {
  state.status = 'playing';
  state.player.x = 1300;
  state.player.y = 1150;
  harvestNearest(state, update, 'tree', 14, 6);
  harvestNearest(state, update, 'rock', 12, 6);
  walkTo(state, update, 1300, 1150, 8);
  craft(state.player, RECIPES[1], state);
  craft(state.player, RECIPES[0], state);
  state.player.torchLit = true;
  state.cycleT = 0.78;
  const fire = state.fires[0];
  if (fire) {
    state.wolves.push(createWolf(fire.x + fire.r + 40, fire.y - 30));
    state.wolves.push(createWolf(fire.x - fire.r - 50, fire.y + 60));
    state.wolves[0].circleDir = 1;
    state.wolves[1].circleDir = -1;
  }
  idle(state, update, 1.2);
}

// Build scene: shelter raised beside a campfire in the morning light, inventory
// full, the survivor home at last.
export function stageBuild(state, update) {
  state.status = 'playing';
  state.player.x = 1300;
  state.player.y = 1150;
  harvestNearest(state, update, 'tree', 26, 12);
  harvestNearest(state, update, 'rock', 24, 9);
  harvestNearest(state, update, 'bush', 8, 4);
  walkTo(state, update, 1300, 1150, 8);
  craft(state.player, RECIPES[1], state);
  craft(state.player, RECIPES[2], state);
  craft(state.player, RECIPES[0], state);
  state.player.torchLit = true;
  const shelter = state.shelters[0];
  if (shelter) walkTo(state, update, shelter.x - 40, shelter.y + 60, 4);
  state.cycleT = 0.08;
  idle(state, update, 0.4);
}

export const SHOTS = { start: stageStart, play: stagePlay, night: stageNight, build: stageBuild };
