// audio.js — every sound is synthesized with WebAudio: no audio files,
// no network, and the valley still crackles, howls and thocks.
export function makeAudio() {
  return { ctx: null, muted: false, fireNode: null };
}

export function ensureAudio(audio) {
  if (audio.ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
  } catch { /* sound is optional; the game plays silent */ }
}

function tone(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(audio.ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime;
  const len = Math.floor(audio.ctx.sampleRate * dur);
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = filterFreq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter); filter.connect(gain); gain.connect(audio.ctx.destination);
  src.start(t0);
}

export function playSfx(audio, name) {
  if (!audio.ctx || audio.muted) return;
  switch (name) {
    case 'chop': noiseBurst(audio, 0.09, 0.25, 900); tone(audio, 140, 0.08, 'triangle', 0.18, 90); break;
    case 'pick': tone(audio, 520, 0.06, 'square', 0.08, 300); break;
    case 'harvest': tone(audio, 660, 0.09, 'sine', 0.16); tone(audio, 990, 0.12, 'sine', 0.12); break;
    case 'swing': noiseBurst(audio, 0.12, 0.14, 2400); break;
    case 'bite': tone(audio, 220, 0.18, 'sawtooth', 0.2, 70); noiseBurst(audio, 0.1, 0.2, 700); break;
    case 'craft': tone(audio, 440, 0.1, 'sine', 0.14); tone(audio, 660, 0.1, 'sine', 0.14); tone(audio, 880, 0.16, 'sine', 0.14); break;
    case 'build': noiseBurst(audio, 0.16, 0.22, 500); tone(audio, 180, 0.14, 'triangle', 0.18, 120); break;
    case 'eat': tone(audio, 300, 0.08, 'sine', 0.14, 420); tone(audio, 380, 0.1, 'sine', 0.12, 500); break;
    case 'spike': tone(audio, 180, 0.14, 'square', 0.16, 60); noiseBurst(audio, 0.08, 0.2, 1600); break;
    case 'howl': tone(audio, 620, 0.9, 'sine', 0.1, 880); tone(audio, 880, 0.7, 'sine', 0.07, 620); break;
    case 'dawn': tone(audio, 523, 0.3, 'sine', 0.14); tone(audio, 659, 0.3, 'sine', 0.14); tone(audio, 784, 0.5, 'sine', 0.14); break;
    case 'night': tone(audio, 196, 0.6, 'sine', 0.12, 130); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(audio, f, 0.4, 'sine', 0.15), i * 140)); break;
    case 'death': tone(audio, 330, 0.8, 'sawtooth', 0.12, 55); break;
    default: break;
  }
}

// A soft looping fire crackle + wind bed while a campfire burns nearby.
export function updateAmbience(audio, nearFire, isNight) {
  if (!audio.ctx || audio.muted) return;
  if (nearFire && !audio.fireNode) {
    const len = audio.ctx.sampleRate * 2;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.25;
    const src = audio.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 420; filter.Q.value = 0.6;
    const gain = audio.ctx.createGain();
    gain.gain.value = isNight ? 0.05 : 0.03;
    src.connect(filter); filter.connect(gain); gain.connect(audio.ctx.destination);
    src.start();
    audio.fireNode = { src, gain };
  } else if (!nearFire && audio.fireNode) {
    try { audio.fireNode.src.stop(); } catch { /* already stopped */ }
    audio.fireNode = null;
  }
}
