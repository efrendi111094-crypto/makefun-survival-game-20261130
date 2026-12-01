// player.js — Mara: how she moves, gathers, fights, crafts and builds,
// and the three meters that decide whether she sees dawn.
import { PLAYER, FIRE, ITEMS, RECIPES, BUILDS, SHRINE, NAMES } from './config.js';
import { nearestNode, addStructure, litFireNear, collideWalls } from './world.js';

export function makePlayer() {
  return {
    name: NAMES.player,
    x: SHRINE.x + 60, y: SHRINE.y + 40,
    radius: PLAYER.radius,
    vx: 0, vy: 0, face: 1, moving: false, running: false,
    health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, stamina: PLAYER.maxStamina,
    inv: { wood: 4, stone: 2, berry: 3, fiber: 2, meat: 0, meal: 0, pelt: 0 },
    tools: { axe: false, torch: false, coat: false },
    hotbar: ['wood', 'stone', 'berry', 'fiber', 'meat', 'meal'],
    selected: 2,
    gather: null, // { node, t, need }
    attackT: 0, swing: 0, swingDir: 0,
    buildMode: null, // 'campfire' | 'wall' | 'spikes' | 'shelter'
    craftOpen: false,
    kills: 0, gathered: 0, built: 0, crafted: 0,
    nightsSurvived: 0,
    lastHurt: '',
  };
}

export function invCount(p, item) { return p.inv[item] ?? 0; }
export function hasCost(p, cost) {
  return Object.entries(cost).every(([k, v]) => invCount(p, k) >= v);
}
export function payCost(p, cost) {
  for (const [k, v] of Object.entries(cost)) p.inv[k] -= v;
}

// --- movement -----------------------------------------------------------
export function stepPlayer(p, dt, input, game) {
  const speed = input.run && p.stamina > 1 ? PLAYER.runSpeed : PLAYER.walkSpeed;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  if (len > 0) { mx /= len; my /= len; }
  p.moving = len > 0;
  p.running = p.moving && input.run && p.stamina > 1;
  p.x += mx * speed * dt;
  p.y += my * speed * dt;
  p.x = Math.max(30, Math.min(game.worldWidth - 30, p.x));
  p.y = Math.max(30, Math.min(game.worldHeight - 30, p.y));
  if (mx !== 0) p.face = mx > 0 ? 1 : -1;
  collideWalls(game.world, p);
  // Trees and rocks are solid-ish: slide around them.
  for (const n of game.world.nodes) {
    if (n.hp <= 0 || (n.kind !== 'tree' && n.kind !== 'rock')) continue;
    const dx = p.x - n.x; const dy = p.y - n.y;
    const d = Math.hypot(dx, dy); const min = p.radius + (n.kind === 'tree' ? 14 : 18) * n.size;
    if (d < min && d > 0.01) { p.x = n.x + (dx / d) * min; p.y = n.y + (dy / d) * min; }
  }
  // Stamina: running spends it, standing still earns it back.
  if (p.running) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrainRun * dt);
  else p.stamina = Math.min(PLAYER.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  // Hunger always ticks; an empty belly eats health.
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
  if (p.hunger <= 0) p.health = Math.max(0, p.health - PLAYER.starveDrainPerSec * dt);
  // Night cold: a lit fire, a torch or a pelt coat keeps it off.
  if (game.isNight() && !p.tools.coat) {
    const fire = litFireNear(game.world, p.x, p.y, FIRE.warmRadius);
    const warm = fire || (p.tools.torch && game.torchLit);
    if (!warm) p.health = Math.max(0, p.health - PLAYER.coldDrainPerSec * dt);
  }
  p.attackT -= dt;
  p.swing = Math.max(0, p.swing - dt * 3.2);
  stepGather(p, dt, game);
}

// --- gathering ----------------------------------------------------------
function stepGather(p, dt, game) {
  if (!p.gather) return;
  const n = p.gather.node;
  if (n.hp <= 0 || Math.hypot(p.x - n.x, p.y - n.y) > PLAYER.gatherRange + 30) { p.gather = null; return; }
  p.gather.t += dt * (p.tools.axe && n.kind === 'tree' ? 2 : 1);
  if (p.gather.t >= p.gather.need) {
    harvestNode(p, n, game);
    p.gather = null;
  }
}

export function tryGather(p, game) {
  if (p.gather) return;
  const n = nearestNode(game.world, p.x, p.y, PLAYER.gatherRange, ['tree', 'rock', 'bush', 'grass']);
  if (!n) return;
  const need = n.kind === 'tree' || n.kind === 'rock' ? 1.1 : 0.45;
  p.gather = { node: n, t: 0, need };
  game.sfx(n.kind === 'tree' ? 'chop' : 'pick');
}

