// render.js — everything the eye sees: the valley, its light, its weather,
// and a HUD drawn in the same ember-and-parchment art as the world.
import { VIEW, WORLD, DAY_LENGTH, NIGHT_LENGTH, FIRE, ITEMS, RECIPES, BUILDS, NAMES } from './config.js';
import { darkness, isNight, clockLabel } from './weather.js';
import { litFireNear } from './world.js';

const TONE = {
  moss: '#5d7a3a', dirt: '#8a6a42', ember: '#7d5a33', fern: '#4c6e35',
};
const GRASS_A = '#6f8f3f';
const GRASS_B = '#5b7a33';

export function makeCamera() { return { x: 0, y: 0 }; }
export function updateCamera(cam, px, py) {
  const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, px - VIEW.width / 2));
  const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, py - VIEW.height / 2));
  cam.x += (tx - cam.x) * 0.12;
  cam.y += (ty - cam.y) * 0.12;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha ?? 0.92;
  ctx.fillStyle = '#241a10';
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2;
  rr(ctx, x + 1, y + 1, w - 2, h - 2, 9); ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) { rr(ctx, x + 2, y + 2, (w - 4) * Math.min(1, frac), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  ctx.restore();
}

export function render(ctx, game) {
  const { world, player, clock, creatures } = game;
  const cam = game.camera;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  drawGround(ctx, world, cam);
  drawPond(ctx, world);
  drawShrine(ctx, world);
  drawStructures(ctx, world, game);
  drawNodes(ctx, world, cam);
  drawRabbits(ctx, creatures);
  drawWolves(ctx, creatures, game);
  drawPlayer(ctx, player, game);
  drawFloaters(ctx, game);
  if (player.buildMode) drawBuildGhost(ctx, player, game);
  ctx.restore();
  drawWeatherFx(ctx, clock);
  drawNight(ctx, game);
  drawHud(ctx, game);
  if (game.screen === 'title') drawTitle(ctx, game);
  if (game.screen === 'over') drawEndScreen(ctx, game, false);
  if (game.screen === 'win') drawEndScreen(ctx, game, true);
  if (player.craftOpen) drawCraftPanel(ctx, game);
  if (game.toast) drawToast(ctx, game);
}

// --- the valley ---------------------------------------------------------
function drawGround(ctx, world, cam) {
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW.width + 40, VIEW.height + 40);
  // Patchwork ground tones.
  for (const p of world.patches) {
    if (p.x + p.r < cam.x - 40 || p.x - p.r > cam.x + VIEW.width + 40) continue;
    if (p.y + p.r < cam.y - 40 || p.y - p.r > cam.y + VIEW.height + 40) continue;
    ctx.fillStyle = TONE[p.tone];
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Speckled grass tufts for texture.
  ctx.fillStyle = GRASS_B;
  for (let i = 0; i < 240; i += 1) {
    const gx = ((i * 397) % WORLD.width);
    const gy = ((i * 631) % WORLD.height);
    if (gx < cam.x - 10 || gx > cam.x + VIEW.width + 10 || gy < cam.y - 10 || gy > cam.y + VIEW.height + 10) continue;
    ctx.fillRect(gx, gy, 5, 2);
  }
  // World edge: the valley is ringed by dark pines.
  ctx.strokeStyle = '#2c4423'; ctx.lineWidth = 34;
  ctx.strokeRect(17, 17, WORLD.width - 34, WORLD.height - 34);
}

function drawPond(ctx, world) {
  const p = world.pond;
  ctx.save();
  ctx.fillStyle = '#3f6d8a';
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5b8dab';
  ctx.beginPath(); ctx.ellipse(p.x - 20, p.y - 14, p.rx * 0.78, p.ry * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7fb2cf'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * 0.55, p.ry * 0.5, 0, 0.3, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x + 60, p.y + 30, p.rx * 0.3, p.ry * 0.28, 0, 2.6, 4.6); ctx.stroke();
  ctx.fillStyle = '#eaf4ff'; ctx.font = 'italic 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Mirror Pond', p.x, p.y + p.ry + 18);
  ctx.restore();
}

function drawShrine(ctx, world) {
  const s = world.shrine;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Stone circle.
  ctx.fillStyle = '#8b8578';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * 46, Math.sin(a) * 46, 9, 0, Math.PI * 2); ctx.fill();
  }
  // The First Fire's brazier: an ember that never goes out.
  ctx.fillStyle = '#5d5348';
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9a2a';
  ctx.beginPath(); ctx.arc(0, -2, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, -3, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5e9c8'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Shrine of the First Fire', 0, 78);
  ctx.restore();
}

