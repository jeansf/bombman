import { EV, type Event } from './engine.ts';

/** Todo o som é feito na hora, com osciladores e ruído: nenhum arquivo e nenhuma música de ninguém. */
let ctx: AudioContext | null = null;
let master: GainNode;
let music: GainNode;
let noise: AudioBuffer;

const saved = JSON.parse(localStorage.getItem('som') ?? 'null') as { fx?: number; music?: number } | null;
export const volume = { fx: saved?.fx ?? 0.8, music: saved?.music ?? 0.5 };

export function setVolume(kind: 'fx' | 'music', v: number) {
  volume[kind] = v;
  localStorage.setItem('som', JSON.stringify(volume));
  if (!ctx) return;
  master.gain.setTargetAtTime(volume.fx * 0.6, ctx.currentTime, 0.02);
  music.gain.setTargetAtTime(volume.music * 0.32, ctx.currentTime, 0.02);
}

/** O navegador só deixa tocar depois de um toque ou tecla. */
export function wake() {
  if (ctx) return void (ctx.state === 'suspended' && ctx.resume());
  ctx = new AudioContext();
  const out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
  master = ctx.createGain();
  music = ctx.createGain();
  master.connect(out);
  music.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setVolume('fx', volume.fx);
}

function tone(to: AudioNode, at: number, from: number, end: number, len: number, type: OscillatorType, gain: number) {
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + len + 0.02);
}
function hiss(to: AudioNode, at: number, len: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass') {
  const s = ctx!.createBufferSource();
  const f = ctx!.createBiquadFilter();
  const g = ctx!.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.setValueAtTime(freq, at);
  if (type === 'lowpass') f.frequency.exponentialRampToValueAtTime(90, at + len);
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f).connect(g).connect(to);
  s.start(at, Math.random() * 0.5, len + 0.02);
}

const run = (notes: number[], type: OscillatorType, step: number, gain: number) => {
  const t = ctx!.currentTime;
  notes.forEach((n, i) => tone(master, t + i * step, n, n, step * 1.6, type, gain));
};

export function playEvents(list: Event[], me: number) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  let booms = 0;
  for (const [kind, , who, what] of list) {
    switch (kind) {
      case EV.bomb: tone(master, t, 190, 110, 0.12, 'triangle', 0.35); break;
      case EV.boom:
        if (booms++ > 2) break;
        hiss(master, t, 0.5, 2400, 0.75);
        tone(master, t, 130, 34, 0.45, 'sine', 0.8);
        break;
      case EV.item:
        if (what === 13) run([330, 262, 208], 'sawtooth', 0.09, 0.12);
        else run([523, 659, 880], 'square', 0.055, who === me ? 0.12 : 0.05);
        break;
      case EV.out: run([440, 370, 294, 196], 'sawtooth', 0.1, 0.16); break;
      case EV.show:
        // Cada número tem seu gesto.
        if (what === 0) tone(master, t, 900, 200, 0.35, 'sine', 0.25);
        else if (what === 1) { tone(master, t, 520, 1250, 0.55, 'sawtooth', 0.16); tone(master, t, 780, 1870, 0.55, 'triangle', 0.14); }
        else if (what === 2) { tone(master, t, 260, 60, 0.14, 'square', 0.35); hiss(master, t, 0.1, 1800, 0.4); }
        else if (what === 3) run([196, 247, 294, 247], 'triangle', 0.08, 0.3);
        else if (what === 4) run([784, 659, 784, 988], 'triangle', 0.06, 0.2);
        else if (what === 5) tone(master, t, 700, 90, 0.8, 'sine', 0.3);
        else if (what === 6) hiss(master, t, 0.25, 3200, 0.3, 'bandpass');
        else if (what === 8) run([392, 370, 392, 330], 'triangle', 0.09, 0.2);
        else if (what === 9) run([523, 659, 784, 1047, 1319], 'triangle', 0.07, 0.2);
        else { tone(master, t, 160, 70, 0.12, 'sine', 0.7); tone(master, t + 0.05, 300, 900, 0.4, 'sine', 0.14); }
        break;
      case EV.kick: tone(master, t, 170, 80, 0.12, 'sine', 0.7); break;
      case EV.shield: run([1200, 900, 1500], 'triangle', 0.05, 0.2); break;
      case EV.portal: tone(master, t, 300, 1300, 0.22, 'sine', 0.2); break;
      case EV.fall: hiss(master, t, 0.14, 900, 0.35); break;
      case EV.tomato: tone(master, t, 420, 700, 0.18, 'sine', 0.14); break;
      case EV.splat: hiss(master, t, 0.2, 1300, 0.5); break;
      case EV.slip: tone(master, t, 500, 1500, 0.28, 'triangle', 0.2); break;
      case EV.go: run([392, 523, 784], 'square', 0.09, 0.14); break;
      case EV.cart:
        // Sino da partida e o bate-bate das emendas do trilho.
        run([988, 1319, 988, 1319], 'triangle', 0.08, 0.2);
        for (let i = 0; i < 20; i++) for (const d of [0, 0.07]) hiss(master, t + 0.35 + i * 0.24 + d, 0.05, 1500, 0.22, 'bandpass');
        break;
      case EV.last: run([660, 440, 660, 440, 660], 'square', 0.12, 0.13); break;
      case EV.end: run([523, 659, 784, 1047, 784, 1047], 'square', 0.1, 0.13); break;
    }
  }
}
export function click() {
  if (ctx) tone(master, ctx.currentTime, 520, 660, 0.06, 'triangle', 0.16);
}

