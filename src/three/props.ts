import * as THREE from 'three';
import { ball, canvasTexture, dice, Model, planks, ring, rounded, tube, type Place, type V3 } from './kit.ts';

/** Cenário de cada palco: blocos, caixas, chão, cortina e luz. Uma casa tem lado 1. */
export interface Set3D {
  wall: () => Model;
  crate: () => Model;
  /** Cores dos cacos da caixa. */
  bits: string[];
  curtain: [cloth: string, trim: string];
  stage: string;
  light: string;
  sky: string;
  gloss: number;
  floor: (c: CanvasRenderingContext2D, px: number) => void;
}

const PI2 = Math.PI / 2;
const corners = (x: number, y: number, z: number): V3[] => [-1, 1].flatMap((i) => [-1, 1].flatMap((k) => [[i * x, y, k * z] as V3]));
const caps = (m: Model, x: number, ys: number[], z: number, color = '#e2b64c', r = 0.085) =>
  m.many('metal', color, rounded(r * 2, r * 2, r * 2, 0.035), ys.flatMap((y) => corners(x, y, z).map((at): Place => ({ at }))));

/** Caixa de som: tampa com medalhão e tela na frente. */
function speaker(shell: string, cone: string, grille: string, accent: string): Model {
  const m = new Model()
    .add('paint', shell, rounded(0.96, 0.74, 0.96, 0.07, 3), { at: [0, 0.37, 0] })
    .add('paint', '#1a1420', tube(0.31, 0.02, 36), { at: [0, 0.742, 0] })
    .add('gloss', cone, ring(0.265, 0.045, Math.PI * 2, 36), { at: [0, 0.755, 0], turn: [PI2, 0, 0] })
    .add('paint', '#2b1f2a', tube(0.22, 0.02, 32, 0.24), { at: [0, 0.752, 0] })
    .add('gloss', cone, ball(0.11, 20), { at: [0, 0.75, 0], size: [1, 0.55, 1] })
    .add('metal', accent, ring(0.31, 0.014, Math.PI * 2, 36), { at: [0, 0.754, 0], turn: [PI2, 0, 0] })
    .add('paint', '#15101b', rounded(0.8, 0.46, 0.03, 0.02), { at: [0, 0.34, 0.478] });
  for (let i = 0; i < 7; i++) m.add('paint', grille, rounded(0.76, 0.022, 0.02, 0.008), { at: [0, 0.16 + i * 0.06, 0.498] });
  m.many('metal', accent, ball(0.03, 10), corners(0.41, 0.742, 0.41).map((at) => ({ at })));
  return m;
}
/** Baú de turnê: cintas, cantoneiras e trinco de latão. */
function trunk(body: string, lid: string, brass = '#e2b64c'): Model {
  const m = new Model()
    .add('paint', body, rounded(0.9, 0.44, 0.88, 0.05, 3), { at: [0, 0.24, 0] })
    .add('paint', lid, rounded(0.93, 0.22, 0.91, 0.07, 3), { at: [0, 0.56, 0] })
    .add('metal', brass, rounded(0.945, 0.03, 0.925, 0.01), { at: [0, 0.455, 0] });
  for (const x of [-0.27, 0.27]) m.add('metal', brass, rounded(0.07, 0.685, 0.935, 0.02), { at: [x, 0.34, 0] });
  m.add('metal', brass, rounded(0.17, 0.15, 0.04, 0.02), { at: [0, 0.44, 0.465] }).add('paint', '#2a1c16', ball(0.026, 10), { at: [0, 0.42, 0.49] });
  m.add('paint', '#3a261c', ring(0.09, 0.022, Math.PI), { at: [0, 0.22, 0.46], turn: [0, 0, Math.PI] });
  return caps(m, 0.415, [0.07, 0.61], 0.405, brass, 0.06);
}

