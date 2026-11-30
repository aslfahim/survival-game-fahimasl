// Rendering for Cinderwild: the ash island, its ember glow, the night lighting,
// and a HUD drawn in the same burnt-orange art as the world. All drawing is plain
// canvas 2D with shapes the code draws itself — no image files, no fonts fetched.

import { clamp, distance } from './rng.js';
import { WORLD_WIDTH, WORLD_HEIGHT, VOLCANO } from './world.js';
import { RECIPES } from './player.js';

// How dark the world is, 0 at noon and 1 at midnight, from the day-cycle phase.
export function darknessAt(cycleT) {
  if (cycleT < 0.52) return 0;
  if (cycleT < 0.64) return (cycleT - 0.52) / 0.12;
  if (cycleT < 0.94) return 1;
  return 1 - (cycleT - 0.94) / 0.06;
}

export function phaseName(cycleT) {
  if (cycleT < 0.52) return 'Day';
  if (cycleT < 0.64) return 'Dusk';
  if (cycleT < 0.94) return 'Night';
  return 'Dawn';
}

function drawGround(ctx, state, cam) {
  const { width, height } = ctx.canvas;
  const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + height);
  g.addColorStop(0, '#2b2320');
  g.addColorStop(1, '#1c1714');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Ash drifts.
  for (const p of state.world.patches) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    if (sx < -80 || sx > width + 80 || sy < -80 || sy > height + 80) continue;
    ctx.fillStyle = p.shade > 0.66 ? 'rgba(70,58,48,0.5)' : p.shade > 0.33 ? 'rgba(52,44,38,0.55)' : 'rgba(38,32,28,0.6)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Glowing lava cracks near the volcano.
  const flicker = 0.6 + 0.4 * Math.sin(state.animTime * 2.3);
  ctx.strokeStyle = `rgba(255,${Math.floor(90 + 60 * flicker)},20,${0.5 + 0.3 * flicker})`;
  ctx.lineWidth = 2.5;
  for (const c of state.world.cracks) {
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx < -100 || sx > width + 100 || sy < -100 || sy > height + 100) continue;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(c.angle) * c.len, sy + Math.sin(c.angle) * c.len * 0.6);
    ctx.stroke();
  }
  // The volcano cone.
  const vx = VOLCANO.x - cam.x;
  const vy = VOLCANO.y - cam.y;
  const vg = ctx.createRadialGradient(vx, vy, 20, vx, vy, VOLCANO.r);
  vg.addColorStop(0, '#ff7a1a');
  vg.addColorStop(0.35, '#c23c12');
  vg.addColorStop(0.75, '#4a2c22');
  vg.addColorStop(1, '#2b2320');
  ctx.fillStyle = vg;
  ctx.beginPath();
  ctx.arc(vx, vy, VOLCANO.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241a16';
  ctx.beginPath();
  ctx.ellipse(vx, vy - 8, 74, 46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,120,30,${0.55 + 0.35 * flicker})`;
  ctx.beginPath();
  ctx.ellipse(vx, vy - 8, 46, 26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, node, cam, animTime) {
  const sx = node.x - cam.x;
  const sy = node.y - cam.y;
  const sway = Math.sin(animTime * 1.1 + node.sway) * 3;
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + sway, sy - 42);
  ctx.stroke();
  const embers = node.hp / node.maxHp;
  ctx.fillStyle = embers > 0.66 ? '#e07830' : embers > 0.33 ? '#b85a24' : '#7a3d1c';
  ctx.beginPath();
  ctx.arc(sx + sway, sy - 58, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255,${140 + Math.floor(60 * Math.sin(animTime * 3 + node.sway))},40,0.85)`;
  for (let i = 0; i < 4; i++) {
    const a = node.sway + i * 1.7;
    ctx.beginPath();
    ctx.arc(sx + sway + Math.cos(a) * 15, sy - 58 + Math.sin(a) * 13, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (node.hp < node.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 18, sy - 84, 36, 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(sx - 18, sy - 84, 36 * (node.hp / node.maxHp), 6);
  }
}

function drawRock(ctx, node, cam) {
  const sx = node.x - cam.x;
  const sy = node.y - cam.y;
  const s = node.size ?? 1;
  ctx.fillStyle = '#6d7278';
  ctx.beginPath();
  ctx.moveTo(sx - 24 * s, sy + 8);
  ctx.lineTo(sx - 12 * s, sy - 18 * s);
  ctx.lineTo(sx + 10 * s, sy - 22 * s);
  ctx.lineTo(sx + 26 * s, sy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8b9096';
  ctx.beginPath();
  ctx.moveTo(sx - 12 * s, sy - 18 * s);
  ctx.lineTo(sx + 10 * s, sy - 22 * s);
  ctx.lineTo(sx + 4 * s, sy - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255,120,40,${0.25 + 0.2 * Math.sin(node.x)})`;
  ctx.fillRect(sx - 8 * s, sy - 6 * s, 14 * s, 3);
  if (node.hp < node.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 18, sy - 34, 36, 6);
    ctx.fillStyle = '#cfd6dd';
    ctx.fillRect(sx - 18, sy - 34, 36 * (node.hp / node.maxHp), 6);
  }
}

function drawBush(ctx, node, cam, animTime) {
  const sx = node.x - cam.x;
  const sy = node.y - cam.y;
  const s = node.size ?? 1;
  ctx.fillStyle = '#3d4a2e';
  ctx.beginPath();
  ctx.arc(sx - 10 * s, sy - 6, 13 * s, 0, Math.PI * 2);
  ctx.arc(sx + 10 * s, sy - 6, 13 * s, 0, Math.PI * 2);
  ctx.arc(sx, sy - 16, 15 * s, 0, Math.PI * 2);
  ctx.fill();
  const twinkle = 0.6 + 0.4 * Math.sin(animTime * 2 + node.x);
  ctx.fillStyle = `rgba(182,120,224,${twinkle})`;
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + node.y;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 12 * s, sy - 10 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (node.hp < node.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 18, sy - 36, 36, 6);
    ctx.fillStyle = '#b678e0';
    ctx.fillRect(sx - 18, sy - 36, 36 * (node.hp / node.maxHp), 6);
  }
}

function drawCampfire(ctx, fire, cam, animTime) {
  const sx = fire.x - cam.x;
  const sy = fire.y - cam.y;
  const flick = 0.75 + 0.25 * Math.sin(animTime * 7 + fire.x);
  const glow = ctx.createRadialGradient(sx, sy - 10, 4, sx, sy - 10, 90 * flick);
  glow.addColorStop(0, 'rgba(255,170,60,0.5)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy - 10, 90 * flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5148';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy + 2);
  ctx.lineTo(sx + 16, sy + 8);
  ctx.moveTo(sx + 16, sy + 2);
  ctx.lineTo(sx - 16, sy + 8);
  ctx.stroke();
  ctx.fillStyle = '#ff8c2a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 34 * flick);
  ctx.quadraticCurveTo(sx + 12, sy - 12, sx, sy + 4);
  ctx.quadraticCurveTo(sx - 12, sy - 12, sx, sy - 34 * flick);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 20 * flick);
  ctx.quadraticCurveTo(sx + 7, sy - 6, sx, sy + 4);
  ctx.quadraticCurveTo(sx - 7, sy - 6, sx, sy - 20 * flick);
  ctx.fill();
}

function drawShelter(ctx, shelter, cam) {
  const sx = shelter.x - cam.x;
  const sy = shelter.y - cam.y;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 16, 62, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath();
  ctx.moveTo(sx - 58, sy + 14);
  ctx.lineTo(sx, sy - 52);
  ctx.lineTo(sx + 58, sy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5f3a';
  ctx.beginPath();
  ctx.moveTo(sx - 44, sy + 14);
  ctx.lineTo(sx, sy - 38);
  ctx.lineTo(sx + 44, sy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy + 14);
  ctx.lineTo(sx, sy - 18);
  ctx.lineTo(sx + 16, sy + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,170,60,0.9)';
  ctx.beginPath();
  ctx.arc(sx, sy - 2, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, wolf, cam, animTime) {
  const sx = wolf.x - cam.x;
  const sy = wolf.y - cam.y;
  const bob = Math.sin(animTime * 8 + wolf.x) * 2;
  const dir = wolf.x < 0 ? 1 : 1;
  void dir;
  ctx.fillStyle = wolf.flash > 0 ? '#e8e0d8' : '#4a4a52';
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + 22, sy - 8 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + 14, sy - 16 + bob);
  ctx.lineTo(sx + 18, sy - 26 + bob);
  ctx.lineTo(sx + 22, sy - 15 + bob);
  ctx.moveTo(sx + 26, sy - 16 + bob);
  ctx.lineTo(sx + 30, sy - 26 + bob);
  ctx.lineTo(sx + 32, sy - 14 + bob);
  ctx.fill();
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath();
  ctx.moveTo(sx + 30, sy - 6 + bob);
  ctx.lineTo(sx + 40, sy - 2 + bob);
  ctx.lineTo(sx + 30, sy + 2 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = wolf.state === 'circle' ? '#ff5a2a' : '#ffb347';
  ctx.beginPath();
  ctx.arc(sx + 25, sy - 10 + bob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Health pips above a wounded wolf.
  if (wolf.hp < 2) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(sx - 14, sy - 36, 28, 5);
    ctx.fillStyle = '#ff5a2a';
    ctx.fillRect(sx - 14, sy - 36, 28 * (wolf.hp / 2), 5);
  }
}

function drawPlayer(ctx, player, cam, animTime) {
  const sx = player.x - cam.x;
  const sy = player.y - cam.y;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2.5 : Math.sin(animTime * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = player.hurtFlash > 0 ? '#c23c12' : '#7a4a26';
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy + 14);
  ctx.quadraticCurveTo(sx - 15, sy - 8, sx, sy - 12 + bob);
  ctx.quadraticCurveTo(sx + 15, sy - 8, sx + 13, sy + 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#5a3419';
  ctx.beginPath();
  ctx.arc(sx, sy - 16 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(sx + player.facing * 3, sy - 15 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c1410';
  ctx.beginPath();
  ctx.arc(sx + player.facing * 6, sy - 16 + bob, 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Hatchet in hand, raised while chopping or swinging.
  const swinging = player.chopTarget !== null || player.attackCooldown > 0.25;
  const armAngle = swinging ? -0.9 + Math.sin(animTime * 18) * 0.35 : 0.5;
  const hx = sx + player.facing * 14;
  const hy = sy - 2 + bob;
  ctx.strokeStyle = '#8a6a45';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(armAngle) * 16 * player.facing, hy + Math.sin(armAngle) * 16);
  ctx.stroke();
  ctx.fillStyle = '#b9c0c7';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(armAngle) * 18 * player.facing, hy + Math.sin(armAngle) * 18, 5, 0, Math.PI * 2);
  ctx.fill();
  // Torch glow in hand.
  if (player.torchLit && player.torches > 0) {
    const tx = sx - player.facing * 14;
    const ty = sy - 4 + bob;
    const tg = ctx.createRadialGradient(tx, ty - 8, 2, tx, ty - 8, 46);
    tg.addColorStop(0, 'rgba(255,190,80,0.55)');
    tg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(tx, ty - 8, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(tx, ty - 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Chop progress ring over the target.
  if (player.chopTarget) {
    const t = player.chopTarget;
    const tx = t.x - cam.x;
    const ty = t.y - cam.y - 92;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (player.chopProgress / 0.45));
    ctx.stroke();
  }
}

// Night falls as a dark veil with holes punched out around every light, so the
// campfire, the torch and the volcano crater genuinely light the dark.
export function drawLighting(ctx, state, cam) {
  const { width, height } = ctx.canvas;
  const dark = darknessAt(state.cycleT);
  if (dark <= 0.02) return;
  const veil = document.createElement('canvas');
  veil.width = width;
  veil.height = height;
  const v = veil.getContext('2d');
  v.fillStyle = `rgba(8,10,26,${0.82 * dark})`;
  v.fillRect(0, 0, width, height);
  v.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = v.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    v.fillStyle = g;
    v.beginPath();
    v.arc(x, y, r, 0, Math.PI * 2);
    v.fill();
  };
  const px = state.player.x - cam.x;
  const py = state.player.y - cam.y;
  hole(px, py, 150, 0.55);
  if (state.player.torchLit && state.player.torches > 0) hole(px, py, 210, 0.85);
  for (const fire of state.fires) hole(fire.x - cam.x, fire.y - cam.y, fire.r + 40, 0.95);
  for (const shelter of state.shelters) hole(shelter.x - cam.x, shelter.y - cam.y, 190, 0.8);
  hole(VOLCANO.x - cam.x, VOLCANO.y - cam.y, VOLCANO.r + 60, 0.9);
  ctx.drawImage(veil, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawHud(ctx, state) {
  const { width } = ctx.canvas;
  const player = state.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: health, hunger, day and phase.
  ctx.fillStyle = 'rgba(12,8,6,0.72)';
  ctx.fillRect(12, 12, 250, 92);
  ctx.strokeStyle = '#e07830';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 250, 92);
  bar(ctx, 22, 24, 200, 18, player.hp / 100, '#d23c22', `❤ ${Math.ceil(player.hp)}`);
  bar(ctx, 22, 48, 200, 18, player.hunger / 100, '#e07830', `🍖 ${Math.ceil(player.hunger)}`);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const phase = phaseName(state.cycleT);
  const icon = phase === 'Night' ? '☾' : phase === 'Day' ? '☀' : '◐';
  ctx.fillText(`${icon} Day ${state.day} — ${phase}`, 22, 92);
  // Objective line.
  ctx.fillStyle = '#ffb347';
  ctx.font = '13px system-ui, sans-serif';
  const objective = state.shelters.length > 0
    ? `Shelter built — survive ${Math.max(0, 3 - (state.day - 1))} more night${3 - (state.day - 1) === 1 ? '' : 's'} to win`
    : 'Gather wood + stone, build a campfire, then a shelter — survive 3 nights';
  ctx.fillText(objective, 22, 122);
  // Top-right: 5-slot inventory.
  const slots = [
    { label: 'Emberwood', count: player.wood, color: '#e07830' },
    { label: 'Basalt', count: player.basalt, color: '#9aa3ad' },
    { label: 'Ashberry', count: player.berry, color: '#b678e0' },
    { label: 'Torch', count: player.torches, color: '#ffb347' },
    { label: 'Campfire', count: state.fires.length, color: '#ff5a2a' },
  ];
  const slotW = 86;
  const x0 = width - 12 - slots.length * (slotW + 6);
  ctx.fillStyle = 'rgba(12,8,6,0.72)';
  ctx.fillRect(x0 - 8, 12, slots.length * (slotW + 6) + 4, 74);
  slots.forEach((slot, i) => {
    const x = x0 + i * (slotW + 6);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 20, slotW, 58);
    ctx.strokeStyle = '#e07830';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 20, slotW, 58);
    ctx.fillStyle = slot.color;
    ctx.beginPath();
    ctx.arc(x + 14, 34, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`×${slot.count}`, x + 26, 40);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(slot.label, x + 6, 70);
  });
  // Bottom-left: crafting recipes.
  ctx.fillStyle = 'rgba(12,8,6,0.72)';
  ctx.fillRect(12, ctx.canvas.height - 116, 330, 100);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('CRAFT — press the key', 22, ctx.canvas.height - 96);
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  RECIPES.forEach((recipe, i) => {
    const afford = (recipe.cost.wood ?? 0) <= player.wood && (recipe.cost.basalt ?? 0) <= player.basalt;
    ctx.fillStyle = afford ? '#fff' : '#8a7a6a';
    ctx.fillText(`[${recipe.key}] ${recipe.name} — ${recipe.text}`, 22, ctx.canvas.height - 76 + i * 17);
  });
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('[4] Eat ashberry   [T] Torch on/off   [Space] Chop / Attack', 22, ctx.canvas.height - 24);
  // Context hint above the player.
  const target = state.nearestNode;
  if (target && state.status === 'playing') {
    const name = target.kind === 'tree' ? 'emberwood tree' : target.kind === 'rock' ? 'basalt rock' : 'ashberry bush';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Hold SPACE to harvest the ${name}`, width / 2, ctx.canvas.height - 132);
    ctx.textAlign = 'left';
  }
  // Toasts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  state.messages.slice(-3).forEach((msg, i) => {
    const age = state.animTime - msg.born;
    if (age > 4) return;
    ctx.globalAlpha = age > 3 ? 4 - age : 1;
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText(msg.text, width / 2, 140 + i * 22);
    ctx.globalAlpha = 1;
  });
  ctx.textAlign = 'left';
  // Wolf warning.
  if (state.wolves.length > 0 && state.status === 'playing') {
    ctx.fillStyle = '#ff6a4a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`⚠ ${state.wolves.length} ash-wolf${state.wolves.length > 1 ? 'ves' : ''} prowling — stay near firelight!`, 22, 150);
  }
  // Score line.
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Gathered ${state.gathered}  •  Wolves driven off ${state.kills}  •  Built ${state.fires.length + state.shelters.length}`, 22, 168);
}

function drawTitle(ctx, state) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(10,6,4,0.78)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8c2a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('CINDERWILD', width / 2, height / 2 - 90);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Survive the volcanic ash-island. Gather, build, and outlast the night.', width / 2, height / 2 - 52);
  ctx.fillStyle = '#fff';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move      Mouse click — walk & harvest', width / 2, height / 2 + 6);
  ctx.fillText('SPACE — chop & fight      1 Torch   2 Campfire   3 Shelter   4 Eat berry', width / 2, height / 2 + 32);
  ctx.fillText('Wolves hunt at night. Firelight keeps them back. Build a shelter and survive 3 nights.', width / 2, height / 2 + 58);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(state.blinkOn ? '— Click or press ENTER to begin —' : '', width / 2, height / 2 + 108);
  ctx.textAlign = 'left';
}

function drawDead(ctx, state) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(10,4,4,0.82)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a2a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('THE ASH CLAIMS ANOTHER', width / 2, height / 2 - 40);
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'}, gathered ${state.gathered} resources and drove off ${state.kills} wolves.`, width / 2, height / 2 + 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to try again', width / 2, height / 2 + 48);
  ctx.textAlign = 'left';
}

