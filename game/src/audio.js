// All sound is synthesised in the browser: wet footsteps, shard chimes, a
// low tide-drone, wisp shrieks and the gate's bell. No audio files.
let ctx = null, master = null, droneOn = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startDrone();
  } catch { ctx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.02);
}
function startDrone() {
  if (!ctx || droneOn) return; droneOn = true;
  for (const f of [55, 82.4, 110.3]) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = f; g.gain.value = 0.035;
    lfo.frequency.value = 0.07 + f / 4000; lg.gain.value = 0.02;
    lfo.connect(lg); lg.connect(g.gain); osc.connect(g); g.connect(master);
    osc.start(); lfo.start();
  }
}
export const sfx = {
  step: sprint => tone(sprint ? 190 : 150, 0.07, 'triangle', 0.05, 90),
  bump: () => tone(95, 0.12, 'square', 0.07, 60),
  chalk: () => tone(2400, 0.05, 'sawtooth', 0.03, 1700),
  shard: n => { tone(880 + n * 220, 0.35, 'sine', 0.22); tone(1320 + n * 220, 0.4, 'sine', 0.14, null, 0.08); },
  unlock: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'triangle', 0.2, null, i * 0.11)),
  wisp: () => tone(1400, 0.45, 'sawtooth', 0.16, 300),
  guide: () => tone(1174, 0.3, 'sine', 0.12, 1568),
  gate: () => [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, 'triangle', 0.2, null, i * 0.13)),
  win: () => [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.8, 'triangle', 0.22, null, i * 0.16)),
};