const paintCells = (c: CanvasRenderingContext2D, px: number, a: string, b: string, gap = 0) => {
  for (let y = 0; y < 13; y++) for (let x = 0; x < 17; x++) {
    c.fillStyle = (x + y) % 2 ? a : b;
    c.fillRect(x * px + gap, y * px + gap, px - gap * 2, px - gap * 2);
  }
};
const speckle = (c: CanvasRenderingContext2D, px: number, n: number, colors: string[], size: number, seed = 3) => {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[Math.floor(rnd() * colors.length)];
    c.fillRect(rnd() * 17 * px, rnd() * 13 * px, size * (0.5 + rnd()), size * (0.5 + rnd()));
  }
};

export const SETS: Set3D[] = [
  // Anfiteatro: caixas de som pretas e cases vermelhos sobre tábuas claras.
  {
    wall: () => speaker('#3b364a', '#e7a13a', '#5a5470', '#ffd069'),
    crate: () => trunk('#b3261c', '#c92f22', '#dfe4ee'),
    bits: ['#b3261c', '#c92f22', '#dfe4ee', '#ffd9a0'],
    curtain: ['#a51f2f', '#f0b93c'], stage: '#5c3524', light: '#ffe2b0', sky: '#2a1018', gloss: 0.42,
    floor: (c, px) => planks(c, 17 * px, 13 * px, '#c98a50', px / 2, 11),
  },
  // Passarela: colunas de camarim com lâmpadas e caixas de chapéu.
  {
    wall: () => {
      const m = new Model()
        .add('paint', '#fbeed6', rounded(0.96, 0.74, 0.96, 0.09, 3), { at: [0, 0.37, 0] })
        .add('metal', '#ffd9a0', rounded(0.74, 0.03, 0.74, 0.03), { at: [0, 0.742, 0] })
        .add('metal', '#dff4ff', rounded(0.64, 0.03, 0.64, 0.03), { at: [0, 0.755, 0] })
        .add('metal', '#f0b6c8', rounded(0.97, 0.05, 0.97, 0.02), { at: [0, 0.1, 0] });
      for (const x of [-0.33, -0.11, 0.11, 0.33]) m.add('glow', '#fff0b8', ball(0.052, 12), { at: [x, 0.42, 0.485] }).add('metal', '#e2b64c', tube(0.05, 0.03, 12), { at: [x, 0.42, 0.47], turn: [PI2, 0, 0] });
      return m;
    },
    crate: () => {
      const m = new Model().add('paint', '#12918c', tube(0.42, 0.48, 36), { at: [0, 0.25, 0] }).add('gloss', '#19b8ad', tube(0.455, 0.17, 36, 0.445), { at: [0, 0.55, 0] });
      for (const t of [0, PI2]) m.add('gloss', '#ffcf3a', rounded(0.13, 0.19, 0.925, 0.02), { at: [0, 0.555, 0], turn: [0, t, 0] });
      for (let i = 0; i < 12; i++) m.add('paint', '#0e7a77', rounded(0.05, 0.44, 0.02, 0.01), { at: [Math.sin((i * Math.PI) / 6) * 0.42, 0.24, Math.cos((i * Math.PI) / 6) * 0.42], turn: [0, (i * Math.PI) / 6, 0] });
      for (const s of [-1, 1]) m.add('gloss', '#ffcf3a', ball(1, 16), { at: [s * 0.13, 0.69, 0], size: [0.14, 0.07, 0.09], turn: [0, 0, s * 0.35] });
      return m.add('gloss', '#f0602f', ball(0.06, 14), { at: [0, 0.69, 0.02] });
    },
    bits: ['#12918c', '#19b8ad', '#ffcf3a'],
    curtain: ['#c22a6b', '#ffd069'], stage: '#6b2c4a', light: '#ffe1ea', sky: '#2e0d22', gloss: 0.3,
    floor: (c, px) => {
      paintCells(c, px, '#f29dbb', '#ec8dae');
      speckle(c, px, 2600, ['rgba(255,255,255,.35)', 'rgba(190,60,110,.2)'], 3);
    },
  },
  // Pista de dança: cubos de espelho e engradados de vinil sobre ladrilhos acesos.
  {
    wall: () => {
      const m = new Model().add('metal', '#4a5a94', rounded(0.95, 0.73, 0.95, 0.04), { at: [0, 0.365, 0] });
      const tint = ['#eaf3ff', '#b7d0ff', '#ffd3ec', '#c8f5ee', '#9fb6ef', '#fff2c4'];
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        m.add('metal', tint[(x * 3 + y * 5) % 6], rounded(0.2, 0.02, 0.2, 0.008, 1), { at: [-0.33 + x * 0.22, 0.735, -0.33 + y * 0.22] });
        if (y < 3) m.add('metal', tint[(x * 5 + y * 2 + 1) % 6], rounded(0.2, 0.2, 0.02, 0.008, 1), { at: [-0.33 + x * 0.22, 0.14 + y * 0.22, 0.478] });
      }
      return m;
    },
    crate: () => {
      const m = new Model();
      for (const z of [-0.41, 0.41]) for (const y of [0.1, 0.29, 0.48]) m.add('paint', '#c98a4b', rounded(0.9, 0.14, 0.05, 0.02), { at: [0, y, z] });
      for (const x of [-0.43, 0.43]) m.add('paint', '#b87a3f', rounded(0.05, 0.54, 0.86, 0.02), { at: [x, 0.29, 0] });
      m.add('paint', '#5b3820', rounded(0.84, 0.06, 0.8, 0.02), { at: [0, 0.05, 0] });
      ['#e5382a', '#ffcf3a', '#19b3a9', '#ff8ad0', '#fff3dc', '#23b5f5', '#8a4fd0', '#ff7a3d'].forEach((k, i) => m.add('gloss', k, rounded(0.075, 0.6, 0.72, 0.01, 1), { at: [-0.35 + i * 0.1, 0.36 + (i % 3) * 0.02, 0], turn: [0, 0, (i % 2 ? 1 : -1) * 0.03] }));
      return m;
    },
    bits: ['#c98a4b', '#e5382a', '#ffcf3a', '#19b3a9', '#ff8ad0'],
    curtain: ['#4a2a8c', '#ff8ad0'], stage: '#241a45', light: '#e6dcff', sky: '#120a2a', gloss: 0.15,
    floor: (c, px) => { c.fillStyle = '#15102c'; c.fillRect(0, 0, 17 * px, 13 * px); },
  },
  // Rinque: blocos de gelo com neve e caixas térmicas.
  {
    wall: () => {
      const m = new Model().add('gloss', '#8fd0ee', rounded(0.94, 0.62, 0.94, 0.1, 3), { at: [0, 0.31, 0] })
        .add('paint', '#e6f1f9', rounded(0.98, 0.26, 0.98, 0.12, 4), { at: [0, 0.65, 0] });
      for (const [x, y, r] of [[-0.34, 0.52, 0.1], [-0.12, 0.46, 0.13], [0.13, 0.5, 0.1], [0.34, 0.45, 0.12]]) m.add('paint', '#ffffff', ball(r, 16), { at: [x, y, 0.42], size: [1, 1.1, 0.6] });
      return m.add('gloss', '#c9ecfb', rounded(0.12, 0.3, 0.02, 0.01), { at: [-0.25, 0.22, 0.468], turn: [0, 0, -0.35] });
    },
    crate: () => new Model()
      .add('paint', '#f4f7fa', rounded(0.88, 0.46, 0.84, 0.07, 3), { at: [0, 0.24, 0] })
      .add('paint', '#e2531f', rounded(0.92, 0.17, 0.88, 0.07, 3), { at: [0, 0.54, 0] })
      .add('paint', '#f58a52', rounded(0.62, 0.02, 0.56, 0.02), { at: [0, 0.628, 0] })
      .add('gloss', '#2a62b8', ring(0.3, 0.032, Math.PI), { at: [0, 0.6, 0], turn: [-0.5, 0, 0] })
      .add('paint', '#e2531f', rounded(0.885, 0.07, 0.845, 0.02), { at: [0, 0.2, 0] })
      .add('gloss', '#2a62b8', rounded(0.16, 0.14, 0.05, 0.02), { at: [0, 0.42, 0.43] }),
    bits: ['#f0642f', '#ffffff', '#2a62b8'],
    curtain: ['#2f6fb0', '#eaf6ff'], stage: '#3c5a78', light: '#eaf6ff', sky: '#102338', gloss: 0.3,
    floor: (c, px) => {
      paintCells(c, px, '#dbeaf1', '#cfe2eb');
      speckle(c, px, 1800, ['rgba(255,255,255,.7)', 'rgba(120,170,200,.18)'], 4);
    },
  },
  // Alçapão: caixas de som creme, baús verdes e alçapões vermelhos.
  {
    wall: () => speaker('#efe1c2', '#b3202c', '#4a4048', '#e2b64c'),
    crate: () => trunk('#1f7a57', '#2a9469'),
    bits: ['#1f7a57', '#2a9469', '#e2b64c'],
    curtain: ['#12706c', '#e9b640'], stage: '#54321f', light: '#ffdfa6', sky: '#101d1f', gloss: 0.4,
    floor: (c, px) => planks(c, 17 * px, 13 * px, '#a5683c', px / 2, 23),
  },
  // Turnê sem fim: barreiras de concreto e malas sobre o asfalto.
  {
    wall: () => {
      const m = new Model().add('paint', '#d3d7dd', rounded(0.96, 0.74, 0.96, 0.05, 3), { at: [0, 0.37, 0] })
        .add('paint', '#bfc5cd', rounded(0.74, 0.02, 0.74, 0.02), { at: [0, 0.742, 0] })
        .add('paint', '#2c2840', rounded(0.965, 0.2, 0.03, 0.01), { at: [0, 0.42, 0.474] });
      for (let i = 0; i < 4; i++) m.add('glow', '#ffc52b', rounded(0.12, 0.2, 0.012, 0.004, 1), { at: [-0.36 + i * 0.24, 0.42, 0.489], turn: [0, 0, -0.45], size: [1, 0.98, 1] });
      return m.many('metal', '#8d95a1', ball(0.04, 10), corners(0.38, 0.745, 0.38).map((at) => ({ at })));
    },
    crate: () => {
      const m = new Model().add('gloss', '#f0932b', rounded(0.9, 0.62, 0.74, 0.12, 4), { at: [0, 0.34, 0] });
      for (const x of [-0.3, -0.1, 0.1, 0.3]) m.add('gloss', '#d87b17', rounded(0.05, 0.635, 0.755, 0.02), { at: [x, 0.34, 0] });
      m.add('metal', '#d9dde4', rounded(0.92, 0.035, 0.76, 0.012), { at: [0, 0.42, 0] }).add('paint', '#3a2b2a', ring(0.13, 0.03, Math.PI), { at: [0, 0.44, 0.38], turn: [0.9, 0, 0] });
      m.add('gloss', '#23b5f5', tube(0.1, 0.012, 24), { at: [0.2, 0.655, 0.1] }).add('paint', '#fff3dc', rounded(0.26, 0.012, 0.17, 0.02), { at: [-0.18, 0.655, -0.08], turn: [0, 0.4, 0] });
      return m.many('paint', '#2a2433', ball(0.055, 12), corners(0.34, 0.04, 0.26).map((at) => ({ at })));
    },
    bits: ['#f0932b', '#d87b17', '#d9dde4', '#23b5f5'],
    curtain: ['#26356b', '#ff9a3d'], stage: '#39404f', light: '#ffe9cf', sky: '#0f1428', gloss: 0.7,
    floor: (c, px) => {
      paintCells(c, px, '#6a7485', '#667081');
      speckle(c, px, 9000, ['rgba(255,255,255,.12)', 'rgba(20,20,40,.18)'], 3);
      c.fillStyle = '#f3ead0';
      for (let x = 0; x < 17; x++) for (const y of [3, 9]) c.fillRect((x + 0.2) * px, (y + 0.46) * px, px * 0.6, px * 0.08);
      for (let y = 0; y < 13; y++) for (const x of [4, 12]) if (y !== 3 && y !== 9) c.fillRect((x + 0.46) * px, (y + 0.2) * px, px * 0.08, px * 0.6);
    },
  },
];

