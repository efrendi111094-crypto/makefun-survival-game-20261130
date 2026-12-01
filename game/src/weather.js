// weather.js — the day-night clock and the valley's weather. Night is
// when the valley changes owners: cold bites, wolves come out, and the
// fire is the only safe place.
import { DAY_LENGTH, NIGHT_LENGTH, WEATHER_KINDS } from './config.js';
import { makeRng, pick } from './random.js';

export function makeClock(seed) {
  return {
    day: 1,
    t: 0, // seconds into the current day+night cycle
    weather: 'clear',
    weatherT: 0,
    rng: makeRng(seed ^ 0x9e3779b9),
    rain: [], // raindrop particles, screen-space
    fogSeed: seed,
  };
}

export function isNight(clock) { return clock.t >= DAY_LENGTH; }
export function cycleLength() { return DAY_LENGTH + NIGHT_LENGTH; }
// 0 = noon-bright, 1 = pitch night. Smooth at the edges so dusk reads.
export function darkness(clock) {
  const t = clock.t;
  const dusk = 12; const dawn = 10;
  if (t < DAY_LENGTH - dusk) return 0;
  if (t < DAY_LENGTH) return (t - (DAY_LENGTH - dusk)) / dusk;
  if (t < DAY_LENGTH + NIGHT_LENGTH - dawn) return 1;
  return 1 - (t - (DAY_LENGTH + NIGHT_LENGTH - dawn)) / dawn;
}
export function clockLabel(clock) {
  // The valley clock runs 06:00 at dawn to 06:00 next dawn.
  const minutes = Math.floor((clock.t / cycleLength()) * 24 * 60);
  const hh = (6 + Math.floor(minutes / 60)) % 24;
  const mm = minutes % 60;
  return `DAY ${clock.day} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function stepClock(clock, dt, onNewDay) {
  clock.t += dt;
  clock.weatherT += dt;
  if (clock.weatherT > 26) {
    clock.weatherT = 0;
    clock.weather = pick(clock.rng, WEATHER_KINDS);
  }
  if (clock.t >= cycleLength()) {
    clock.t -= cycleLength();
    clock.day += 1;
    if (onNewDay) onNewDay(clock.day);
  }
  if (clock.weather === 'rain') {
    for (let i = 0; i < 3; i += 1) {
      clock.rain.push({ x: Math.random() * 1280, y: -10, v: 620 + Math.random() * 220 });
    }
  }
  for (const drop of clock.rain) drop.y += drop.v * dt;
  clock.rain = clock.rain.filter((d) => d.y < 820);
}