function drawNodes(ctx, world, cam) {
  // Sort by y so nearer things overlap farther ones.
  const list = world.nodes.filter((n) => n.hp > 0
    && n.x > cam.x - 90 && n.x < cam.x + VIEW.width + 90
    && n.y > cam.y - 120 && n.y < cam.y + VIEW.height + 90);
  list.sort((a, b) => a.y - b.y);
  for (const n of list) drawNode(ctx, n);
}

function drawNode(ctx, n) {
  ctx.save();
  ctx.translate(n.x, n.y);
  if (n.kind === 'tree') {
    const s = n.size;
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-4 * s, -6, 8 * s, 14);
    const greens = n.autumn ? ['#c96a1e', '#d98a2b', '#b84d16'] : ['#2f5d2a', '#3a6e31', '#274d22'];
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = greens[i];
      const w = (46 - i * 11) * s; const y = -14 - i * 20 * s;
      ctx.beginPath();
      ctx.moveTo(0, y - 22 * s); ctx.lineTo(-w / 2, y + 6); ctx.lineTo(w / 2, y + 6);
      ctx.closePath(); ctx.fill();
    }
    if (n.hp < 3) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(3 - n.hp), 0, -78 * s);
    }
  } else if (n.kind === 'rock') {
    ctx.fillStyle = '#8d97a3';
    ctx.beginPath(); ctx.ellipse(0, 0, 22 * n.size, 15 * n.size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#aab4bf';
    ctx.beginPath(); ctx.ellipse(-5 * n.size, -4, 11 * n.size, 7 * n.size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6e7883';
    ctx.beginPath(); ctx.ellipse(8 * n.size, 4, 8 * n.size, 5 * n.size, 0, 0, Math.PI * 2); ctx.fill();
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#3d6b2f';
    ctx.beginPath(); ctx.arc(-10, 0, 13 * n.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10, -2, 14 * n.size, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -10, 13 * n.size, 0, Math.PI * 2); ctx.fill();
    if (n.berries > 0) {
      ctx.fillStyle = '#e5484d';
      for (let i = 0; i < n.berries; i += 1) {
        const a = (i / n.berries) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 11, -4 + Math.sin(a) * 7, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    // Dry grass fiber: a few muted blades, not a yellow shout.
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = '#a89a4a'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath(); ctx.moveTo(i * 6, 4); ctx.quadraticCurveTo(i * 6 + 2, -8, i * 6 + 4, -11); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawStructures(ctx, world, game) {
  for (const s of world.structures) {
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#7a7f88';
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * 20, Math.sin(a) * 14, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#6b4a26';
      ctx.fillRect(-16, -2, 32, 5);
      ctx.fillRect(-16, -2, 32, 5);
      ctx.save(); ctx.translate(0, 0); ctx.rotate(0.6); ctx.fillRect(-16, -2, 32, 5); ctx.restore();
      ctx.save(); ctx.rotate(-0.6); ctx.fillRect(-16, -2, 32, 5); ctx.restore();
      if (s.lit) {
        const flick = 1 + Math.sin(game.time * 9 + s.x) * 0.12;
        ctx.fillStyle = 'rgba(255,150,40,0.25)';
        ctx.beginPath(); ctx.arc(0, -6, 34 * flick, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath(); ctx.moveTo(0, -34 * flick); ctx.quadraticCurveTo(12, -12, 6, 2); ctx.quadraticCurveTo(0, -6, -6, 2); ctx.quadraticCurveTo(-12, -12, 0, -34 * flick); ctx.fill();
        ctx.fillStyle = '#ffd76a';
        ctx.beginPath(); ctx.moveTo(0, -20 * flick); ctx.quadraticCurveTo(7, -6, 3, 2); ctx.quadraticCurveTo(-3, 2, -7, -6); ctx.quadraticCurveTo(0, -12, 0, -20 * flick); ctx.fill();
      }
    } else if (s.kind === 'wall') {
      if (s.hp <= 0) { ctx.restore(); continue; }
      ctx.fillStyle = '#7a5230';
      rr(ctx, -28, -14, 56, 28, 4); ctx.fill();
      ctx.fillStyle = '#8f6538';
      ctx.fillRect(-28, -14, 56, 9);
      ctx.fillStyle = '#5d3c1e';
      ctx.fillRect(-28, -1, 56, 2);
      ctx.fillRect(-9, -14, 2, 28); ctx.fillRect(9, -14, 2, 28);
      if (s.hp < 60) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(`HP ${Math.ceil(s.hp)}`, 0, -20);
      }
    } else if (s.kind === 'spikes') {
      ctx.fillStyle = s.armed ? '#c9b458' : '#8a7a4a';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(i * 14 - 6, 8); ctx.lineTo(i * 14, -14); ctx.lineTo(i * 14 + 6, 8); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#5d3c1e';
      ctx.fillRect(-22, 6, 44, 5);
    } else if (s.kind === 'shelter') {
      ctx.fillStyle = '#6b4a26';
      ctx.fillRect(-34, -26, 5, 30); ctx.fillRect(29, -26, 5, 30);
      ctx.fillStyle = '#a9803e';
      ctx.save(); ctx.rotate(-0.32); ctx.fillRect(-38, -34, 76, 8); ctx.restore();
      ctx.fillStyle = '#7d5a33';
      ctx.fillRect(-30, 2, 60, 5);
      ctx.fillStyle = '#f5e9c8'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('LEAN-TO · press E to sleep', 0, 22);
    }
    ctx.restore();
  }
}

function drawRabbits(ctx, creatures) {
  for (const r of creatures.rabbits) {
    if (!r.alive) continue;
    ctx.save(); ctx.translate(r.x, r.y);
    ctx.fillStyle = '#cbb9a0';
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-8, -8, 3, 8, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2, -9, 3, 8, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.arc(9, -2, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawWolves(ctx, creatures, game) {
  for (const w of creatures.wolves) {
    ctx.save(); ctx.translate(w.x, w.y);
    const alpha = w.kind === 'alpha';
    const body = alpha ? '#3a3f4a' : '#5d6068';
    const dir = Math.sign(game.player.x - w.x) || 1;
    ctx.scale(dir, 1);
    // Tail, body, head, ears, snout — a silhouette you can read at a glance.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-30, -8); ctx.lineTo(-28, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -6, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -14); ctx.lineTo(13, -24); ctx.lineTo(17, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -14); ctx.lineTo(21, -24); ctx.lineTo(25, -13); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(24, -8); ctx.lineTo(34, -4); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = alpha ? '#ff3b30' : '#ffd76a';
    ctx.beginPath(); ctx.arc(18, -8, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-14, 18); ctx.moveTo(-4, 9); ctx.lineTo(-4, 19); ctx.moveTo(6, 9); ctx.lineTo(6, 19); ctx.moveTo(13, 8); ctx.lineTo(15, 18); ctx.stroke();
    if (alpha) {
      ctx.save();
      ctx.scale(dir, 1); // un-mirror the label: text must read left to right
      ctx.fillStyle = '#ff3b30'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(NAMES.alpha, 0, -34);
      ctx.restore();
    }
    // Health bar over hurt wolves.
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(-20, -32, 40, 5);
      ctx.fillStyle = '#ff5a4d'; ctx.fillRect(-19, -31, 38 * (w.hp / w.maxHp), 3);
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, p, game) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Warmth ring: the fire's safe radius, drawn faintly so the player
  // can read where the wolves will not follow.
  const fire = litFireNear(game.world, p.x, p.y, FIRE.warmRadius + 60);
  if (fire) {
    ctx.strokeStyle = 'rgba(255,180,80,0.25)'; ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(fire.x - p.x, fire.y - p.y, FIRE.warmRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Mara: russet cloak, hood, satchel, and the axe she swings.
  const bob = p.moving ? Math.sin(game.time * 11) * 2 : 0;
  ctx.translate(0, bob);
  ctx.fillStyle = '#7a2e1d';
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(13, -14, 11, 8); ctx.lineTo(-11, 8); ctx.quadraticCurveTo(-13, -14, 0, -26); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(0, -20, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a2e1d';
  ctx.beginPath(); ctx.arc(0, -22, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#3d2b1f';
  ctx.fillRect(-10, -2, 20, 3); // belt
  ctx.fillStyle = '#8f6538';
  ctx.fillRect(9, -6, 7, 9); // satchel
  // Axe swing arc.
  if (p.swing > 0) {
    const a0 = p.swingDir - 1.1; const a1 = p.swingDir + 1.1;
    ctx.strokeStyle = 'rgba(255,240,200,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 52, a0, a1); ctx.stroke();
    ctx.strokeStyle = '#c9d2d8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 52, a0 + (1 - p.swing) * 2.2, a0 + (1 - p.swing) * 2.2 + 0.5); ctx.stroke();
  }
  // Torch glow in hand.
  if (p.tools.torch) {
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath(); ctx.arc(14 * p.face, -10, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Gather progress ring.
  if (p.gather) {
    const f = p.gather.t / p.gather.need;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, -34, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, -34, 16, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawFloaters(ctx, game) {
  ctx.save();
  ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of game.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 34);
  }
  ctx.restore();
}

function drawBuildGhost(ctx, p, game) {
  const m = game.mouse;
  const wx = m.x + game.camera.x; const wy = m.y + game.camera.y;
  const ok = Math.hypot(wx - p.x, wy - p.y) < 260;
  ctx.save();
  ctx.globalAlpha = ok ? 0.75 : 0.35;
  ctx.translate(wx, wy);
  ctx.fillStyle = p.buildMode === 'campfire' ? '#ff9a2a' : '#8f6538';
  if (p.buildMode === 'campfire') { ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); }
  else if (p.buildMode === 'wall') { rr(ctx, -28, -14, 56, 28, 4); ctx.fill(); }
  else if (p.buildMode === 'spikes') { ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(10, 8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill(); }
  else { ctx.fillRect(-34, -30, 68, 34); }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(ok ? `Click to build · ${p.buildMode} (Esc cancels)` : 'Too far from Mara — move closer', wx, wy - 34);
  ctx.restore();
}

// --- night, weather -----------------------------------------------------
function drawNight(ctx, game) {
  const dark = darkness(game.clock);
  if (dark <= 0.02) return;
  ctx.save();
  ctx.fillStyle = `rgba(8,12,34,${(dark * 0.74).toFixed(3)})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Warm pools of light, added back into the dark: the fire, the torch,
  // Mara herself and the shrine's ember. 'lighter' keeps the ground's
  // colour instead of punching a bright hole through the night.
  ctx.globalCompositeOperation = 'lighter';
  const cam = game.camera;
  const lights = [];
  lights.push({ x: game.player.x - cam.x, y: game.player.y - cam.y, r: game.player.tools.torch ? 150 : 95, warm: 0.34 });
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.lit) lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 165, warm: 0.5 });
  }
  lights.push({ x: game.world.shrine.x - cam.x, y: game.world.shrine.y - cam.y, r: 80, warm: 0.3 });
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(255,176,74,${l.warm})`);
    g.addColorStop(0.6, `rgba(255,140,50,${(l.warm * 0.45).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWeatherFx(ctx, clock) {
  if (clock.weather === 'rain') {
    // Procedural streaks, driven by the clock so they read in a frozen
    // staged frame as well as in live play.
    ctx.save();
    ctx.strokeStyle = 'rgba(180,210,235,0.5)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 70; i += 1) {
      const x = (i * 173 + 41) % 1280;
      const y = ((i * 97 + clock.t * 640) % 860) - 40;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 16); ctx.stroke();
    }
    ctx.restore();
  }
  if (clock.weather === 'fog') {
    ctx.save();
    ctx.fillStyle = 'rgba(210,220,225,0.10)';
    for (let i = 0; i < 5; i += 1) {
      const y = 120 + i * 140 + Math.sin(clock.t * 0.2 + i) * 20;
      ctx.beginPath(); ctx.ellipse(640, y, 700, 46, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// --- HUD ----------------------------------------------------------------
function drawHud(ctx, game) {
  const { player, clock } = game;
  const night = isNight(clock);
  // Top bar: place, clock, weather, objective.
  panel(ctx, 12, 10, 700, 54, 0.9);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('ASHENVALE', 26, 28);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Survive ${7} nights · Night ${clock.day} of 7`, 26, 50);
  // Day/night dial.
  const cx = 560; const cy = 37;
  ctx.fillStyle = '#0e1526'; ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2; ctx.stroke();
  const frac = clock.t / (DAY_LENGTH + NIGHT_LENGTH);
  const ang = -Math.PI / 2 + frac * Math.PI * 2;
  ctx.fillStyle = night ? '#cdd7ff' : '#ffd76a';
  ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui';
  ctx.fillText(clockLabel(clock), 588, 30);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '12px system-ui';
  ctx.fillText(`${night ? 'NIGHT' : 'DAY'} · ${clock.weather.toUpperCase()}`, 588, 50);
  // Vitals, top right.
  panel(ctx, VIEW.width - 268, 10, 256, 54, 0.9);
  bar(ctx, VIEW.width - 256, 18, 232, 16, player.health / 100, '#e5484d', `HP ${Math.ceil(player.health)}`);
  bar(ctx, VIEW.width - 256, 40, 232, 16, player.hunger / 100, '#f2a541', `HUNGER ${Math.ceil(player.hunger)}`);
  // Stamina under the vitals.
  bar(ctx, VIEW.width - 256, 66, 232, 10, player.stamina / 100, '#7ec850', 'STAMINA');
  // Hotbar, bottom centre.
  const slot = 62; const gap = 6;
  const bw = player.hotbar.length * (slot + gap) + 12;
  const bx = (VIEW.width - bw) / 2; const by = VIEW.height - 78;
  panel(ctx, bx, by, bw, 68, 0.9);
  player.hotbar.forEach((item, i) => {
    const x = bx + 6 + i * (slot + gap); const y = by + 6;
    ctx.fillStyle = i === player.selected ? '#d9a441' : '#3a2c18';
    rr(ctx, x, y, slot, 56, 8); ctx.fill();
    if (i === player.selected) { ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, slot - 2, 54, 7); ctx.stroke(); }
    ctx.fillStyle = ITEMS[item].color;
    ctx.beginPath(); ctx.arc(x + slot / 2, y + 20, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#241a10'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ITEMS[item].icon, x + slot / 2, y + 21);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui';
    ctx.fillText(`×${player.inv[item] ?? 0}`, x + slot / 2, y + 45);
    ctx.fillStyle = '#f5e9c8'; ctx.font = '10px system-ui';
    ctx.fillText(`${i + 1}`, x + 8, y + 10);
  });
  // Objective checklist, left.
  panel(ctx, 12, 84, 236, 128, 0.88);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('TONIGHT\'S WORK', 26, 102);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '13px system-ui';
  const checks = [
    [`Gather wood & stone`, player.gathered >= 4],
    [`Build a campfire (B)`, player.built >= 1],
    [`Craft a torch or axe (C)`, player.crafted >= 1],
    [`Eat before hunger hits 0`, player.hunger > 40],
  ];
  checks.forEach(([label, done], i) => {
    ctx.fillStyle = done ? '#9fe8a9' : '#f5e9c8';
    ctx.fillText(`${done ? '✓' : '○'} ${label}`, 26, 126 + i * 20);
  });
  // Threat banner when wolves are near.
  const near = game.creatures.wolves.filter((w) => Math.hypot(w.x - player.x, w.y - player.y) < 420);
  if (near.length > 0) {
    const alpha = near.some((w) => w.kind === 'alpha');
    panel(ctx, VIEW.width / 2 - 190, 84, 380, 34, 0.92);
    ctx.fillStyle = alpha ? '#ff5a4d' : '#ffb020'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(alpha ? `⚠ ${NAMES.alpha} IS HERE ⚠` : `⚠ ${near.length} WOLF${near.length > 1 ? 'VES' : ''} CLOSING IN — STAY BY THE FIRE ⚠`, VIEW.width / 2, 102);
  }
  // Controls hint, bottom left — kept short so it never runs under the hotbar.
  ctx.fillStyle = 'rgba(245,233,200,0.85)'; ctx.font = '11px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('WASD move · Click gather / attack · E interact · C craft · B build · F eat', 14, VIEW.height - 14);
  // Kill/gather counters, bottom left above the hint.
  ctx.fillStyle = '#f5e9c8'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(`Wolves ${player.kills} · Gathered ${player.gathered} · Built ${player.built}`, 14, VIEW.height - 34);
  // Minimap, bottom right.
  drawMinimap(ctx, game);
}

function drawMinimap(ctx, game) {
  const mw = 150; const mh = 110;
  const x0 = VIEW.width - mw - 14; const y0 = VIEW.height - mh - 88;
  panel(ctx, x0 - 4, y0 - 4, mw + 8, mh + 8, 0.85);
  const sx = mw / WORLD.width; const sy = mh / WORLD.height;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, mw, mh); ctx.clip();
  ctx.fillStyle = '#4c6e35'; ctx.fillRect(x0, y0, mw, mh);
  ctx.fillStyle = '#3f6d8a';
  ctx.beginPath(); ctx.ellipse(x0 + game.world.pond.x * sx, y0 + game.world.pond.y * sy, game.world.pond.rx * sx, game.world.pond.ry * sy, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(x0 + game.world.shrine.x * sx, y0 + game.world.shrine.y * sy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9a2a';
  for (const s of game.world.structures) {
    if (s.kind === 'campfire' && s.lit) { ctx.beginPath(); ctx.arc(x0 + s.x * sx, y0 + s.y * sy, 4, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.fillStyle = '#ff5a4d';
  for (const w of game.creatures.wolves) { ctx.fillRect(x0 + w.x * sx - 2, y0 + w.y * sy - 2, 4, 4); }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x0 + game.player.x * sx, y0 + game.player.y * sy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
  ctx.strokeRect(x0 + game.camera.x * sx, y0 + game.camera.y * sy, VIEW.width * sx, VIEW.height * sy);
  ctx.restore();
  ctx.fillStyle = '#f5e9c8'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('ASHENVALE', x0, y0 - 8);
}

function drawToast(ctx, game) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, game.toast.t * 2);
  panel(ctx, VIEW.width / 2 - 260, 132, 520, 36, 0.95);
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(game.toast.text, VIEW.width / 2, 150);
  ctx.restore();
}

// --- screens ------------------------------------------------------------
function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,8,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 330, 130, 660, 430, 0.96);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('ASHENVALE', VIEW.width / 2, 210);
  ctx.fillStyle = '#ff9a2a'; ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Survive 7 nights in the Ember Valley', VIEW.width / 2, 248);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '15px system-ui';
  const lines = [
    'Gather wood, stone, berries and fiber by day.',
    'Craft an axe, a torch, a roast meal — then build a campfire,',
    'walls and spike traps before the wolves come out at night.',
    'Rain drowns fires. Cold bites. Greymaw, the Night Alpha,',
    'hunts on nights 3 and 7. See the dawn of Day 8 — and live.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW.width / 2, 292 + i * 24));
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('CLICK or press ENTER to begin', VIEW.width / 2, 448);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '13px system-ui';
  ctx.fillText('WASD move · Shift run · Click gather / attack · E interact · C craft · B build · F eat', VIEW.width / 2, 480);
  ctx.fillText('7 nights · 5 crafts · 4 builds · 3 wolf packs · 1 alpha · rain, fog & cold', VIEW.width / 2, 508);
  ctx.restore();
}

function drawEndScreen(ctx, game, won) {
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20,30,10,0.6)' : 'rgba(20,8,8,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, VIEW.width / 2 - 300, 200, 600, 330, 0.96);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#9fe8a9' : '#ff8a7a';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(won ? 'DAWN OF DAY 8' : 'THE VALLEY KEEPS YOU', VIEW.width / 2, 268);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '17px system-ui';
  ctx.fillText(won
    ? 'Mara watched the sun rise over Ashenvale — alive, fed, and warm.'
    : `${game.player.lastHurt || 'The night was too much.'}`, VIEW.width / 2, 306);
  const p = game.player;
  ctx.font = '15px system-ui';
  const stats = [
    `Nights survived: ${p.nightsSurvived} / 7`,
    `Wolves driven off: ${p.kills} · Gathered: ${p.gathered} · Built: ${p.built} · Crafted: ${p.crafted}`,
  ];
  stats.forEach((s, i) => ctx.fillText(s, VIEW.width / 2, 348 + i * 26));
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 16px system-ui';
  ctx.fillText('Press R to play again', VIEW.width / 2, 448);
  ctx.restore();
}

function drawCraftPanel(ctx, game) {
  const p = game.player;
  const w = 460; const h = 64 + 20 + RECIPES.length * 52 + 20 + BUILDS.length * 52 + 22;
  const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 0.97);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText('CRAFT & BUILD — Mara\'s satchel', x + 20, y + 32);
  ctx.fillStyle = '#f5e9c8'; ctx.font = '12px system-ui';
  ctx.fillText('Click a recipe to craft · click a build, then click the ground to place it · C closes', x + 20, y + 52);
  let row = y + 72;
  const drawRow = (label, cost, blurb, ok, tag) => {
    ctx.fillStyle = ok ? '#2c4423' : '#3a2c18';
    rr(ctx, x + 14, row, w - 28, 44, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui';
    ctx.fillText(label, x + 26, row + 18);
    ctx.fillStyle = '#f5e9c8'; ctx.font = '12px system-ui';
    ctx.fillText(blurb, x + 26, row + 36);
    const costStr = Object.entries(cost).map(([k, v]) => `${ITEMS[k].name} ×${v}`).join('  ');
    ctx.fillStyle = ok ? '#9fe8a9' : '#ff8a7a';
    ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'right';
    ctx.fillText(costStr, x + w - 26, row + 18);
    ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 11px system-ui';
    ctx.fillText(tag, x + w - 26, row + 36);
    ctx.textAlign = 'left';
    row += 52;
  };
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px system-ui';
  ctx.fillText('CRAFT', x + 20, row);
  row += 8;
  for (const r of RECIPES) {
    const ok = Object.entries(r.cost).every(([k, v]) => (p.inv[k] ?? 0) >= v)
      && !(r.id === 'meal' && !litFireNear(game.world, p.x, p.y, FIRE.warmRadius + 40));
    drawRow(r.label, r.cost, r.blurb, ok, r.id === 'meal' && !litFireNear(game.world, p.x, p.y, FIRE.warmRadius + 40) ? 'NEEDS FIRE' : 'CRAFT');
  }
  row += 8;
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 13px system-ui';
  ctx.fillText('BUILD', x + 20, row);
  row += 8;
  for (const b of BUILDS) {
    const ok = Object.entries(b.cost).every(([k, v]) => (p.inv[k] ?? 0) >= v);
    drawRow(b.label, b.cost, b.blurb, ok, 'BUILD');
  }
  // Remember row bounds for click handling.
  game.craftRows = [];
  let r2 = y + 72 + 8;
  for (const r of RECIPES) { game.craftRows.push({ y: r2, h: 44, kind: 'craft', id: r.id }); r2 += 52; }
  r2 += 16;
  for (const b of BUILDS) { game.craftRows.push({ y: r2, h: 44, kind: 'build', id: b.id }); r2 += 52; }
}