/** Refletor que despenca na prorrogação. */
export const lampBlock = () => new Model()
  .add('gloss', '#ffc21f', rounded(0.95, 0.66, 0.95, 0.12, 3), { at: [0, 0.35, 0] })
  .add('metal', '#4a4458', ring(0.33, 0.06, Math.PI * 2, 32), { at: [0, 0.68, 0], turn: [PI2, 0, 0] })
  .add('glow', '#fff6cf', tube(0.29, 0.04, 32), { at: [0, 0.68, 0] })
  .many('metal', '#4a4458', rounded(0.62, 0.03, 0.05, 0.01), [-0.14, 0, 0.14].map((z) => ({ at: [0, 0.715, z] as V3 })));

/** Mostrador do item: placa creme com friso. */
export const cardModel = (bad: boolean) => new Model()
  .add('gloss', bad ? '#cfa4ff' : '#fff6e2', rounded(0.66, 0.66, 0.12, 0.08, 4))
  .add('metal', bad ? '#7a3fc0' : '#f0b93c', rounded(0.7, 0.7, 0.07, 0.08, 4), { at: [0, 0, -0.025] });

export function bombModel(): Model {
  return new Model()
    .add('gloss', '#2f2547', ball(0.34, 32), { at: [0, 0.36, 0] })
    .add('metal', '#8f86a8', tube(0.1, 0.09, 20, 0.09), { at: [0.06, 0.7, 0], turn: [0, 0, -0.18] });
}
export function mirrorBall(): Model {
  const m = new Model().add('metal', '#7f95c8', ball(0.32, 24), { at: [0, 0.36, 0] });
  const tint = ['#ffffff', '#bfe0ff', '#ffc4ea', '#c4fff1', '#fff0b0'];
  for (let j = 1; j < 9; j++) {
    const th = (j / 9) * Math.PI;
    const n = Math.max(3, Math.round(Math.sin(th) * 18));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      m.add('metal', tint[(i * 3 + j) % 5], new THREE.BoxGeometry(0.095, 0.095, 0.02).applyMatrix4(new THREE.Matrix4().makeRotationX(th - PI2)), {
        at: [Math.sin(th) * Math.sin(a) * 0.335, 0.36 + Math.cos(th) * 0.335, Math.sin(th) * Math.cos(a) * 0.335], turn: [0, a, 0],
      });
    }
  }
  return m;
}

