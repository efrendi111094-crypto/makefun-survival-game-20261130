// creatures.js — the valley's animals. Rabbits flee and feed you. Wolves
// hunt in packs after dark and keep their distance from a lit fire —
// except Greymaw, the Night Alpha, who comes for the fire itself.
import { WORLD, WOLF } from './config.js';
import { makeRng, range, chance } from './random.js';

export function makeCreatures(seed) {
  const rng = makeRng(seed ^ 0x51ab);
  const rabbits = [];
  for (let i = 0; i < 7; i += 1) {
    rabbits.push({
      kind: 'rabbit', x: range(rng, 200, WORLD.width - 200), y: range(rng, 200, WORLD.height - 200),
      vx: 0, vy: 0, hp: 3, alive: true, hop: rng() * 2, dir: rng() * Math.PI * 2,
    });
  }
  return { rng, wolves: [], rabbits, alphaSpawnedTonight: false, spawnT: 0 };
}

export function spawnWolfPack(creatures, player, night, alpha) {
  const count = alpha ? 1 : 2 + Math.min(2, night - 1);
  for (let i = 0; i < count; i += 1) {
    const angle = creatures.rng() * Math.PI * 2;
    const dist = 620 + creatures.rng() * 260;
    creatures.wolves.push({
      kind: alpha ? 'alpha' : 'wolf',
      x: clampSpawn(player.x + Math.cos(angle) * dist),
      y: clampSpawn(player.y + Math.sin(angle) * dist, true),
      vx: 0, vy: 0,
      hp: alpha ? WOLF.alphaHealth : WOLF.health,
      maxHp: alpha ? WOLF.alphaHealth : WOLF.health,
      biteT: 0, state: 'stalk', stateT: 0, howlT: 0,
      targetX: player.x, targetY: player.y,
    });
  }
}
function clampSpawn(v, isY) {
  const max = isY ? WORLD.height - 60 : WORLD.width - 60;
  return Math.max(60, Math.min(max, v));
}

// One wolf step: stalk toward the player, circle a lit fire, lunge, bite.
export function stepWolf(w, dt, game) {
  const p = game.player;
  const dx = p.x - w.x; const dy = p.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fire = game.nearestLitFire(w.x, w.y, WOLF.fireKeepOff + 40);
  const speed = w.kind === 'alpha' ? WOLF.alphaSpeed : WOLF.speed;
  w.biteT -= dt; w.stateT -= dt;
  let mx = 0; let my = 0;
  if (w.state === 'stalk') {
    // Alphas ignore fire. Ordinary wolves circle a lit fire instead of
    // walking into it — the fire is the player's answer to them. They
    // orbit the fire itself, whatever the player does near it, so a
    // player who stays by the fire is safe, and one who wanders is not.
    if (fire && w.kind !== 'alpha') {
      const fx = w.x - fire.x; const fy = w.y - fire.y;
      const fd = Math.hypot(fx, fy) || 1;
      const orbit = WOLF.fireKeepOff;
      mx = (-fy / fd) * 0.8 + (fx / fd) * (fd > orbit ? -0.5 : 0.5);
      my = (fx / fd) * 0.8 + (fy / fd) * (fd > orbit ? -0.5 : 0.5);
    } else {
      mx = dx / dist; my = dy / dist;
    }
    if (dist < 150 && (!fire || w.kind === 'alpha')) { w.state = 'lunge'; w.stateT = 0.45; }
  } else if (w.state === 'lunge') {
    mx = dx / dist * 2.1; my = dy / dist * 2.1;
    if (w.stateT <= 0) { w.state = 'stalk'; w.stateT = 0.6; }
  }
  w.x += mx * speed * dt;
  w.y += my * speed * dt;
  w.x = Math.max(30, Math.min(WORLD.width - 30, w.x));
  w.y = Math.max(30, Math.min(WORLD.height - 30, w.y));
  // Bite when close enough.
  if (dist < p.radius + WOLF.radius + 6 && w.biteT <= 0) {
    w.biteT = WOLF.biteCooldown;
    game.hurtPlayer(w.kind === 'alpha' ? WOLF.alphaBite : WOLF.bite, w.kind === 'alpha' ? 'Greymaw mauled you' : 'A wolf bit you');
    game.sfx('bite');
  }
  // Spikes hurt wolves that step on them.
  for (const s of game.world.structures) {
    if (s.kind === 'spikes' && s.armed && Math.hypot(w.x - s.x, w.y - s.y) < 34) {
      w.hp -= 40; s.armed = false;
      game.floaters.push({ x: w.x, y: w.y - 20, text: '-40 SPIKES!', color: '#ffb020', t: 0 });
      game.sfx('spike');
      if (w.hp <= 0) game.killWolf(w, 'spikes');
    }
  }
  // Walls slow wolves: they chew instead of passing.
  for (const s of game.world.structures) {
    if (s.kind === 'wall' && s.hp > 0 && Math.abs(w.x - s.x) < 34 && Math.abs(w.y - s.y) < 22) {
      s.hp -= 14 * dt;
      if (s.hp <= 0) game.floaters.push({ x: s.x, y: s.y - 20, text: 'WALL BROKEN!', color: '#ff5a4d', t: 0 });
    }
  }
}

export function stepRabbit(r, dt, game) {
  if (!r.alive) return;
  const p = game.player;
  const dist = Math.hypot(p.x - r.x, p.y - r.y);
  r.hop -= dt;
  if (dist < 170) {
    // Flee the player in hops.
    const a = Math.atan2(r.y - p.y, r.x - p.x);
    r.dir = a + (game.creatures.rng() - 0.5) * 0.6;
    if (r.hop <= 0) {
      r.hop = 0.5 + game.creatures.rng() * 0.5;
      r.vx = Math.cos(r.dir) * 260; r.vy = Math.sin(r.dir) * 260;
    }
  } else if (r.hop <= 0) {
    r.hop = 1 + game.creatures.rng() * 2;
    r.dir = game.creatures.rng() * Math.PI * 2;
    r.vx = Math.cos(r.dir) * 40; r.vy = Math.sin(r.dir) * 40;
  }
  r.x += r.vx * dt; r.y += r.vy * dt;
  r.vx *= 0.9; r.vy *= 0.9;
  r.x = Math.max(40, Math.min(WORLD.width - 40, r.x));
  r.y = Math.max(40, Math.min(WORLD.height - 40, r.y));
}

export function stepCreatures(creatures, dt, game) {
  creatures.spawnT -= dt;
  for (const w of creatures.wolves) stepWolf(w, dt, game);
  creatures.wolves = creatures.wolves.filter((w) => w.hp > 0);
  for (const r of creatures.rabbits) stepRabbit(r, dt, game);
  // A rabbit that wanders too close to a wolf becomes dinner instead.
  for (const w of creatures.wolves) {
    for (const r of creatures.rabbits) {
      if (r.alive && Math.hypot(w.x - r.x, w.y - r.y) < 26) {
        r.alive = false;
        w.hp = Math.min(w.maxHp, w.hp + 8);
      }
    }
  }
}
