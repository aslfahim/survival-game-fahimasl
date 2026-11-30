// Cinderwild — entry point. Owns the game state, the fixed-step update, keyboard
// and mouse input, and the `?shot=` staging used for the entry's screenshots.
// Live play starts on the title screen; a shot scene plays the real rules forward
// from a fixed seed and freezes on one rendered frame.

import { makeRng, distance } from './rng.js';
import { generateWorld, updateNodes, nearestNode, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { createPlayer, movePlayer, gatherTick, craft, eatBerry, vitalsTick, RECIPES } from './player.js';
import { updateWolves, attackWolves, spawnNightWolves } from './wolves.js';
import { render, darknessAt } from './render.js';
import { SHOTS } from './shots.js';
import { sfx } from './audio.js';

const CYCLE_SECONDS = 150;
const LIVE_SEED = (Date.now() % 90000) + 1000;
const SHOT_SEED = 1337;

export function createState(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    world: generateWorld(seed),
    player: createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 200),
    fires: [],
    shelters: [],
    wolves: [],
    pickups: [],
    messages: [],
    motes: [],
    cycleT: 0.08,
    day: 1,
    status: 'title',
    won: false,
    shake: 0,
    gathered: 0,
    kills: 0,
    animTime: 0,
    blinkOn: true,
    nearestNode: null,
    camera: { x: 0, y: 0 },
    input: { up: false, down: false, left: false, right: false, action: false, moveTarget: null, autoGather: false },
    nightSpawned: false,
  };
  for (let i = 0; i < 90; i++) {
    state.motes.push({
      x: rng() * WORLD_WIDTH,
      y: rng() * WORLD_HEIGHT,
      vy: 12 + rng() * 26,
      drift: (rng() - 0.5) * 14,
      glow: rng(),
    });
  }
  return state;
}

function say(state, text) {
  state.messages.push({ text, born: state.animTime });
  if (state.messages.length > 5) state.messages.shift();
}

// One fixed step of the simulation. The screenshot staging calls this directly,
// so it must never read the clock — only state and dt.
export function update(state, dt) {
  state.animTime += dt;
  state.blinkOn = Math.floor(state.animTime * 1.6) % 2 === 0;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
  for (const mote of state.motes) {
    mote.y -= mote.vy * dt;
    mote.x += mote.drift * dt;
    if (mote.y < 0) {
      mote.y = WORLD_HEIGHT;
      mote.x = state.rng() * WORLD_WIDTH;
    }
  }
  if (state.status === 'title') return;
  if (state.status === 'dead') return;

  const prevCycle = state.cycleT;
  state.cycleT += dt / CYCLE_SECONDS;
  if (state.cycleT >= 1) {
    state.cycleT -= 1;
    state.day += 1;
    state.nightSpawned = false;
    if (state.day >= 4 && state.shelters.length > 0 && !state.won) {
      state.won = true;
      say(state, 'Three nights survived — Cinderwild is yours!');
    }
  }
  // Nightfall: the wolves come in. Dawn: they flee.
  if (!state.nightSpawned && prevCycle < 0.64 && state.cycleT >= 0.64) {
    state.nightSpawned = true;
    const count = 1 + state.day;
    spawnNightWolves(state, count);
    say(state, `Night falls — ${count} ash-wolves are prowling!`);
    sfx.wolf();
  }
  if (prevCycle < 0.94 && state.cycleT >= 0.94 && state.wolves.length > 0) {
    state.wolves = [];
    say(state, 'Dawn breaks — the wolves melt back into the ash.');
    sfx.dawn();
  }

  const player = state.player;
  movePlayer(player, state.input, dt);
  // Gathering aims at the autopilot's chosen node when one is set (screenshot
  // staging and mouse-click harvesting); otherwise the nearest node in range.
  let node = null;
  if (state.input.gatherTarget && state.input.gatherTarget.hp > 0 &&
      distance(player.x, player.y, state.input.gatherTarget.x, state.input.gatherTarget.y) < 84) {
    node = state.input.gatherTarget;
  } else {
    state.input.gatherTarget = null;
    node = nearestNode(state.world, player.x, player.y, 84);
  }
  state.nearestNode = node;
  if (state.input.action) {
    if (node) {
      const result = gatherTick(player, node, dt);
      if (result) {
        state.gathered += 1;
        say(state, result.label);
        sfx.chop();
      }
    } else {
      player.chopTarget = null;
      player.chopProgress = 0;
      attackWolves(state);
    }
  } else {
    player.chopTarget = null;
    player.chopProgress = 0;
  }
  // Mouse autopilot: walk to a clicked node, then harvest it.
  if (state.input.autoGather && !state.input.moveTarget) {
    const near = state.input.gatherTarget && state.input.gatherTarget.hp > 0
      ? state.input.gatherTarget
      : nearestNode(state.world, player.x, player.y, 84);
    if (near) {
      const result = gatherTick(player, near, dt);
      if (result) {
        state.gathered += 1;
        say(state, result.label);
        sfx.chop();
      }
      if (near.hp <= 0) {
        state.input.autoGather = false;
        state.input.gatherTarget = null;
      }
    } else {
      state.input.autoGather = false;
      state.input.gatherTarget = null;
    }
  }
  // Pick up dropped ashberries by walking over them.
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const pickup = state.pickups[i];
    if (distance(player.x, player.y, pickup.x, pickup.y) < 30) {
      state.pickups.splice(i, 1);
      player.berry += 2;
      say(state, '+2 Ashberry (picked up)');
      sfx.pickup();
    }
  }
  const sheltered = state.shelters.some((s) => distance(player.x, player.y, s.x, s.y) < 130);
  vitalsTick(player, dt, sheltered);
  updateWolves(state, dt);
  updateNodes(state.world, dt);
  state.messages = state.messages.filter((m) => state.animTime - m.born < 4.5);
  if (player.hp <= 0 && state.status === 'playing') {
    state.status = 'dead';
    say(state, 'The ash claims another survivor.');
  }
}