function harvestNode(p, n, game) {
  n.hp -= 1;
  let item = n.yield; let amount = 1;
  if (n.kind === 'tree') amount = p.tools.axe ? 2 : 1;
  if (n.kind === 'bush') { amount = n.berries; n.berries = 0; n.regrow = 40; }
  if (n.kind === 'rock') amount = p.tools.axe ? 2 : 1;
  p.inv[item] = (p.inv[item] ?? 0) + amount;
  p.gathered += amount;
  game.floaters.push({ x: n.x, y: n.y - 26, text: `+${amount} ${ITEMS[item].name}`, color: '#ffe9a8', t: 0 });
  if (n.hp <= 0 && n.kind !== 'bush') game.floaters.push({ x: n.x, y: n.y - 44, text: n.kind === 'tree' ? 'Felled!' : 'Mined out!', color: '#ffd27a', t: 0 });
  game.sfx('harvest');
}

// Bushes grow their berries back, so the valley never runs dry.
export function stepRegrow(world, dt) {
  for (const n of world.nodes) {
    if (n.kind === 'bush' && n.berries === 0 && n.regrow > 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) { n.berries = 3; n.hp = 1; }
    }
  }
}

// --- fighting -----------------------------------------------------------
export function tryAttack(p, game, tx, ty) {
  if (p.attackT > 0) return;
  p.attackT = PLAYER.attackCooldown;
  p.swing = 1;
  p.swingDir = Math.atan2(ty - p.y, tx - p.x);
  game.sfx('swing');
  const dmg = p.tools.axe ? 26 : 13;
  for (const w of game.creatures.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > PLAYER.attackRange + 18) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.swingDir);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < PLAYER.attackArc) {
      w.hp -= dmg;
      game.floaters.push({ x: w.x, y: w.y - 22, text: `-${dmg}`, color: '#ff8a7a', t: 0 });
      if (w.hp <= 0) game.killWolf(w, 'axe');
    }
  }
  for (const r of game.creatures.rabbits) {
    if (!r.alive) continue;
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < PLAYER.attackRange) {
      r.alive = false;
      p.inv.meat = (p.inv.meat ?? 0) + 2;
      p.gathered += 2;
      game.floaters.push({ x: r.x, y: r.y - 18, text: '+2 Rabbit meat', color: '#ffd27a', t: 0 });
      game.sfx('harvest');
    }
  }
}

// --- crafting & building ------------------------------------------------
export function tryCraft(p, game, recipeId) {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r || !hasCost(p, r.cost)) return false;
  if (r.id === 'meal' && !litFireNear(game.world, p.x, p.y, FIRE.warmRadius + 40)) return false;
  payCost(p, r.cost);
  if (r.gives === 'axe' || r.gives === 'torch' || r.gives === 'coat') p.tools[r.gives] = true;
  else p.inv[r.gives] = (p.inv[r.gives] ?? 0) + 1;
  p.crafted += 1;
  game.floaters.push({ x: p.x, y: p.y - 30, text: `Crafted: ${r.label}!`, color: '#9fe8a9', t: 0 });
  game.sfx('craft');
  return true;
}

export function tryBuild(p, game, buildId, x, y) {
  const b = BUILDS.find((x2) => x2.id === buildId);
  if (!b || !hasCost(p, b.cost)) return false;
  if (b.id === 'campfire' && litFireNear(game.world, x, y, 90)) return false;
  if (b.id === 'shelter' && litFireNear(game.world, x, y, 260)) {
    // A shelter wants its own clearing; the fire's clearing is taken.
  }
  payCost(p, b.cost);
  addStructure(game.world, b.id, x, y);
  p.built += 1;
  game.floaters.push({ x, y: y - 28, text: `Built: ${b.label}!`, color: '#9fe8a9', t: 0 });
  game.sfx('build');
  return true;
}

export function eatSelected(p, game) {
  const item = p.hotbar[p.selected];
  if (item === 'berry' && invCount(p, 'berry') > 0) {
    p.inv.berry -= 1; p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 14);
    game.floaters.push({ x: p.x, y: p.y - 30, text: '+14 hunger', color: '#ff9db0', t: 0 });
    game.sfx('eat');
  } else if (item === 'meal' && invCount(p, 'meal') > 0) {
    p.inv.meal -= 1; p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 55);
    p.health = Math.min(PLAYER.maxHealth, p.health + 8);
    game.floaters.push({ x: p.x, y: p.y - 30, text: '+55 hunger · +8 health', color: '#ffb347', t: 0 });
    game.sfx('eat');
  } else if (item === 'meat' && invCount(p, 'meat') > 0) {
    p.inv.meat -= 1; p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 8);
    game.floaters.push({ x: p.x, y: p.y - 30, text: 'Raw meat… +8 hunger', color: '#d97b6c', t: 0 });
    game.sfx('eat');
  }
}

export function useBandage(p, game) {
  if (invCount(p, 'bandage') > 0 && p.health < PLAYER.maxHealth) {
    p.inv.bandage -= 1;
    p.health = Math.min(PLAYER.maxHealth, p.health + 30);
    game.floaters.push({ x: p.x, y: p.y - 30, text: '+30 health', color: '#9fe8a9', t: 0 });
    game.sfx('eat');
    return true;
  }
  return false;
}
