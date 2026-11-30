// World generation for Cinderwild: a volcanic ash island with a smoking volcano,
// emberwood trees, basalt rocks and ashberry bushes scattered across dark ash soil.
// Everything is placed from the seeded rng, so the same seed builds the same island.

import { makeRng, range, clamp, distance } from './rng.js';

export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;
export const VOLCANO = { x: 1300, y: 430, r: 230 };

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [];
  const patches = [];
  const cracks = [];

  const farFromVolcano = (x, y, margin) =>
    distance(x, y, VOLCANO.x, VOLCANO.y) > VOLCANO.r + margin;
  const farFromSpawn = (x, y) => distance(x, y, WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 200) > 180;

  // Emberwood trees: the main source of wood. Clustered in small groves.
  for (let grove = 0; grove < 14; grove++) {
    const gx = range(rng, 120, WORLD_WIDTH - 120);
    const gy = range(rng, 120, WORLD_HEIGHT - 120);
    const count = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      const x = clamp(gx + range(rng, -130, 130), 60, WORLD_WIDTH - 60);
      const y = clamp(gy + range(rng, -110, 110), 60, WORLD_HEIGHT - 60);
      if (!farFromVolcano(x, y, 20) || !farFromSpawn(x, y)) continue;
      nodes.push({ kind: 'tree', x, y, hp: 3, maxHp: 3, regrow: 0, sway: rng() * Math.PI * 2 });
    }
  }
  // Basalt rocks: the source of stone, often near the volcano's skirt.
  for (let i = 0; i < 52; i++) {
    const nearVolcano = rng() < 0.45;
    const x = nearVolcano
      ? clamp(VOLCANO.x + range(rng, -520, 520), 60, WORLD_WIDTH - 60)
      : range(rng, 80, WORLD_WIDTH - 80);
    const y = nearVolcano
      ? clamp(VOLCANO.y + range(rng, -420, 560), 60, WORLD_HEIGHT - 60)
      : range(rng, 80, WORLD_HEIGHT - 80);
    if (!farFromVolcano(x, y, 0) || !farFromSpawn(x, y)) continue;
    nodes.push({ kind: 'rock', x, y, hp: 3, maxHp: 3, regrow: 0, size: range(rng, 0.8, 1.3) });
  }
  // Ashberry bushes: food, scattered everywhere.
  for (let i = 0; i < 46; i++) {
    const x = range(rng, 80, WORLD_WIDTH - 80);
    const y = range(rng, 80, WORLD_HEIGHT - 80);
    if (!farFromVolcano(x, y, 10) || !farFromSpawn(x, y)) continue;
    nodes.push({ kind: 'bush', x, y, hp: 2, maxHp: 2, regrow: 0, size: range(rng, 0.8, 1.2) });
  }
  // Ground decoration: ash drifts and glowing lava cracks near the volcano.
  for (let i = 0; i < 240; i++) {
    patches.push({
      x: range(rng, 40, WORLD_WIDTH - 40),
      y: range(rng, 40, WORLD_HEIGHT - 40),
      r: range(rng, 14, 60),
      shade: rng(),
    });
  }
  for (let i = 0; i < 26; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = VOLCANO.r + range(rng, 10, 260);
    cracks.push({
      x: VOLCANO.x + Math.cos(angle) * dist,
      y: VOLCANO.y + Math.sin(angle) * dist * 0.8,
      len: range(rng, 30, 90),
      angle: rng() * Math.PI,
    });
  }
  return { seed, nodes, patches, cracks };
}

// A node that was harvested regrows after its timer runs out.
export function updateNodes(world, dt) {
  for (const node of world.nodes) {
    if (node.hp <= 0) {
      node.regrow -= dt;
      if (node.regrow <= 0) node.hp = node.maxHp;
    }
  }
}

export function nearestNode(world, x, y, maxDist) {
  return nearestNodeOfKind(world, x, y, null, maxDist);
}

export function nearestNodeOfKind(world, x, y, kind, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    if (kind !== null && node.kind !== kind) continue;
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}
