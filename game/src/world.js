// world.js — Ashenvale itself: the seeded valley, its trees and stones,
// the shrine at its heart, and everything the player builds in it.
import { WORLD, SHRINE, FIRE } from './config.js';
import { makeRng, range, intRange, pick } from './random.js';

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';
export const NODE_GRASS = 'grass';

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    nodes: [],
    structures: [],
    pond: { x: 420, y: 1450, rx: 260, ry: 150 },
    shrine: { ...SHRINE },
    // Soft ground variation so the valley never reads as a flat tile.
    patches: [],
  };
  for (let i = 0; i < 90; i += 1) {
    world.patches.push({
      x: range(rng, 0, WORLD.width), y: range(rng, 0, WORLD.height),
      r: range(rng, 60, 220), tone: pick(rng, ['moss', 'dirt', 'ember', 'fern']),
    });
  }
  const farFromShrine = (x, y, d) => Math.hypot(x - SHRINE.x, y - SHRINE.y) > d;
  const inPond = (x, y) => {
    const dx = (x - world.pond.x) / world.pond.rx;
    const dy = (y - world.pond.y) / world.pond.ry;
    return dx * dx + dy * dy < 1.05;
  };
  const place = (kind, count, minShrine) => {
    let made = 0; let guard = 0;
    while (made < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 70, WORLD.width - 70);
      const y = range(rng, 70, WORLD.height - 70);
      if (!farFromShrine(x, y, minShrine) || inPond(x, y)) continue;
      world.nodes.push(makeNode(rng, kind, x, y));
      made += 1;
    }
  };
  place(NODE_TREE, 150, 130);
  place(NODE_ROCK, 44, 110);
  place(NODE_BUSH, 34, 100);
  place(NODE_GRASS, 90, 60);
  return world;
}

function makeNode(rng, kind, x, y) {
  const base = { kind, x, y, id: Math.floor(rng() * 1e9), wobble: rng() * Math.PI * 2 };
  if (kind === NODE_TREE) return { ...base, hp: 3, size: range(rng, 0.85, 1.3), autumn: rng() < 0.45, yield: 'wood', amount: 3 };
  if (kind === NODE_ROCK) return { ...base, hp: 3, size: range(rng, 0.8, 1.25), yield: 'stone', amount: 3 };
  if (kind === NODE_BUSH) return { ...base, hp: 1, size: range(rng, 0.9, 1.2), berries: intRange(rng, 3, 5), yield: 'berry', amount: 0, regrow: 0 };
  return { ...base, hp: 1, size: range(rng, 0.7, 1.2), yield: 'fiber', amount: 2 };
}

// The node nearest a point inside `range`, or null.
export function nearestNode(world, x, y, maxDist, kinds) {
  let best = null; let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.hp <= 0) continue;
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

export function addStructure(world, kind, x, y) {
  const s = { kind, x, y, id: Math.floor(Math.random() * 1e9), hp: kind === 'wall' ? 60 : 999 };
  if (kind === 'campfire') { s.fuel = FIRE.fuelMax; s.lit = true; }
  if (kind === 'spikes') s.armed = true;
  world.structures.push(s);
  return s;
}

export function nearestStructure(world, x, y, maxDist, kinds) {
  let best = null; let bestD = maxDist;
  for (const s of world.structures) {
    if (kinds && !kinds.includes(s.kind)) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

// A lit campfire near the point warms the player; the nearest one counts.
export function litFireNear(world, x, y, radius) {
  let best = null; let bestD = radius;
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

// Walls block movement: push a circle out of every wall rect it overlaps.
export function collideWalls(world, body) {
  for (const s of world.structures) {
    if (s.kind !== 'wall' || s.hp <= 0) continue;
    const hw = 26; const hh = 12;
    const cx = Math.max(s.x - hw, Math.min(body.x, s.x + hw));
    const cy = Math.max(s.y - hh, Math.min(body.y, s.y + hh));
    const dx = body.x - cx; const dy = body.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < body.radius * body.radius) {
      const d = Math.sqrt(d2) || 0.01;
      body.x = cx + (dx / d) * body.radius;
      body.y = cy + (dy / d) * body.radius;
    }
  }
}
