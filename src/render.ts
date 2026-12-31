import { CELLS, COOLDOWN, COUNTDOWN, EV, H, MAX_PLAYERS, TRAP, UNIT, W, type Event, type GameView } from './engine.ts';
import { COLORS } from './data.ts';
import { drawIcon } from './icons.ts';
import { drawBurnt, drawStar, INK } from './stars.ts';

type C = CanvasRenderingContext2D;
/** Lado da casa nas contas do desenho; a tela é esticada para caber. */
const T = 64;
/** Quanto os blocos sobem acima do chão. */
const LIFT = 16;
const TOP = 46;
const PAD = 14;
export const BOARD = { w: W * T + PAD * 2, h: H * T + TOP + PAD };

interface Theme {
  floor: [string, string];
  wall: (c: C) => void;
  crate: (c: C) => void;
  ground?: (c: C, x: number, y: number) => void;
}

const box = (c: C, x: number, y: number, w: number, h: number, r: number, fill: string, line = 3) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = INK;
    c.stroke();
  }
};
const disc = (c: C, x: number, y: number, r: number, fill: string, line = 0, color = INK) => {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fillStyle = fill;
  c.fill();
  if (line) {
    c.lineWidth = line;
    c.strokeStyle = color;
    c.stroke();
  }
};
/** Bloco com tampa e frente: origem no canto da casa, a tampa passa para cima dela. */
const block = (c: C, top: string, front: string, r = 7, inset = 1.5) => {
  box(c, inset, -LIFT + inset, T - inset * 2, T + LIFT - inset * 2, r, front);
  box(c, inset, -LIFT + inset, T - inset * 2, T - 10, r, top);
};

/** O cartão em que os itens aparecem. */
const card = (c: C, bad: boolean) => {
  box(c, -25, -25, 50, 50, 13, bad ? '#d9b3ff' : '#fff6df', 3.4);
  c.strokeStyle = bad ? '#7a3fc0' : '#e5382a';
  c.lineWidth = 2.4;
  c.beginPath();
  c.roundRect(-20, -20, 40, 40, 9);
  c.stroke();
};

