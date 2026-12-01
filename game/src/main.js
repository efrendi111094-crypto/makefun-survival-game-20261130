// main.js — Ashenvale's spine: the game object, the fixed-step loop,
// input, and the rules that tie the systems together (night spawns,
// fire fuel, sleeping, winning and losing).
import { VIEW, WORLD, DAY_LENGTH, NIGHT_LENGTH, NIGHTS_TO_WIN, FIRE, NAMES } from './config.js';
import { makeWorld, litFireNear } from './world.js';
import { makeClock, stepClock, isNight } from './weather.js';
import { makeCreatures, spawnWolfPack, stepCreatures } from './creatures.js';
import { makePlayer, stepPlayer, stepRegrow, tryGather, tryAttack, tryCraft, tryBuild, eatSelected, useBandage } from './player.js';
import { makeCamera, updateCamera, render } from './render.js';
import { makeAudio, ensureAudio, playSfx, updateAmbience } from './audio.js';
import { stageShot } from './shots.js';

const SEED_DEFAULT = 20261130;

export function makeGame(seed) {
  const game = {
    seed,
    world: null, worldWidth: WORLD.width, worldHeight: WORLD.height,
    clock: null, creatures: null, player: null,
    camera: makeCamera(),
    audio: makeAudio(),
    floaters: [],
    toast: null,
    screen: 'title', // title | play | over | win
    time: 0,
    mouse: { x: VIEW.width / 2, y: VIEW.height / 2 },
    input: { up: false, down: false, left: false, right: false, run: false },
    craftRows: [],
    shotMode: false,
    wasNight: false,
    torchLit: false,
  };
  game.reset = () => resetGame(game);
  game.step = (dt, silent) => stepGame(game, dt, silent);
  game.sfx = (name) => playSfx(game.audio, name);
  game.isNight = () => isNight(game.clock);
  game.nearestLitFire = (x, y, r) => litFireNear(game.world, x, y, r);
  game.hurtPlayer = (dmg, cause) => hurtPlayer(game, dmg, cause);
  game.killWolf = (w, how) => killWolf(game, w, how);
  resetGame(game);
  return game;
}

function resetGame(game) {
  game.world = makeWorld(game.seed);
  game.clock = makeClock(game.seed);
  game.creatures = makeCreatures(game.seed);
  game.player = makePlayer();
  game.camera = makeCamera();
  game.floaters = [];
  game.toast = null;
  game.screen = 'title';
  game.wasNight = false;
  game.torchLit = false;
  game.creatures.alphaSpawnedTonight = false;
}

function stepGame(game, dt, silent) {
  game.time += dt;
  if (game.screen !== 'play') return;
  const p = game.player;
  const wasNight = game.wasNight;
  stepClock(game.clock, dt, (day) => onNewDay(game, day));
  const night = isNight(game.clock);
  game.wasNight = night;
  // Dusk: the pack arrives. Nights 3 and 7, Greymaw comes with them.
  if (night && !wasNight) {
    spawnWolfPack(game.creatures, p, game.clock.day, false);
    if (game.clock.day === 3 || game.clock.day === NIGHTS_TO_WIN) {
      spawnWolfPack(game.creatures, p, game.clock.day, true);
      game.toast = { text: `NIGHT ${game.clock.day} — ${NAMES.alpha} hunts your fire!`, t: 0 };
      if (!silent) game.sfx('howl');
    } else {
      game.toast = { text: `Night ${game.clock.day} — wolves are out. Stay by the fire.`, t: 0 };
      if (!silent) game.sfx('night');
    }
  }
  // A second pack mid-night if the first is gone.
  game.creatures.spawnT -= dt;
  if (night && game.creatures.wolves.length === 0 && game.creatures.spawnT <= 0) {
    game.creatures.spawnT = 26;
    spawnWolfPack(game.creatures, p, game.clock.day, false);
  }
  stepPlayer(p, dt, game.input, game);
  stepCreatures(game.creatures, dt, game);
  stepRegrow(game.world, dt);
  game.torchLit = p.tools.torch;
  // Campfires burn down; rain drowns them faster.
  for (const s of game.world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const burn = FIRE.burnPerSec * (game.clock.weather === 'rain' ? FIRE.rainBurnExtra : 1);
    s.fuel -= burn * dt;
    if (s.fuel <= 0) {
      s.lit = false; s.fuel = 0;
      game.floaters.push({ x: s.x, y: s.y - 30, text: 'The fire died!', color: '#ff8a7a', t: 0 });
      game.toast = { text: 'Your campfire went out — feed it wood (E) to relight', t: 0 };
    }
  }
  // Floaters and toasts age.
  for (const f of game.floaters) f.t += dt;
  game.floaters = game.floaters.filter((f) => f.t < 1.4);
  if (game.toast) {
    game.toast.t += dt;
    if (game.toast.t > 4) game.toast = null;
  }
  updateCamera(game.camera, p.x, p.y);
  updateAmbience(game.audio, !!litFireNear(game.world, p.x, p.y, FIRE.warmRadius), night);
  if (p.health <= 0) {
    game.screen = 'over';
    if (!silent) game.sfx('death');
  }
}

