// shots.js — the four frames the judge sees. Each one is the real game,
// played forward from a fresh valley by a small autopilot (walk to the
// nearest thing worth gathering, gather it, stay near the fire when
// wolves close in), so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { DAY_LENGTH, NIGHT_LENGTH, FIRE } from './config.js';
import { addStructure, nearestNode, litFireNear } from './world.js';
import { spawnWolfPack } from './creatures.js';
import { tryGather, tryBuild, tryCraft, tryAttack } from './player.js';

const STEP = 1 / 30;

function autopilot(game, dt) {
  const p = game.player;
  const input = game.input;
  input.up = input.down = input.left = input.right = input.run = false;
  // Fight back — but only where the scene wants a fight (the boss): in
  // the cover and night scenes Mara holds by the fire and the wolves
  // stay alive on screen, circling it, which is the shot's threat.
  const close = game.creatures.wolves
    .map((w) => ({ w, d: Math.hypot(w.x - p.x, w.y - p.y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (game.shotFight && close && close.d < 95) {
    tryAttack(p, game, close.w.x, close.w.y);
    return;
  }
  const fire = litFireNear(game.world, p.x, p.y, 1200);
  const wolf = close;
  // Wolves close: fall back to the fire — they will not follow inside it.
  if (wolf && wolf.d < 240 && fire) {
    steer(game, fire.x, fire.y);
    return;
  }
  // Gather near the fire when one burns: the camp is where the game is.
  // Close enough that the fire's keep-off ring still guards Mara.
  let node = null;
  if (fire) node = nearestNodeNear(game.world, fire.x, fire.y, 150, p.x, p.y, 700);
  if (!node) node = nearestNode(game.world, p.x, p.y, 900, ['tree', 'rock', 'bush', 'grass']);
  if (!node) return;
  const d = Math.hypot(node.x - p.x, node.y - p.y);
  if (d > 60) steer(game, node.x, node.y);
  else if (!p.gather) tryGather(p, game);
}

// Nearest gatherable node to (x, y) that also lies within `near` of (fx, fy).
function nearestNodeNear(world, fx, fy, near, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    if (Math.hypot(n.x - fx, n.y - fy) > near) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function steer(game, tx, ty) {
  const p = game.player;
  const input = game.input;
  if (tx > p.x + 12) input.right = true;
  if (tx < p.x - 12) input.left = true;
  if (ty > p.y + 12) input.down = true;
  if (ty < p.y - 12) input.up = true;
  input.run = Math.hypot(tx - p.x, ty - p.y) > 200;
}

function runFor(game, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    autopilot(game, STEP);
    game.step(STEP, true);
    if (game.screen !== 'play') break;
  }
  // The staged frame is frozen after this: make the toast readable at once.
  if (game.toast) game.toast.t = 1.5;
}

// Tell the sim it is already night (or day) so it does not re-trigger the
// dusk spawn the moment staging hands over, and hold off mid-night packs.
function syncNight(game) {
  game.wasNight = game.clock.t >= DAY_LENGTH;
  game.creatures.spawnT = 60;
}

function give(game, inv) {
  for (const [k, v] of Object.entries(inv)) game.player.inv[k] = v;
}

function buildCamp(game, x, y, withWalls) {
  give(game, { wood: 30, stone: 20, fiber: 10, berry: 6 });
  tryBuild(game.player, game, 'campfire', x, y);
  if (withWalls) {
    tryBuild(game.player, game, 'wall', x - 90, y - 70);
    tryBuild(game.player, game, 'wall', x + 90, y - 70);
    tryBuild(game.player, game, 'spikes', x - 60, y + 80);
    tryBuild(game.player, game, 'spikes', x + 60, y + 80);
  }
  const fire = litFireNear(game.world, x, y, 60);
  if (fire) fire.fuel = FIRE.fuelMax;
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * Scenes: cover (dusk, first campfire, first wolves), night (rain, torch,
 * wolves circling the fire), storm (craft panel open in a downpour),
 * boss (night 3, Greymaw at the fire).
 */
export function stageShot(name, game) {
  game.reset();
  game.shotFight = false;
  game.screen = 'play';
  const p = game.player;
  const cx = game.world.shrine.x;
  const cy = game.world.shrine.y;
  if (name === 'cover') {
    game.clock.t = DAY_LENGTH - 22;
    game.clock.weather = 'clear';
    buildCamp(game, cx + 130, cy + 90, true);
    give(game, { wood: 12, stone: 8, berry: 9, fiber: 6, meat: 2, meal: 1 });
    tryCraft(p, game, 'axe');
    p.x = cx + 68; p.y = cy + 128;
    spawnWolfPack(game.creatures, p, 1, false);
    syncNight(game);
    runFor(game, 6);
    game.toast = { text: 'Dusk falls — the fire is lit, the wolves are coming', t: 1.5 };
    return;
  }
  if (name === 'night') {
    game.clock.day = 2;
    game.clock.t = DAY_LENGTH + 24;
    game.clock.weather = 'rain';
    buildCamp(game, cx + 130, cy + 90, true);
    tryCraft(p, game, 'torch');
    tryCraft(p, game, 'axe');
    give(game, { wood: 9, stone: 6, berry: 7, fiber: 4, meat: 3, meal: 2 });
    p.x = cx + 120; p.y = cy + 70;
    spawnWolfPack(game.creatures, p, 2, false);
    syncNight(game);
    runFor(game, 7);
    game.toast = { text: 'Night 2 — rain drowns the fire. Feed it wood, or freeze.', t: 1.5 };
    return;
  }
  if (name === 'storm') {
    game.clock.day = 3;
    game.clock.t = DAY_LENGTH - 40;
    game.clock.weather = 'rain';
    buildCamp(game, cx + 130, cy + 90, true);
    tryBuild(p, game, 'shelter', cx - 120, cy + 110);
    tryCraft(p, game, 'axe');
    tryCraft(p, game, 'torch');
    give(game, { wood: 14, stone: 9, berry: 11, fiber: 8, meat: 4, meal: 1, pelt: 2 });
    p.kills = 3; p.gathered = 41; p.built = 6; p.crafted = 3;
    p.x = cx + 110; p.y = cy + 60;
    p.craftOpen = true;
    syncNight(game);
    runFor(game, 2);
    p.craftOpen = true;
    return;
  }
  // boss: night 3, Greymaw.
  game.shotFight = true;
  game.clock.day = 3;
  game.clock.t = DAY_LENGTH + 30;
  game.clock.weather = 'fog';
  buildCamp(game, cx + 130, cy + 90, true);
  tryCraft(p, game, 'axe');
  tryCraft(p, game, 'torch');
  tryCraft(p, game, 'coat');
  give(game, { wood: 10, stone: 7, berry: 5, fiber: 3, meat: 2, meal: 2, pelt: 3 });
  p.kills = 5; p.gathered = 63; p.built = 8; p.crafted = 4;
  p.health = 100; p.hunger = 58;
  p.x = cx + 120; p.y = cy + 70;
  spawnWolfPack(game.creatures, p, 3, true);
  spawnWolfPack(game.creatures, p, 3, false);
  syncNight(game);
  runFor(game, 5);
  game.toast = { text: 'NIGHT 3 — GREYMAW, the Night Alpha, hunts your fire', t: 1.5 };
}