export const chevrons = () => canvasTexture(128, 128, (c) => {
  c.fillStyle = '#3b3052';
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 0; y < 128; y += 16) c.fillRect(0, y, 128, 2);
  c.strokeStyle = '#ffc52b';
  c.lineWidth = 15;
  c.lineJoin = c.lineCap = 'round';
  for (const y of [-64, 0, 64, 128]) {
    c.beginPath();
    c.moveTo(34, y + 42);
    c.lineTo(64, y + 14);
    c.lineTo(94, y + 42);
    c.stroke();
  }
});
export const iceTexture = () => canvasTexture(256, 256, (c) => {
  const g = c.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#a9e4fa');
  g.addColorStop(1, '#79c8ec');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = 'rgba(255,255,255,.75)';
  c.lineCap = 'round';
  const rnd = dice(5);
  for (let i = 0; i < 9; i++) {
    c.lineWidth = 1.5 + rnd() * 3;
    const [x, y, l] = [rnd() * 220, 40 + rnd() * 200, 20 + rnd() * 50];
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + l * 0.6, y - l * 0.35, x + l, y - l);
    c.stroke();
  }
});
export const swirl = () => canvasTexture(256, 256, (c) => {
  c.translate(128, 128);
  c.strokeStyle = '#fff';
  c.lineCap = 'round';
  for (let k = 0; k < 4; k++) {
    c.rotate(PI2);
    for (let t = 0; t < 1; t += 0.02) {
      const [a, r] = [t * 2.6, 14 + t * 100];
      c.globalAlpha = 0.9 * (1 - t);
      c.lineWidth = 6 + t * 16;
      c.beginPath();
      c.arc(Math.cos(a) * r, Math.sin(a) * r, 2, 0, 7);
      c.stroke();
    }
  }
});