function onNewDay(game, day) {
  const p = game.player;
  p.nightsSurvived = day - 1;
  if (day > NIGHTS_TO_WIN) {
    game.screen = 'win';
    game.sfx('win');
    return;
  }
  game.toast = { text: `Dawn of Day ${day} — you survived the night. Gather, build, eat.`, t: 0 };
  game.sfx('dawn');
}

function hurtPlayer(game, dmg, cause) {
  const p = game.player;
  p.health = Math.max(0, p.health - dmg);
  p.lastHurt = cause;
  game.floaters.push({ x: p.x, y: p.y - 30, text: `-${dmg}`, color: '#ff5a4d', t: 0 });
}

function killWolf(game, w, how) {
  const p = game.player;
  w.hp = 0;
  p.kills += 1;
  p.inv.pelt = (p.inv.pelt ?? 0) + 1;
  game.floaters.push({ x: w.x, y: w.y - 26, text: w.kind === 'alpha' ? 'GREYMAW DRIVEN OFF! +1 pelt' : '+1 Wolf pelt', color: '#ffd76a', t: 0 });
  game.sfx('harvest');
}

// --- interaction --------------------------------------------------------
function interact(game) {
  const p = game.player;
  const shelter = game.world.structures.find((s) => s.kind === 'shelter' && Math.hypot(s.x - p.x, s.y - p.y) < 90);
  if (shelter && isNight(game.clock)) {
    // Sleep the night away: skip to dawn, hungry but rested.
    p.hunger = Math.max(0, p.hunger - 25);
    p.health = Math.min(100, p.health + 12);
    game.clock.t = 0;
    game.clock.day += 1;
    onNewDay(game, game.clock.day);
    game.toast = { text: 'You slept in the lean-to. Dawn comes — hungry, but alive.', t: 0 };
    return;
  }
  const fire = game.world.structures.find((s) => s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < 110);
  if (fire && !fire.lit && (p.inv.wood ?? 0) >= 1) {
    p.inv.wood -= 1;
    fire.lit = true; fire.fuel = FIRE.woodFuel;
    game.floaters.push({ x: fire.x, y: fire.y - 30, text: 'Fire relit!', color: '#ffb347', t: 0 });
    game.sfx('build');
    return;
  }
  if (fire && fire.lit && (p.inv.wood ?? 0) >= 1) {
    p.inv.wood -= 1;
    fire.fuel = Math.min(FIRE.fuelMax, fire.fuel + FIRE.woodFuel);
    game.floaters.push({ x: fire.x, y: fire.y - 30, text: `+${FIRE.woodFuel} fuel`, color: '#ffb347', t: 0 });
    game.sfx('chop');
    return;
  }
  tryGather(p, game);
}

