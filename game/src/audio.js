// WebAudio synth: whistle, kicks, tackles, crowd swell, goal horn. No audio files.
let ctx = null, master = null, muted = false;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    crowdBed();
  } catch { ctx = null; }
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay = 0, swell = false) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.7;
  const g = ctx.createGain();
  if (swell) { g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + dur); }
  else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); }
  src.connect(f).connect(g).connect(master); src.start(t);
}
function crowdBed() { // looping filtered noise = distant harbour crowd
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480;
  const g = ctx.createGain(); g.gain.value = 0.035;
  src.connect(f).connect(g).connect(master); src.start();
}
export function playEvent(type) {
  if (!ctx || muted) return;
  if (type === 'whistle') { tone(2350, 0.32, 'square', 0.05); tone(2350, 0.32, 'square', 0.04, null, 0.05); }
  else if (type === 'kick') { tone(120, 0.1, 'sine', 0.32, 55); noise(0.06, 0.1, 900); }
  else if (type === 'tackle') { noise(0.14, 0.2, 500); tone(90, 0.12, 'sine', 0.2, 50); }
  else if (type === 'post') { tone(620, 0.5, 'triangle', 0.18, 590); noise(0.8, 0.16, 1100, 0, true); }
  else if (type === 'save') { noise(0.9, 0.2, 1000, 0, true); tone(180, 0.15, 'sine', 0.2, 90); }
  else if (type === 'crowd') noise(1.1, 0.14, 950, 0, true);
  else if (type === 'goal') { // horn + roar + a little harbour shanty arpeggio
    tone(196, 0.9, 'sawtooth', 0.14); tone(294, 0.9, 'sawtooth', 0.1, null, 0.02);
    noise(2.2, 0.3, 900, 0, true);
    [392, 494, 587, 784].forEach((f, i) => tone(f, 0.34, 'triangle', 0.14, null, 0.15 + i * 0.13));
  }
}
