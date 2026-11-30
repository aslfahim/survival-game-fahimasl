// The survivor: movement, gathering, crafting, eating, health and hunger.
// Crafting answers danger: a torch and a campfire push ash-wolves back, a shelter
// is the safe place to wait out the night. Every craft spends one resource to
// save another — wood and stone against health.

import { clamp, distance } from './rng.js';
import { WORLD_WIDTH, WORLD_HEIGHT, VOLCANO } from './world.js';

export const RECIPES = [
  { key: '1', name: 'Torch', cost: { wood: 1 }, text: '1 Emberwood — light that holds wolves back' },
  { key: '2', name: 'Campfire', cost: { wood: 3, basalt: 2 }, text: '3 Wood + 2 Basalt — a ring of safety' },
  { key: '3', name: 'Ash Shelter', cost: { wood: 5, basalt: 4 }, text: '5 Wood + 4 Basalt — sleep safe, heal faster' },
];

export function createPlayer(x, y) {
  return {
    x, y, radius: 16,
    facing: 1, moving: false,
    hp: 100, hunger: 100,
    wood: 0, basalt: 0, berry: 0, torches: 0,
    torchLit: false,
    chopTarget: null, chopProgress: 0,
    attackCooldown: 0, hurtFlash: 0,
    walkPhase: 0,
  };
}

export function movePlayer(player, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (input.moveTarget) {
    const d = distance(player.x, player.y, input.moveTarget.x, input.moveTarget.y);
    if (d > 12) {
      dx = (input.moveTarget.x - player.x) / d;
      dy = (input.moveTarget.y - player.y) / d;
    } else {
      input.moveTarget = null;
    }
  }
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len > 0) {
    const speed = 175;
    dx /= len;
    dy /= len;
    player.x += dx * speed * dt;
    player.y += dy * speed * dt;
    if (Math.abs(dx) > 0.2) player.facing = dx > 0 ? 1 : -1;
    player.walkPhase += dt * 10;
  }
  player.x = clamp(player.x, 30, WORLD_WIDTH - 30);
  player.y = clamp(player.y, 30, WORLD_HEIGHT - 30);
  // The volcano's cone is too hot to climb.
  const dv = distance(player.x, player.y, VOLCANO.x, VOLCANO.y);
  if (dv < VOLCANO.r * 0.82 && dv > 0.01) {
    const push = (VOLCANO.r * 0.82 - dv) / dv;
    player.x += (player.x - VOLCANO.x) * push;
    player.y += (player.y - VOLCANO.y) * push;
  }
}

// Gathering: hold the action button near a node to harvest it. Each hit takes
// 0.45 s; a tree gives emberwood, a rock basalt, a bush ashberries.
export function gatherTick(player, node, dt) {
  if (!node) {
    player.chopTarget = null;
    player.chopProgress = 0;
    return null;
  }
  if (player.chopTarget !== node) {
    player.chopTarget = node;
    player.chopProgress = 0;
  }
  player.chopProgress += dt;
  if (player.chopProgress < 0.45) return null;
  player.chopProgress = 0;
  node.hp -= 1;
  if (node.hp <= 0) node.regrow = 45;
  if (node.kind === 'tree') {
    player.wood += 1;
    return { got: 'wood', label: '+1 Emberwood' };
  }
  if (node.kind === 'rock') {
    player.basalt += 1;
    return { got: 'basalt', label: '+1 Basalt' };
  }
  player.berry += 2;
  return { got: 'berry', label: '+2 Ashberry' };
}

export function canAfford(player, cost) {
  if ((cost.wood ?? 0) > player.wood) return false;
  if ((cost.basalt ?? 0) > player.basalt) return false;
  return true;
}

export function craft(player, recipe, state) {
  if (!canAfford(player, recipe.cost)) return `${recipe.name}: not enough materials`;
  player.wood -= recipe.cost.wood ?? 0;
  player.basalt -= recipe.cost.basalt ?? 0;
  if (recipe.name === 'Torch') {
    player.torches += 1;
    player.torchLit = true;
    return 'Torch crafted — press T to douse or relight it';
  }
  if (recipe.name === 'Campfire') {
    state.fires.push({ x: player.x + player.facing * 46, y: player.y + 26, r: 210, kind: 'campfire' });
    return 'Campfire built — wolves keep their distance from its light';
  }
  state.shelters.push({ x: player.x + player.facing * 70, y: player.y + 30 });
  return 'Ash Shelter raised — rest here at night to heal';
}

export function eatBerry(player) {
  if (player.berry <= 0) return 'No ashberries — pick them from the purple bushes';
  if (player.hunger >= 100) return 'Already full';
  player.berry -= 1;
  player.hunger = clamp(player.hunger + 30, 0, 100);
  return 'Ate an ashberry (+30 hunger)';
}

// Hunger drains; a fed survivor slowly heals, a starving one wastes away.
export function vitalsTick(player, dt, sheltered) {
  player.hunger = clamp(player.hunger - dt * 0.34, 0, 100);
  if (player.hunger <= 0) {
    player.hp = clamp(player.hp - dt * 2.2, 0, 100);
  } else if (player.hunger > 45) {
    player.hp = clamp(player.hp + dt * (sheltered ? 2.4 : 1.0), 0, 100);
  }
  if (player.attackCooldown > 0) player.attackCooldown -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

export function inventorySlots(player) {
  return [
    { key: 'Wood', label: 'Emberwood', count: player.wood, color: '#e07830' },
    { key: 'Basalt', label: 'Basalt', count: player.basalt, color: '#9aa3ad' },
    { key: 'Berry', label: 'Ashberry', count: player.berry, color: '#b678e0' },
    { key: 'Torch', label: 'Torch', count: player.torches, color: '#ffb347' },
    { key: 'Fire', label: 'Campfire', count: 0, color: '#ff5a2a', fires: true },
  ];
}
