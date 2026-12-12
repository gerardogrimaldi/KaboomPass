// Tiny synthesized sounds (no audio files).
let ctx: AudioContext | null = null;
let muted = localStorage.getItem('kp.muted') === '1';

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('kp.muted', muted ? '1' : '0');
}

function ac(): AudioContext | null {
  if (muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

export const sfx = {
  tap: () => tone(660, 0.06, 'triangle', 0.15),
  place: () => tone(300, 0.12, 'square', 0.08, 180),
  safe: () => {
    tone(520, 0.1, 'triangle', 0.2);
    tone(780, 0.15, 'triangle', 0.18, undefined, 0.08);
  },
  clash: () => tone(900, 0.15, 'sawtooth', 0.08, 300),
  whoosh: () => tone(200, 0.25, 'sine', 0.12, 600),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.18, undefined, i * 0.11)),
  boom: () => {
    const a = ac();
    if (!a) return;
    const len = a.sampleRate * 0.7;
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1400, a.currentTime);
    f.frequency.exponentialRampToValueAtTime(120, a.currentTime + 0.6);
    const g = a.createGain();
    g.gain.value = 0.6;
    src.connect(f).connect(g).connect(a.destination);
    src.start();
    tone(110, 0.5, 'sine', 0.4, 40);
  },
};

export function buzz(ms: number | number[]) {
  if (!muted) navigator.vibrate?.(ms);
}