const THEMES: Theme[] = [
  // Anfiteatro: tábuas de palco, caixas de som, cases de turnê.
  {
    floor: ['#d99a5b', '#d29152'],
    ground: (c) => { c.fillStyle = 'rgba(90,45,20,.22)'; for (const y of [15, 31, 47, 63]) c.fillRect(0, y, T, 1.6); },
    wall: (c) => {
      block(c, '#4a4560', '#2c2840');
      disc(c, 32, 12, 17, '#1c1830', 3);
      disc(c, 32, 12, 9, '#6d6788', 2.5);
      disc(c, 32, 12, 3.5, '#1c1830');
      for (const x of [14, 26, 38, 50]) disc(c, x, 53, 2.6, '#ffcf3a');
    },
    crate: (c) => {
      block(c, '#e5563f', '#a93325', 5);
      c.fillStyle = '#ffd9a0';
      c.fillRect(8, 11, 48, 5);
      c.fillRect(29, -9, 6, 44);
      box(c, 24, 44, 16, 9, 2, '#d9dde8', 2);
      for (const [x, y] of [[5, -11], [51, -11], [5, 29], [51, 29]]) box(c, x, y, 8, 8, 2, '#d9dde8', 2);
    },
  },
  // Passarela: tapete rosa, colunas com lâmpadas, caixas de chapéu.
  {
    floor: ['#f39ab8', '#ee8dae'],
    wall: (c) => {
      block(c, '#fff3dc', '#e7c79a', 10);
      box(c, 11, -5, 42, 34, 7, '#9fdcec', 2.5);
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.beginPath(); c.moveTo(17, 22); c.lineTo(33, 0); c.lineTo(41, 0); c.lineTo(25, 22); c.fill();
      for (const x of [12, 25, 39, 52]) disc(c, x, 53, 3.4, '#ffcf3a', 1.8);
    },
    crate: (c) => {
      box(c, 5, 4, 54, 56, 12, '#12797a');
      c.save();
      c.beginPath(); c.roundRect(5, 4, 54, 56, 12); c.clip();
      c.fillStyle = '#1b9c98';
      for (const x of [8, 26, 44]) c.fillRect(x, 0, 9, 64);
      c.restore();
      box(c, 2, -14, 60, 34, 14, '#19b3a9');
      c.fillStyle = '#ffcf3a';
      c.fillRect(28, -12, 8, 30);
      disc(c, 23, 3, 7, '#ffcf3a', 2.4); disc(c, 41, 3, 7, '#ffcf3a', 2.4); disc(c, 32, 3, 5, '#e5382a', 2.4);
    },
  },
  // Pista de dança: ladrilho que acende, cubos espelhados, engradados de vinil.
  {
    floor: ['#2d2456', '#2d2456'],
    wall: (c) => {
      block(c, '#8fb2e8', '#4c64a8', 4);
      for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
        c.fillStyle = ['#d8e8ff', '#a9c6f3', '#ffc2e6', '#bff2ea', '#7f9fdc'][(x * 3 + y * 5) % 5];
        c.fillRect(6 + x * 13.4, -10 + y * 14, 11.4, 12);
      }
      c.fillStyle = '#35478a';
      for (let x = 0; x < 4; x++) c.fillRect(6 + x * 13.4, 42, 11.4, 15);
    },
    crate: (c) => {
      block(c, '#c98a4b', '#8f5a2a', 4);
      box(c, 7, -10, 50, 38, 3, '#3a2214', 2.4);
      ['#e5382a', '#ffcf3a', '#19b3a9', '#ff8ad0', '#fff3dc', '#23b5f5'].forEach((k, i) => box(c, 10 + i * 7.4, -7 + (i % 2) * 3, 6, 32, 1, k, 1.6));
      box(c, 22, 44, 20, 7, 3.5, '#3a2214', 0);
    },
  },
  // Rinque: gelo riscado, blocos de neve, caixas térmicas.
  {
    floor: ['#cfe3ea', '#c5dce5'],
    wall: (c) => {
      block(c, '#ffffff', '#74b6d8', 12);
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(3, 34); c.lineTo(61, 34); c.lineTo(61, 42); c.quadraticCurveTo(54, 54, 48, 42); c.quadraticCurveTo(38, 58, 30, 43); c.quadraticCurveTo(22, 52, 16, 43); c.quadraticCurveTo(9, 50, 3, 42); c.fill();
      c.strokeStyle = '#b9dcec'; c.lineWidth = 3.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(16, 6); c.quadraticCurveTo(30, -4, 46, 4); c.stroke();
    },
    crate: (c) => {
      block(c, '#ff7a3d', '#b8431a', 6);
      box(c, 7, -9, 50, 36, 6, '#ff9a5c', 2.4);
      c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(19, 9); c.lineTo(45, 9); c.stroke();
      c.fillStyle = '#fff'; c.fillRect(3, 45, 58, 6);
    },
  },
  // Alçapão: teatro à moda antiga, colunas e baús.
  {
    floor: ['#8c5a3c', '#835236'],
    ground: (c, x) => { c.fillStyle = 'rgba(30,10,10,.25)'; for (const k of [15, 31, 47, 63]) c.fillRect(k, 0, 1.6, T); if (x % 2) c.fillRect(0, 40, T, 1.4); },
    wall: (c) => {
      block(c, '#f0e2c4', '#cbb384', 5);
      box(c, 9, -8, 46, 38, 3, '#e4d2aa', 2.4);
      disc(c, 32, 11, 11, '#b3202c', 2.6);
      disc(c, 32, 11, 5, '#ffcf3a', 2);
      c.fillStyle = '#a88f5f';
      for (const x of [14, 26, 38, 50]) c.fillRect(x - 2, 42, 4, 17);
    },
    crate: (c) => {
      block(c, '#3f7d5a', '#27543b', 9);
      c.fillStyle = '#d9a441';
      c.fillRect(12, -13, 6, 73); c.fillRect(46, -13, 6, 73);
      box(c, 25, 38, 14, 14, 3, '#ffcf3a', 2.4);
      disc(c, 32, 44, 2.4, INK);
    },
  },
  // Turnê sem fim: asfalto, cones de concreto, malas de viagem.
  {
    floor: ['#6f7a8c', '#697486'],
    ground: (c, x, y) => { c.fillStyle = '#f3ead0'; if (y === 3 || y === 9) c.fillRect(14, 29, 36, 5); else if (x === 4 || x === 12) c.fillRect(29, 14, 5, 36); },
    wall: (c) => {
      block(c, '#d5d9df', '#9aa2ae', 5);
      c.save();
      c.beginPath(); c.roundRect(4, 41, 56, 17, 3); c.clip();
      for (let i = -1; i < 6; i++) {
        c.fillStyle = i % 2 ? '#ffcf3a' : '#2c2840';
        c.beginPath(); c.moveTo(i * 13, 60); c.lineTo(i * 13 + 14, 40); c.lineTo(i * 13 + 27, 40); c.lineTo(i * 13 + 13, 60); c.fill();
      }
      c.restore();
      disc(c, 14, -4, 3, '#9aa2ae'); disc(c, 50, -4, 3, '#9aa2ae'); disc(c, 14, 28, 3, '#9aa2ae'); disc(c, 50, 28, 3, '#9aa2ae');
    },
    crate: (c) => {
      block(c, '#f2a03d', '#b96a1a', 8);
      box(c, 21, 40, 22, 9, 4, '#5a3413', 0);
      c.fillStyle = '#7a4a1c'; c.fillRect(8, -12, 6, 40); c.fillRect(50, -12, 6, 40);
      box(c, 20, -4, 15, 11, 2, '#fff3dc', 1.8); box(c, 31, 9, 13, 13, 6.5, '#23b5f5', 1.8);
    },
  },
];

interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; spin: number; gravity: number }
interface Pop { x: number; y: number; text: string; color: string; at: number }

const mid = (cell: number) => ({ x: ((cell % W) + 0.5) * T, y: (Math.floor(cell / W) + 0.5) * T });
const px = (v: number) => (v / UNIT) * T;

export class Renderer {
  private c: C;
  private canvas: HTMLCanvasElement;
  private scale = 1;
  private map = -1;
  private ground = document.createElement('canvas');
  private wall = document.createElement('canvas');
  private crate = document.createElement('canvas');
  private fallen = document.createElement('canvas');
  private bits: Bit[] = [];
  private pops: Pop[] = [];
  private shake = 0;
  private flash = 0;
  private shown = Array.from({ length: MAX_PLAYERS }, () => ({ x: -1, y: -1 }));
  private steps = [0, 0, 0, 0, 0];
  private drops = new Map<number, number>();
  private then = 0;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d')!;
  }

  fit(w: number, h: number) {
    const css = Math.min(w / BOARD.w, h / BOARD.h);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.style.width = `${BOARD.w * css}px`;
    this.canvas.style.height = `${BOARD.h * css}px`;
    const wide = Math.round(BOARD.w * css * dpr);
    if (this.canvas.width === wide) return;
    this.canvas.width = wide;
    this.canvas.height = Math.round(BOARD.h * css * dpr);
    this.scale = css * dpr;
    this.map = -1;
  }

  begin() {
    this.bits = [];
    this.pops = [];
    this.drops.clear();
    this.shown.forEach((s) => (s.x = -1));
  }

  private stamp(el: HTMLCanvasElement, paint: (c: C) => void) {
    el.width = Math.ceil(T * this.scale) + 2;
    el.height = Math.ceil((T + LIFT) * this.scale) + 2;
    const c = el.getContext('2d')!;
    c.scale(this.scale, this.scale);
    c.translate(0, LIFT);
    paint(c);
  }

  private prepare(g: GameView) {
    this.map = g.map;
    const theme = THEMES[g.map];
    this.stamp(this.wall, theme.wall);
    this.stamp(this.crate, theme.crate);
    this.stamp(this.fallen, (c) => {
      block(c, '#ffcf3a', '#8a6a12', 8);
      disc(c, 32, 11, 18, '#fff7d6', 3);
      for (let i = 0; i < 3; i++) { c.fillStyle = INK; c.fillRect(17, 2 + i * 8, 30, 2.4); }
    });
    this.ground.width = this.canvas.width;
    this.ground.height = this.canvas.height;
    const c = this.ground.getContext('2d')!;
    c.scale(this.scale, this.scale);
    c.translate(PAD, TOP);
    box(c, -8, -8, W * T + 16, H * T + 16, 14, '#1c1230', 0);
    for (let i = 0; i < CELLS; i++) {
      const [x, y] = [i % W, Math.floor(i / W)];
      c.save();
      c.translate(x * T, y * T);
      c.fillStyle = theme.floor[(x + y) % 2];
      c.fillRect(0, 0, T + 0.5, T + 0.5);
      theme.ground?.(c, x, y);
      if (g.floor[i] === 5) {
        const grad = c.createLinearGradient(0, 0, T, T);
        grad.addColorStop(0, '#a5e2f7');
        grad.addColorStop(1, '#7cc9ea');
        c.fillStyle = grad;
        c.fillRect(0, 0, T + 0.5, T + 0.5);
        c.strokeStyle = 'rgba(255,255,255,.75)';
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(12 + (i % 3) * 6, 40);
        c.lineTo(30 + (i % 3) * 6, 20);
        c.moveTo(30, 48 - (i % 2) * 6);
        c.lineTo(40, 37 - (i % 2) * 6);
        c.stroke();
      }
      c.restore();
    }
  }

  private burst(x: number, y: number, n: number, colors: string[], power = 1, gravity = 520) {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n && this.bits.length < 500; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (60 + Math.random() * 260) * power;
      const max = 0.45 + Math.random() * 0.6;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * power, life: max, max, size: 3 + Math.random() * 6, color: colors[i % colors.length], spin: Math.random() * 6, gravity });
    }
  }

  events(list: Event[], g: GameView, names: string[]) {
    const now = performance.now();
    for (const event of list) {
      const [kind, a, b, c] = event;
      const p = mid(a);
      const words = callout(event, names);
      if (words) this.pops.push({ x: p.x, y: p.y - 60, text: words[0], color: words[1], at: now });
      switch (kind) {
        case EV.boom:
          this.burst(p.x, p.y, 16, ['#ffcf3a', '#ff7a4d', '#ff5fa2', COLORS[b] ?? '#fff'], 1);
          this.shake = Math.min(9, this.shake + 4);
          break;
        case EV.item:
          this.burst(p.x, p.y, 8, ['#fff', '#ffcf3a'], 0.6);
          if (c === 11) this.flash = 1;
          break;
        case EV.out:
          this.burst(p.x, p.y - 30, 34, [COLORS[b], '#fff', '#ffcf3a'], 1.3);
          this.shake = 12;
          break;
        case EV.show:
          this.burst(p.x, p.y - 30, 14, [COLORS[b], '#fff'], 0.9);
          break;
        case EV.shield:
          this.burst(p.x, p.y - 30, 24, ['#c9d3e0', '#fff', '#8fa4c4'], 1.1);
          break;
        case EV.portal:
          this.burst(p.x, p.y, 12, ['#ff8ad0', '#b9d8ff'], 0.7, 0);
          { const q = mid(c); this.burst(q.x, q.y, 12, ['#ff8ad0', '#b9d8ff'], 0.7, 0); }
          break;
        case EV.fall:
          this.drops.set(a, now);
          break;
        case EV.splat:
          this.burst(p.x, p.y - 20, 18, ['#e5382a', '#ff7a4d', '#58cf4a'], 0.8);
          break;
        case EV.end:
          if (g.players[b]) for (let k = 0; k < 6; k++) this.burst(Math.random() * W * T, Math.random() * 200, 26, COLORS, 1.1, 240);
          break;
      }
    }
  }

  draw(g: GameView, sure: GameView, me: number, names: string[], lag: number) {
    const now = performance.now();
    const t = now / 1000;
    const dt = Math.min(0.05, t - this.then);
    this.then = t;
    if (this.map !== g.map) this.prepare(g);
    const c = this.c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.shake *= 0.86;
    const jolt = this.calm ? 0 : this.shake;
    c.translate((Math.random() - 0.5) * jolt * this.scale, (Math.random() - 0.5) * jolt * this.scale);
    c.drawImage(this.ground, 0, 0);
    c.scale(this.scale, this.scale);
    c.translate(PAD, TOP);

    this.floorShow(g, t);
    for (const p of g.peels) this.prank(p, p.owner === me, t);
    if (g.timeStop > 0) this.bubble(g, t);
    this.flames(g, t);

    // Do fundo para a frente, uma fileira por vez.
    const players = g.players.map((p, i) => ({ p, i, sure: sure.players[i] })).filter(({ p }) => p.active);
    for (const { p, i } of players) this.glide(i, px(p.x), px(p.y), i === me, lag);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        this.cellArt(g, i, x * T, y * T, now, t);
      }
      for (const b of g.bombs) if (Math.min(H - 1, Math.max(0, Math.floor(b.y / UNIT))) === y) this.bomb(b, t);
      for (const { p, i, sure: s } of players) {
        const row = Math.min(H - 1, Math.max(0, Math.floor(this.shown[i].y / T)));
        if (row === y) this.player(g, p, i, s.alive === 1, i === me, t, dt);
      }
    }
    for (const { p, i } of players) if (sure.players[i].alive && !(p.ghost > 0 && i !== me)) this.tag(i, names[i] ?? '', i === me);
    for (const m of g.tomatoes) this.at({ x: px(m.x), y: px(m.y) - 22 }, 1, () => { c.rotate(t * 12); disc(c, 0, 0, 11, '#e5382a', 3); disc(c, -3, -4, 3, '#ff9d8f'); c.fillStyle = '#2f9e44'; c.fillRect(-4, -13, 8, 5); });
    this.particles(dt);
    this.signs(g, now, names);
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${this.flash * (this.calm ? 0.25 : 0.8)})`;
      c.fillRect(-PAD, -TOP, BOARD.w, BOARD.h);
      this.flash = Math.max(0, this.flash - dt * 2.4);
    }
  }

  private at(p: { x: number; y: number }, s: number, paint: () => void) {
    this.c.save();
    this.c.translate(p.x, p.y);
    this.c.scale(s, s);
    paint();
    this.c.restore();
  }

  /** Suaviza a correção quando o palpite sobre os outros estava errado. */
  private glide(i: number, x: number, y: number, mine: boolean, lag: number) {
    const s = this.shown[i];
    if (s.x < 0 || Math.hypot(x - s.x, y - s.y) > T * 1.6) [s.x, s.y] = [x, y];
    const k = lag === 0 ? 0.75 : mine ? 0.6 : 0.35;
    s.x += (x - s.x) * k;
    s.y += (y - s.y) * k;
  }

  // ---- chão ----

  private floorShow(g: GameView, t: number) {
    const c = this.c;
    const cycle = g.tick % TRAP.cycle;
    for (let i = 0; i < CELLS; i++) {
      const f = g.floor[i];
      const [x, y] = [(i % W) * T, Math.floor(i / W) * T];
      if (g.map === 2 && g.tiles[i] !== 1) {
        const hue = (i * 47 + Math.floor(t * 1.5) * 73) % 360;
        c.fillStyle = `hsl(${hue} 48% ${30 + Math.sin(t * 3 + i) * 5}%)`;
        c.fillRect(x + 2.5, y + 2.5, T - 5, T - 5);
      }
      if (f >= 1 && f <= 4) {
        c.save();
        c.translate(x + T / 2, y + T / 2);
        c.rotate(((f - 1) * Math.PI) / 2);
        c.fillStyle = '#4a3d63';
        c.fillRect(-T / 2, -T / 2, T + 0.5, T + 0.5);
        c.beginPath();
        c.rect(-T / 2, -T / 2, T, T);
        c.clip();
        c.strokeStyle = '#ffcf3a';
        c.lineWidth = 7;
        c.lineJoin = 'round';
        const run = (g.tick * 1.5) % 32;
        for (let k = -2; k < 3; k++) {
          c.beginPath();
          c.moveTo(-15, 10 + k * 32 - run);
          c.lineTo(0, -4 + k * 32 - run);
          c.lineTo(15, 10 + k * 32 - run);
          c.stroke();
        }
        c.restore();
      } else if (f === 6 && g.tiles[i] === 0) {
        const open = cycle >= TRAP.open;
        const warn = !open && cycle >= TRAP.warn;
        const k = open ? Math.min(1, (cycle - TRAP.open) / 8) * Math.min(1, (TRAP.cycle - cycle) / 10) : 0;
        box(c, x + 3, y + 3, T - 6, T - 6, 5, warn && Math.floor(g.tick / 8) % 2 ? '#ffcf3a' : '#b3202c', 3);
        if (open) box(c, x + 6 + (1 - k) * 24, y + 6, (T - 12) * k + 0.1, T - 12, 3, '#0c0716', 0);
        else {
          c.strokeStyle = INK;
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(x + 32, y + 5);
          c.lineTo(x + 32, y + 59);
          c.stroke();
          disc(c, x + 25, y + 32, 3.4, '#ffcf3a', 2);
          disc(c, x + 39, y + 32, 3.4, '#ffcf3a', 2);
        }
      } else if (f >= 10) {
        const color = ['#ff5fa2', '#23e0c8', '#ffcf3a', '#ffcf3a'][f - 10];
        this.at({ x: x + T / 2, y: y + T / 2 }, 1, () => {
          disc(c, 0, 0, 28, '#140d28', 4, color);
          c.rotate(t * 2.4);
          c.strokeStyle = color;
          c.lineCap = 'round';
          for (let k = 0; k < 3; k++) {
            c.rotate((Math.PI * 2) / 3);
            c.lineWidth = 5;
            c.beginPath();
            c.arc(5, 0, 14, 0.2, 2.2);
            c.stroke();
          }
        });
      }
    }
  }

  private bubble(g: GameView, t: number) {
    const c = this.c;
    const r = 3.5 * T;
    this.at({ x: px(g.stopX), y: px(g.stopY) }, 1, () => {
      c.globalAlpha = Math.min(1, g.timeStop / 20) * 0.9;
      c.beginPath();
      c.roundRect(-r, -r, r * 2, r * 2, 40);
      c.fillStyle = 'rgba(120,200,255,.28)';
      c.fill();
      c.lineWidth = 5;
      c.setLineDash([18, 14]);
      c.lineDashOffset = -t * 20;
      c.strokeStyle = '#e8f7ff';
      c.stroke();
    });
  }

  private flames(g: GameView, t: number) {
    const c = this.c;
    const layers: [number, string][] = [[25, '#ff3d6e'], [18, '#ff9a2a'], [11, '#ffe45c'], [5, '#fffdf0']];
    for (const [w, color] of layers) {
      c.fillStyle = color;
      for (let i = 0; i < CELLS; i++) {
        const life = g.flame[i];
        if (!life) continue;
        const p = mid(i);
        const k = Math.min(1, life / 9) * Math.min(1, (33 - life) / 3) * (1 + Math.sin(t * 40 + i) * 0.07);
        const s = w * k;
        c.beginPath();
        c.arc(p.x, p.y, s * 1.08, 0, 7);
        const d = g.flameDirs[i];
        // Cada braço vai até a borda da casa, e o vizinho continua.
        if (d & 1) c.rect(p.x - s, p.y - T / 2 - 0.5, s * 2, T / 2);
        if (d & 4) c.rect(p.x - s, p.y, s * 2, T / 2 + 0.5);
        if (d & 2) c.rect(p.x, p.y - s, T / 2 + 0.5, s * 2);
        if (d & 8) c.rect(p.x - T / 2 - 0.5, p.y - s, T / 2, s * 2);
        c.fill();
      }
    }
  }

  // ---- coisas em pé ----

  private put(el: HTMLCanvasElement, x: number, y: number) {
    this.c.drawImage(el, x, y - LIFT, el.width / this.scale, el.height / this.scale);
  }

  private cellArt(g: GameView, i: number, x: number, y: number, now: number, t: number) {
    const c = this.c;
    switch (g.tiles[i]) {
      case 1: return this.put(this.wall, x, y);
      case 2: return this.put(this.crate, x, y);
      case 3: {
        const k = g.burn[i] / 30;
        c.save();
        c.globalAlpha = Math.max(0, k);
        c.translate(x + 32, y + 32);
        c.scale(1 + (1 - k) * 0.25, 0.4 + k * 0.6);
        this.put(this.crate, -32, -32);
        c.globalAlpha *= 0.7;
        disc(c, 0, 0, 30 * (1 - k * 0.4), '#ff9a2a');
        c.restore();
        return;
      }
      case 4: {
        const fall = Math.max(0, 1 - (now - (this.drops.get(i) ?? 0)) / 180);
        return this.put(this.fallen, x, y - fall * fall * 260);
      }
    }
    if (g.items[i]) {
      const bob = Math.sin(t * 4 + i) * 2.5;
      this.at({ x: x + 32, y: y + 30 + bob }, 1, () => {
        const bad = g.items[i] === 13;
        card(c, bad);
        c.scale(0.42, 0.42);
        drawIcon(c, g.items[i]);
      });
    }
  }

  private bomb(b: GameView['bombs'][number], t: number) {
    const c = this.c;
    const hop = b.fly > 0 ? Math.sin(((b.fly % 40) / 40) * Math.PI) * 50 + 14 : 0;
    const beat = b.remote ? 1 : 1 + Math.sin(t * (b.fuse < 45 ? 26 : 11)) * 0.06;
    const at = { x: px(b.x), y: px(b.y) + 4 };
    c.fillStyle = 'rgba(20,8,30,.3)';
    c.beginPath();
    c.ellipse(at.x, at.y + 18, 21, 8, 0, 0, 7);
    c.fill();
    this.at({ x: at.x, y: at.y - hop }, beat, () => {
      const color = COLORS[b.owner];
      if (b.disco) {
        disc(c, 0, 0, 23, '#b9d8ff', 3.4);
        c.save();
        c.beginPath();
        c.arc(0, 0, 21, 0, 7);
        c.clip();
        for (let y = -3; y < 3; y++) for (let x = -3; x < 3; x++) {
          c.fillStyle = `hsl(${(x * 50 + y * 80 + t * 120) % 360} 85% ${72 + Math.sin(t * 8 + x * 2 + y) * 14}%)`;
          c.fillRect(x * 8 + 0.8, y * 8 + 0.8, 6.4, 6.4);
        }
        c.restore();
      } else {
        disc(c, 0, 0, 23, b.fuse < 30 && Math.floor(t * 14) % 2 ? '#e5382a' : '#33264d', 3.4);
        c.beginPath();
        c.ellipse(-9, -9, 6, 4, -0.7, 0, 7);
        c.fillStyle = 'rgba(255,255,255,.6)';
        c.fill();
      }
      // Estrela na cor de quem pôs.
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        const r = k % 2 ? 5 : 11.5;
        c.lineTo(Math.cos(a) * r, 3 + Math.sin(a) * r);
      }
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = INK;
      c.stroke();
      if (b.gift) {
        c.fillStyle = '#ffcf3a';
        c.beginPath();
        c.ellipse(-9, -22, 9, 6, 0.5, 0, 7);
        c.ellipse(9, -22, 9, 6, -0.5, 0, 7);
        c.fill();
        c.stroke();
      }
      if (b.pierce) {
        c.beginPath();
        for (const s of [-1, 1]) { c.moveTo(s * 20, -9); c.lineTo(s * 33, 0); c.lineTo(s * 20, 9); }
        c.fillStyle = '#c9d3e0';
        c.fill();
        c.stroke();
      }
      c.lineCap = 'round';
      if (b.remote) {
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(6, -21);
        c.lineTo(12, -38);
        c.stroke();
        disc(c, 12, -39, 5.5, Math.floor(t * 4) % 2 ? '#ff4b5c' : '#7a1f2b', 2.4);
      } else {
        const len = 6 + Math.min(1, b.fuse / 150) * 14;
        c.strokeStyle = '#c08f4d';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(5, -20);
        c.quadraticCurveTo(8, -20 - len, 10 + len * 0.6, -20 - len * 0.7);
        c.stroke();
        const [sx, sy] = [10 + len * 0.6, -20 - len * 0.7];
        disc(c, sx, sy, 6 + Math.sin(t * 30) * 2, '#ffcf3a');
        disc(c, sx, sy, 3, '#fff');
      }
    });
  }

  /** O item falso: igual aos de verdade, só um pouco torto. Quem armou vê a marca. */
  private prank(p: GameView['peels'][number], mine: boolean, t: number) {
    const c = this.c;
    const { x, y } = mid(p.cell);
    this.at({ x, y: y - 2 + Math.sin(t * 4 + p.cell) * 2.5 }, 1, () => {
      c.rotate(Math.sin(t * 6) * 0.13);
      card(c, false);
      c.save();
      c.scale(0.42, 0.42);
      drawIcon(c, 1 + (p.cell % 3));
      c.restore();
      if (!mine) return;
      c.strokeStyle = '#e5382a';
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-17, -17);
      c.lineTo(17, 17);
      c.stroke();
    });
  }

  private player(g: GameView, p: GameView['players'][number], i: number, alive: boolean, mine: boolean, t: number, dt: number) {
    const c = this.c;
    const s = this.shown[i];
    this.steps[i] += dt * (9 + p.speed * 1.4 + (p.coffee ? 5 : 0));
    const gone = g.players[i].gone;
    const at = { x: s.x, y: s.y + 20 };
    if (!alive) {
      // Caiu: fuligem por um instante e depois a plateia.
      if (gone < 60) {
        c.globalAlpha = 1 - Math.max(0, gone - 40) / 20;
        this.at({ x: at.x, y: at.y - Math.sin(Math.min(1, gone / 30) * Math.PI) * 26 }, 0.5, () => drawBurnt(c, p.star, t));
        c.globalAlpha = 1;
      } else if (g.players[i].gone >= 60 && (s.x < T || s.y < T || s.x > (W - 1) * T || s.y > (H - 1) * T)) {
        c.globalAlpha = 0.85;
        this.at(at, 0.4, () => drawStar(c, p.star, { dir: p.dir, step: p.walk ? this.steps[i] : null, time: t }));
        c.globalAlpha = 1;
        if (p.cooldown === 0) disc(c, at.x + 17, at.y - 26, 7, '#e5382a', 2.4);
      }
      return;
    }
    const ghost = p.ghost > 0;
    if (ghost && !mine) c.globalAlpha = p.ghost < 90 && Math.floor(t * 10) % 2 ? 0.5 : 0.1;
    else if (ghost) c.globalAlpha = 0.55;
    if (p.invuln > 0 && p.dash === 0 && g.phase === 1 && Math.floor(t * 16) % 2) c.globalAlpha *= 0.4;
    c.beginPath();
    c.ellipse(at.x, at.y, 23, 10, 0, 0, 7);
    c.fillStyle = 'rgba(20,8,30,.32)';
    c.fill();
    c.lineWidth = mine ? 4.5 : 3;
    c.strokeStyle = COLORS[i];
    c.stroke();
    const mood = g.phase === 2 && g.winner === i ? 'win' : p.dizzy > 0 || p.stun > 0 ? 'dizzy' : 'normal';
    const spin = p.stun > 0 && p.dash > 0;
    const hop = mood === 'win' ? Math.abs(Math.sin(t * 8)) * 14 : 0;
    this.at({ x: at.x, y: at.y - hop }, 0.62, () => {
      if (spin) c.rotate(Math.sin(t * 24) * 0.35);
      const walking = p.walk || p.dash > 0;
      drawStar(c, p.star, { dir: mood === 'win' ? 3 : p.dir, step: walking ? this.steps[i] : null, time: t, mood });
      if (p.shield) {
        c.beginPath();
        c.ellipse(0, -56, 54, 72, 0, 0, 7);
        c.lineWidth = 5;
        c.setLineDash([14, 12]);
        c.lineDashOffset = t * 40;
        c.strokeStyle = '#eef4ff';
        c.stroke();
        c.setLineDash([]);
      }
      if (p.mico) {
        c.translate(Math.sin(t * 5) * 30, -150);
        c.scale(0.55, 0.55);
        drawIcon(c, 13);
      }
    });
    c.globalAlpha = 1;
    if (p.dash > 0 && !this.calm) this.burst(at.x, at.y - 8, 1, [COLORS[i], '#fff'], 0.3, 60);
  }

  private tag(i: number, name: string, mine: boolean) {
    const c = this.c;
    const s = this.shown[i];
    c.font = '700 15px "Fredoka Variable", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(name).width + 14;
    const x = Math.min(W * T - w / 2, Math.max(w / 2, s.x));
    const y = s.y + 36;
    c.beginPath();
    c.roundRect(x - w / 2, y - 10, w, 20, 10);
    c.fillStyle = mine ? COLORS[i] : 'rgba(28,18,48,.82)';
    c.fill();
    c.fillStyle = mine ? INK : '#fff';
    c.fillText(name, x, y + 0.5);
  }

  private particles(dt: number) {
    const c = this.c;
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0);
    for (const b of this.bits) {
      b.vy += b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.spin + b.life * 9);
      c.globalAlpha = Math.min(1, (b.life / b.max) * 2);
      c.fillStyle = b.color;
      c.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
      c.restore();
    }
  }

  private signs(g: GameView, now: number, names: string[]) {
    const c = this.c;
    this.pops = this.pops.filter((p) => now - p.at < 1100);
    for (const p of this.pops) {
      const k = (now - p.at) / 1100;
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      poster(c, p.text, Math.min(W * T - 90, Math.max(90, p.x)), Math.max(10, p.y - k * 34), 26, p.color, -0.04);
      c.globalAlpha = 1;
    }
    headline(c, g, names, (W * T) / 2, (H * T) / 2 - 20, 1);
  }
}

/** Letra de cartaz, com contorno grosso. */
export function poster(c: C, text: string, x: number, y: number, size: number, fill: string, tilt = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.font = `${size}px Shrikhand, serif`;
  c.lineWidth = size * 0.2;
  c.strokeStyle = INK;
  c.strokeText(text, 0, 0);
  c.fillStyle = fill;
  c.fillText(text, 0, 0);
  c.restore();
}
/** Contagem, avisos e fim de rodada; `k` é o tamanho em relação a um palco de 1088 de largura. */
export function headline(c: C, g: GameView, names: string[], cx: number, cy: number, k: number) {
  if (g.phase === 0) {
    const left = COUNTDOWN - g.tick;
    const n = Math.ceil(left / 60);
    poster(c, String(n), cx, cy, 150 * k * (1 + ((left % 60) / 60) ** 3 * 0.8), ['#e5382a', '#e5382a', '#ff9a2a', '#ffcf3a'][n] ?? '#ffcf3a', -0.06);
  } else if (g.phase === 1 && g.tick < COUNTDOWN + 45) poster(c, 'No palco!', cx, cy, 104 * k, '#ffcf3a', -0.05);
  else if (g.phase === 1 && g.limit && g.tick >= g.limit && g.tick < g.limit + 110) poster(c, 'Fecha a cortina!', cx, cy, 92 * k, '#ff7a4d', -0.04);
  if (g.phase === 2) {
    const pop = Math.min(1, g.ending / 14) * k;
    const won = names[g.winner];
    poster(c, won ?? 'Ninguém sobrou!', cx, cy - 34 * k, 90 * pop + 1, won ? COLORS[g.winner] : '#fff', -0.04);
    if (won) poster(c, 'leva a rodada', cx, cy + 46 * k, 50 * pop + 1, '#fff', -0.04);
  }
}
/** O que dizer em cima de um acontecimento. */
export function callout([kind, , b, c]: Event, names: string[]): [text: string, color: string] | null {
  switch (kind) {
    case EV.out: return [c === b ? 'na própria bomba!' : names[c] ? `${names[c]} apagou!` : 'fora!', COLORS[b]];
    case EV.shield: return ['colete!', '#dfe9f7'];
    case EV.splat: return ['ploft!', '#ff8f7d'];
    case EV.slip: return ['pegadinha!', '#ffe066'];
    default: return null;
  }
}
/** Quanto falta para o número voltar, de 0 (pronto) a 1. */
export const charge = (cooldown: number) => Math.min(1, cooldown / COOLDOWN);