function drawWin(ctx, state) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = 'rgba(10,8,4,0.6)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText('YOU SURVIVED CINDERWILD', width / 2, height / 2 - 30);
  ctx.fillStyle = '#fff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Three nights behind the firelight. The island is yours now.', width / 2, height / 2 + 8);
  ctx.fillText('Press R to play again', width / 2, height / 2 + 44);
  ctx.textAlign = 'left';
}

export function render(ctx, state) {
  const { width, height } = ctx.canvas;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const cam = {
    x: clamp(state.player.x - width / 2 + shakeX, 0, Math.max(0, WORLD_WIDTH - width)),
    y: clamp(state.player.y - height / 2 + shakeY, 0, Math.max(0, WORLD_HEIGHT - height)),
  };
  state.camera = cam;
  ctx.clearRect(0, 0, width, height);
  drawGround(ctx, state, cam);
  // Draw in depth order: shelters and fires first, then nodes, pickups, wolves, player.
  const drawables = [];
  const actorDrawables = [];
  for (const shelter of state.shelters) drawables.push({ y: shelter.y, draw: () => drawShelter(ctx, shelter, cam) });
  for (const fire of state.fires) drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, cam, state.animTime) });
  for (const node of state.world.nodes) {
    if (node.hp <= 0) {
      drawables.push({ y: node.y, draw: () => {
        ctx.fillStyle = '#3a2418';
        ctx.beginPath();
        ctx.ellipse(node.x - cam.x, node.y - cam.y, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      } });
      continue;
    }
    if (node.kind === 'tree') drawables.push({ y: node.y, draw: () => drawTree(ctx, node, cam, state.animTime) });
    else if (node.kind === 'rock') drawables.push({ y: node.y, draw: () => drawRock(ctx, node, cam) });
    else drawables.push({ y: node.y, draw: () => drawBush(ctx, node, cam, state.animTime) });
  }
  for (const pickup of state.pickups) {
    drawables.push({ y: pickup.y, draw: () => {
      const sx = pickup.x - cam.x;
      const sy = pickup.y - cam.y;
      ctx.fillStyle = '#b678e0';
      ctx.beginPath();
      ctx.arc(sx, sy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0b3ff';
      ctx.beginPath();
      ctx.arc(sx - 2, sy - 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } });
  }
  for (const wolf of state.wolves) actorDrawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, cam, state.animTime) });
  actorDrawables.push({ y: state.player.y, draw: () => drawPlayer(ctx, state.player, cam, state.animTime) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  // Drifting embers above everything in the world.
  for (const mote of state.motes) {
    const sx = mote.x - cam.x;
    const sy = mote.y - cam.y;
    if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;
    ctx.fillStyle = `rgba(255,${140 + Math.floor(mote.glow * 60)},40,${0.35 + mote.glow * 0.4})`;
    ctx.fillRect(sx, sy, 2.5, 2.5);
  }
  drawLighting(ctx, state, cam);
  // The survivor and the wolves are drawn above the night veil, so the threat
  // stays readable in the dark — their eyes and the torch still catch the light.
  actorDrawables.sort((a, b) => a.y - b.y);
  for (const d of actorDrawables) d.draw();
  drawHud(ctx, state);
  if (state.status === 'title') drawTitle(ctx, state);
  if (state.status === 'dead') drawDead(ctx, state);
  if (state.won) drawWin(ctx, state);
}