// ---- banda da casa ----

/** Um tom e um andamento por palco; a frase é montada sobre quatro acordes. */
const BANDS = [
  { root: 45, bpm: 116, chords: [0, 5, 3, 7], minor: true },
  { root: 48, bpm: 124, chords: [0, 9, 5, 7], minor: false },
  { root: 43, bpm: 128, chords: [0, 3, 10, 5], minor: true },
  { root: 50, bpm: 108, chords: [0, 7, 9, 5], minor: false },
  { root: 41, bpm: 112, chords: [0, 8, 5, 7], minor: true },
  { root: 47, bpm: 132, chords: [0, 5, 10, 5], minor: false },
  { root: 48, bpm: 120, chords: [0, 5, 7, 5], minor: false },
  { root: 45, bpm: 136, chords: [0, 3, 5, 7], minor: true },
];
const BASS = [0, null, 0, 12, null, 0, 7, null, 0, null, 12, 0, null, 7, 10, null];
const LEAD = [
  [12, null, null, 7, null, 10, null, null, 12, null, 14, null, 10, null, 7, null],
  [null, null, 7, null, 10, null, 12, null, null, 7, null, null, 5, null, 3, null],
];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
let timer: ReturnType<typeof setInterval> | undefined;
let band = 0;
export const tempo = { rush: false };

export function startMusic(which: number) {
  band = which % BANDS.length;
  tempo.rush = false;
  if (timer) return;
  let step = 0;
  let at = 0;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running' || volume.music === 0) return void (at = 0);
    if (at < ctx.currentTime) at = ctx.currentTime + 0.05;
    while (at < ctx.currentTime + 0.18) {
      const b = BANDS[band];
      const s = step % 16;
      const bar = Math.floor(step / 16);
      const chord = b.root + b.chords[bar % 4];
      const third = b.minor && [0, 5].includes(b.chords[bar % 4]) ? 3 : 4;
      const len = 60 / (b.bpm * (tempo.rush ? 1.3 : 1)) / 4;
      if (s % 4 === 0) tone(music, at, 130, 42, 0.16, 'sine', 0.95);
      if (s === 4 || s === 12) hiss(music, at, 0.13, 1900, 0.42, 'bandpass');
      hiss(music, at, s % 4 === 2 ? 0.09 : 0.03, 8000, 0.16, 'highpass');
      const low = BASS[s];
      if (low !== null) tone(music, at, hz(chord - 12 + low), hz(chord - 12 + low), len * 1.5, 'sawtooth', 0.26);
      if (s % 8 === 3 || s % 8 === 6) for (const n of [12, 12 + third, 19]) tone(music, at, hz(chord + n), hz(chord + n), len * 1.3, 'square', 0.055);
      const top = bar % 8 >= 4 ? LEAD[bar % 2][s] : null;
      if (top !== null) tone(music, at, hz(b.root + 24 + top), hz(b.root + 24 + top), len * 2, 'triangle', 0.17);
      step++;
      at += len;
    }
  }, 50);
}
export function stopMusic() {
  clearInterval(timer);
  timer = undefined;
}