function clickAt(game, sx, sy) {
  const p = game.player;
  if (game.screen === 'title') { game.screen = 'play'; ensureAudio(game.audio); game.sfx('dawn'); return; }
  if (game.screen === 'over' || game.screen === 'win') return;
  // Craft panel clicks.
  if (p.craftOpen) {
    for (const row of game.craftRows) {
      if (sy >= row.y && sy <= row.y + row.h) {
        if (row.kind === 'craft') tryCraft(p, game, row.id);
        else {
          p.buildMode = row.id;
          p.craftOpen = false;
          game.toast = { text: `Placing ${row.id} — click the ground near Mara`, t: 0 };
        }
        return;
      }
    }
    p.craftOpen = false;
    return;
  }
  // Build placement.
  if (p.buildMode) {
    const wx = sx + game.camera.x; const wy = sy + game.camera.y;
    if (Math.hypot(wx - p.x, wy - p.y) < 280 && tryBuild(p, game, p.buildMode, wx, wy)) {
      p.buildMode = null;
    }
    return;
  }
  // World click: attack toward it, or gather what's near Mara.
  const wx = sx + game.camera.x; const wy = sy + game.camera.y;
  const nearWolf = game.creatures.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 130);
  const nearRabbit = game.creatures.rabbits.some((r) => r.alive && Math.hypot(r.x - p.x, r.y - p.y) < 110);
  if (nearWolf || nearRabbit) tryAttack(p, game, wx, wy);
  else tryGather(p, game);
}

// --- input --------------------------------------------------------------
function setupInput(game, canvas) {
  const key = (code) => {
    switch (code) {
      case 'KeyW': case 'ArrowUp': return 'up';
      case 'KeyS': case 'ArrowDown': return 'down';
      case 'KeyA': case 'ArrowLeft': return 'left';
      case 'KeyD': case 'ArrowRight': return 'right';
      default: return null;
    }
  };
  window.addEventListener('keydown', (e) => {
    const dir = key(e.code);
    if (dir) { game.input[dir] = true; e.preventDefault(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { game.input.run = true; return; }
    if (game.screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      game.screen = 'play'; ensureAudio(game.audio); game.sfx('dawn'); return;
    }
    if ((game.screen === 'over' || game.screen === 'win') && e.code === 'KeyR') {
      game.reset(); game.screen = 'play'; return;
    }
    if (game.screen !== 'play') return;
    const p = game.player;
    if (e.code === 'KeyE') interact(game);
    else if (e.code === 'KeyC') { p.craftOpen = !p.craftOpen; p.buildMode = null; }
    else if (e.code === 'KeyB') {
      const order = ['campfire', 'wall', 'spikes', 'shelter'];
      const i = order.indexOf(p.buildMode);
      p.buildMode = order[(i + 1) % order.length];
      p.craftOpen = false;
      game.toast = { text: `Placing ${p.buildMode} — click the ground near Mara (Esc cancels)`, t: 0 };
    }
    else if (e.code === 'Escape') { p.buildMode = null; p.craftOpen = false; }
    else if (e.code === 'KeyF') eatSelected(p, game);
    else if (e.code === 'KeyH') useBandage(p, game);
    else if (e.code === 'KeyM') { game.audio.muted = !game.audio.muted; }
    else if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= p.hotbar.length) p.selected = n - 1;
    }
  });
  window.addEventListener('keyup', (e) => {
    const dir = key(e.code);
    if (dir) game.input[dir] = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') game.input.run = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    game.mouse.x = (e.clientX - r.left) * (VIEW.width / r.width);
    game.mouse.y = (e.clientY - r.top) * (VIEW.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    ensureAudio(game.audio);
    const r = canvas.getBoundingClientRect();
    const sx = (e.clientX - r.left) * (VIEW.width / r.width);
    const sy = (e.clientY - r.top) * (VIEW.height / r.height);
    clickAt(game, sx, sy);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// --- boot ---------------------------------------------------------------
export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed') || SEED_DEFAULT);
  const game = makeGame(seed);
  setupInput(game, canvas);
  const shot = params.get('shot');
  if (shot) {
    game.shotMode = true;
    stageShot(shot, game);
    game.screen = 'play';
    render(ctx, game);
    window.__ashenvale = { game, shot, ready: true };
  } else {
    window.__ashenvale = { game, ready: true };
  }
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!game.shotMode) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) { game.step(STEP, false); acc -= STEP; n += 1; }
      if (n === 5) acc = 0;
    } else {
      game.time += dt; // keep flames flickering in the still frame
    }
    render(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return game;
}

boot();
