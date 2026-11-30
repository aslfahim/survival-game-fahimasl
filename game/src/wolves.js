// Ash-wolves: the threat. They prowl in at nightfall, circle any firelight, and
// close in to bite when the dark is on their side. A lit torch or a campfire
// holds them at the edge of the light; two hits with the survivor's hatchet
// drive one off, and a slain wolf drops ashberries.

import { distance, clamp } from './rng.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

export function createWolf(x, y) {
  return {
    x, y, hp: 2, speed: 96,
    biteCooldown: 0, state: 'stalk', circleDir: Math.random() < 0.5 ? 1 : -1,
    flash: 0, lunge: 0,
  };
}

export function spawnNightWolves(state, count) {
  const rng = state.rng;
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 620 + rng() * 260;
    const x = clamp(state.player.x + Math.cos(angle) * dist, 60, WORLD_WIDTH - 60);
    const y = clamp(state.player.y + Math.sin(angle) * dist, 60, WORLD_HEIGHT - 60);
    state.wolves.push(createWolf(x, y));
  }
}

// The nearest light that repels wolves: a campfire, a shelter's hearth, or the
// survivor's own lit torch.
export function nearestLight(state, x, y) {
  let best = null;
  let bestEdge = Infinity;
  for (const fire of state.fires) {
    const edge = distance(x, y, fire.x, fire.y) - fire.r;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = { x: fire.x, y: fire.y, r: fire.r };
    }
  }
  for (const shelter of state.shelters) {
    const edge = distance(x, y, shelter.x, shelter.y) - 170;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = { x: shelter.x, y: shelter.y, r: 170 };
    }
  }
  if (state.player.torchLit && state.player.torches > 0) {
    const edge = distance(x, y, state.player.x, state.player.y) - 120;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = { x: state.player.x, y: state.player.y, r: 120 };
    }
  }
  return best;
}

export function updateWolves(state, dt) {
  const player = state.player;
  for (const wolf of state.wolves) {
    if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.lunge > 0) wolf.lunge -= dt;
    const light = nearestLight(state, wolf.x, wolf.y);
    const dPlayer = distance(wolf.x, wolf.y, player.x, player.y);
    const inLight = light !== null && distance(wolf.x, wolf.y, light.x, light.y) < light.r + 6;
    if (inLight) {
      // Circle the firelight, snarling, waiting for the flame to die.
      wolf.state = 'circle';
      const dx = wolf.x - light.x;
      const dy = wolf.y - light.y;
      const d = Math.hypot(dx, dy) || 1;
      const target = light.r + 26;
      const radial = (target - d) * 0.9;
      const tangent = wolf.circleDir * 62;
      wolf.x += ((dx / d) * radial + (-dy / d) * tangent) * dt;
      wolf.y += ((dy / d) * radial + (dx / d) * tangent) * dt;
      continue;
    }
    wolf.state = 'stalk';
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = dPlayer < 240 ? wolf.speed * 1.35 : wolf.speed;
    wolf.x += (dx / d) * speed * dt;
    wolf.y += (dy / d) * speed * dt;
    if (dPlayer < 36 && wolf.biteCooldown <= 0) {
      wolf.biteCooldown = 1.6;
      wolf.lunge = 0.25;
      player.hp = clamp(player.hp - 10, 0, 100);
      player.hurtFlash = 0.5;
      state.shake = 7;
      state.messages.push({ text: 'Bitten by an ash-wolf! (-10 health)', born: state.animTime });
    }
  }
  // Remove the slain; each one drops ashberries where it fell.
  for (let i = state.wolves.length - 1; i >= 0; i--) {
    const wolf = state.wolves[i];
    if (wolf.hp > 0) continue;
    state.wolves.splice(i, 1);
    state.kills += 1;
    state.pickups.push({ kind: 'berry', x: wolf.x - 12, y: wolf.y + 6 });
    state.pickups.push({ kind: 'berry', x: wolf.x + 14, y: wolf.y - 4 });
    state.messages.push({ text: 'Ash-wolf driven off! It dropped ashberries', born: state.animTime });
  }
}

// The survivor's hatchet swing: hits the nearest wolf in range.
export function attackWolves(state) {
  const player = state.player;
  if (player.attackCooldown > 0) return;
  player.attackCooldown = 0.45;
  let best = null;
  let bestDist = 78;
  for (const wolf of state.wolves) {
    const d = distance(player.x, player.y, wolf.x, wolf.y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  if (!best) return;
  best.hp -= 1;
  best.flash = 0.25;
  const dx = best.x - player.x;
  const dy = best.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  best.x += (dx / d) * 70;
  best.y += (dy / d) * 70;
  state.shake = 4;
}