function restart(state) {
  const fresh = createState((Date.now() % 90000) + 1000);
  fresh.status = 'playing';
  return fresh;
}

function bindInput(canvas, getState, setState) {
  const keys = {};
  window.addEventListener('keydown', (event) => {
    const state = getState();
    if (event.repeat) return;
    keys[event.code] = true;
    const input = state.input;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') input.up = true;
    if (event.code === 'KeyS' || event.code === 'ArrowDown') input.down = true;
    if (event.code === 'KeyA' || event.code === 'ArrowLeft') input.left = true;
    if (event.code === 'KeyD' || event.code === 'ArrowRight') input.right = true;
    if (event.code === 'Space') {
      input.action = true;
      event.preventDefault();
    }
    if (event.code === 'Enter' && state.status === 'title') {
      state.status = 'playing';
      say(state, 'Gather emberwood and basalt — build a campfire before nightfall.');
    }
    if (event.code === 'KeyR' && (state.status === 'dead' || state.won)) setState(restart(state));
    if (state.status !== 'playing') return;
    if (event.code === 'Digit1') say(state, craft(state.player, RECIPES[0], state) || '');
    if (event.code === 'Digit2') {
      const msg = craft(state.player, RECIPES[1], state);
      say(state, msg);
      if (msg.startsWith('Campfire built')) sfx.craft();
    }
    if (event.code === 'Digit3') {
      const msg = craft(state.player, RECIPES[2], state);
      say(state, msg);
      if (msg.startsWith('Ash Shelter')) sfx.craft();
    }
    if (event.code === 'Digit4') {
      say(state, eatBerry(state.player));
      sfx.eat();
    }
    if (event.code === 'KeyT') {
      if (state.player.torches > 0) {
        state.player.torchLit = !state.player.torchLit;
        say(state, state.player.torchLit ? 'Torch lit' : 'Torch doused');
      } else {
        say(state, 'No torch — craft one with [1]');
      }
    }
    if (event.code === 'Digit1' && state.player.torches > 0) sfx.craft();
  });
  window.addEventListener('keyup', (event) => {
    const state = getState();
    keys[event.code] = false;
    const input = state.input;
    if (event.code === 'KeyW' || event.code === 'ArrowUp') input.up = false;
    if (event.code === 'KeyS' || event.code === 'ArrowDown') input.down = false;
    if (event.code === 'KeyA' || event.code === 'ArrowLeft') input.left = false;
    if (event.code === 'KeyD' || event.code === 'ArrowRight') input.right = false;
    if (event.code === 'Space') input.action = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const state = getState();
    if (state.status === 'title') {
      state.status = 'playing';
      say(state, 'Gather emberwood and basalt — build a campfire before nightfall.');
      return;
    }
    if (state.status !== 'playing') return;
    const rect = canvas.getBoundingClientRect();
    const worldX = event.clientX - rect.left + state.camera.x;
    const worldY = event.clientY - rect.top + state.camera.y;
    const node = nearestNode(state.world, worldX, worldY, 70);
    state.input.moveTarget = node ? { x: node.x, y: node.y } : { x: worldX, y: worldY };
    state.input.autoGather = node !== null;
    state.input.gatherTarget = node;
  });
  void keys;
}

function fitCanvas(canvas) {
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  window.addEventListener('resize', resize);
  resize();
}

function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  fitCanvas(canvas);
  const ctx = canvas.getContext('2d');

  // Screenshot mode: stage one deterministic scene and render a single frame.
  if (shot && SHOTS[shot]) {
    const state = createState(SHOT_SEED);
    SHOTS[shot](state, update);
    render(ctx, state);
    document.title = `Cinderwild — shot ${shot}`;
    return;
  }

  let state = createState(LIVE_SEED);
  const getState = () => state;
  const setState = (next) => { state = next; };
  bindInput(canvas, getState, setState);
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(state, dt);
    render(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  void darknessAt;
}

boot();
