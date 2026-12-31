import * as THREE from 'three';
import { ball, canvasTexture, dice, Model, planks, ring, rounded, tube, type V3 } from './kit.ts';
import type { Place3D } from './scenery.ts';

/** Cenário de cada palco: blocos, caixas, chão, moldura, o lugar em volta e a luz. Uma casa tem lado 1. */
export interface Set3D {
  wall: () => Model;
  crate: () => Model;
  /** Cores dos cacos da caixa. */
  bits: string[];
  place: Place3D;
  /** Moldura do tablado e cantos. */
  rim: [edge: string, corner: string];
  /** Chão de fora: cor e manchas. */
  land: [base: string, patch: string];
  sky: [top: string, low: string];
  light: string;
  gloss: number;
  floor: (c: CanvasRenderingContext2D, px: number) => void;
}

const PI2 = Math.PI / 2;
const corners = (x: number, y: number, z: number): V3[] => [-1, 1].flatMap((i) => [-1, 1].flatMap((k) => [[i * x, y, k * z] as V3]));

/** Caixa de som gordinha: tampa com alto-falante e tela na frente. */
function speaker(shell: string, cone: string, dark: string, accent: string): Model {
  const m = new Model()
    .add('gloss', shell, rounded(0.98, 0.78, 0.98, 0.17, 4), { at: [0, 0.39, 0] })
    .add('paint', dark, tube(0.32, 0.03, 32), { at: [0, 0.778, 0] })
    .add('gloss', cone, ring(0.26, 0.065, Math.PI * 2, 32), { at: [0, 0.79, 0], turn: [PI2, 0, 0] })
    .add('gloss', accent, ball(0.13, 18), { at: [0, 0.79, 0], size: [1, 0.6, 1] })
    .add('paint', dark, rounded(0.7, 0.36, 0.04, 0.02), { at: [0, 0.36, 0.48] });
  for (let i = 0; i < 4; i++) m.add('gloss', cone, rounded(0.6, 0.035, 0.03, 0.012), { at: [0, 0.24 + i * 0.08, 0.5] });
  return m;
}
/** Caixote de desenho animado: tábuas largas e moldura grossa. */
function box(body: string, trim: string, nail: string): Model {
  const m = new Model().add('paint', body, rounded(0.86, 0.68, 0.86, 0.06, 2), { at: [0, 0.36, 0] });
  for (const s of [-1, 1]) {
    m.add('paint', trim, rounded(0.94, 0.15, 0.15, 0.05, 2), { at: [0, 0.65, s * 0.395] }).add('paint', trim, rounded(0.15, 0.15, 0.94, 0.05, 2), { at: [s * 0.395, 0.65, 0] });
    m.add('paint', trim, rounded(0.15, 0.68, 0.15, 0.05, 2), { at: [s * 0.395, 0.36, 0.395] });
  }
  m.add('paint', trim, rounded(0.94, 0.15, 0.15, 0.05, 2), { at: [0, 0.09, 0.395] });
  m.add('paint', trim, rounded(0.78, 0.13, 0.08, 0.03), { at: [0, 0.37, 0.42], turn: [0, 0, 0.55] });
  m.add('paint', trim, rounded(0.9, 0.08, 0.14, 0.04), { at: [0, 0.68, 0], turn: [0, PI2 / 2, 0] });
  return m.many('gloss', nail, ball(0.035, 8), corners(0.395, 0.73, 0.395).map((at) => ({ at })));
}
/** Baú do tesouro: tampa redonda, cintas e trinco. */
function trunk(body: string, lid: string, brass: string): Model {
  const m = new Model()
    .add('gloss', body, rounded(0.9, 0.46, 0.88, 0.1, 3), { at: [0, 0.25, 0] })
    .add('gloss', lid, rounded(0.94, 0.32, 0.92, 0.15, 4), { at: [0, 0.57, 0] })
    .add('gloss', brass, rounded(0.955, 0.06, 0.935, 0.02), { at: [0, 0.45, 0] });
  for (const x of [-0.27, 0.27]) m.add('gloss', brass, rounded(0.11, 0.72, 0.95, 0.05, 2), { at: [x, 0.375, 0] });
  return m.add('gloss', brass, rounded(0.2, 0.2, 0.08, 0.05), { at: [0, 0.45, 0.46] }).add('paint', '#3a2380', ball(0.04, 8), { at: [0, 0.44, 0.51] });
}

/** Ladrilhos em dois tons, cada um com o miolo mais claro. */
const paintCells = (c: CanvasRenderingContext2D, px: number, a: string, b: string, shine = 0.16) => {
  for (let y = 0; y < 13; y++) for (let x = 0; x < 17; x++) {
    c.fillStyle = (x + y) % 2 ? a : b;
    c.fillRect(x * px, y * px, px, px);
    c.fillStyle = `rgba(255,255,255,${shine})`;
    c.beginPath();
    c.roundRect((x + 0.09) * px, (y + 0.07) * px, px * 0.82, px * 0.8, px * 0.18);
    c.fill();
  }
};
const speckle = (c: CanvasRenderingContext2D, px: number, n: number, colors: string[], size: number, seed = 3) => {
  const rnd = dice(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[Math.floor(rnd() * colors.length)];
    c.beginPath();
    c.arc(rnd() * 17 * px, rnd() * 13 * px, size * (0.4 + rnd() * 0.6), 0, 7);
    c.fill();
  }
};

export const SETS: Set3D[] = [
  // Anfiteatro: festival no gramado, caixas de som roxas e caixotes laranja.
  {
    wall: () => speaker('#8a5cff', '#ffd23a', '#3f2397', '#ff5fa8'),
    crate: () => box('#ff9430', '#ffc25e', '#fff3d0'),
    bits: ['#ff9430', '#ffc25e', '#e87414'],
    place: 'campo', rim: ['#ffffff', '#ff4f8b'], land: ['#6fd64f', '#8be65f'], sky: ['#2fa8ff', '#c9f0ff'], light: '#fff3d6', gloss: 0.8,
    floor: (c, px) => {
      paintCells(c, px, '#a6e85c', '#8fdc4a');
      const rnd = dice(12);
      c.lineCap = 'round';
      for (let i = 0; i < 420; i++) {
        const [x, y] = [rnd() * 17 * px, rnd() * 13 * px];
        c.strokeStyle = 'rgba(60,150,40,.35)';
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 3, y - 9);
        c.moveTo(x + 3, y);
        c.lineTo(x + 6, y - 8);
        c.stroke();
      }
    },
  },
  // Passarela: bolos com cobertura e presentes, na terra dos doces.
  {
    wall: () => {
      const m = new Model().add('paint', '#ffc06a', rounded(0.92, 0.62, 0.92, 0.12, 3), { at: [0, 0.32, 0] })
        .add('paint', '#fff3e0', rounded(0.94, 0.1, 0.94, 0.04), { at: [0, 0.3, 0] })
        .add('gloss', '#ff7ab8', rounded(0.99, 0.28, 0.99, 0.13, 4), { at: [0, 0.65, 0] });
      for (const [x, y, r] of [[-0.35, 0.5, 0.1], [-0.12, 0.43, 0.13], [0.13, 0.49, 0.1], [0.35, 0.42, 0.12]]) m.add('gloss', '#ff7ab8', ball(r, 12), { at: [x, y, 0.42], size: [1, 1.2, 0.7] });
      const k = ['#ffe14a', '#ffffff', '#33d6ff', '#8bf06a', '#a46bff'];
      for (let i = 0; i < 11; i++) m.add('gloss', k[i % 5], rounded(0.13, 0.045, 0.05, 0.02), { at: [Math.sin(i * 2.4) * (0.12 + i * 0.024), 0.8, Math.cos(i * 2.4) * (0.12 + i * 0.024)], turn: [0, i * 1.3, 0] });
      return m;
    },
    crate: () => {
      const m = new Model().add('gloss', '#14c4c0', rounded(0.84, 0.52, 0.84, 0.08, 3), { at: [0, 0.27, 0] }).add('gloss', '#35e2d8', rounded(0.94, 0.2, 0.94, 0.07, 3), { at: [0, 0.57, 0] });
      for (const t of [0, PI2]) m.add('gloss', '#ffe14a', rounded(0.17, 0.215, 0.955, 0.04), { at: [0, 0.572, 0], turn: [0, t, 0] });
      m.add('gloss', '#ffe14a', rounded(0.17, 0.5, 0.86, 0.03), { at: [0, 0.27, 0] });
      for (const s of [-1, 1]) m.add('gloss', '#ff5fa8', ball(1, 14), { at: [s * 0.16, 0.76, 0], size: [0.18, 0.1, 0.12], turn: [0, 0, s * 0.4] });
      return m.add('gloss', '#ff3b8b', ball(0.08, 12), { at: [0, 0.75, 0.02] });
    },
    bits: ['#14c4c0', '#35e2d8', '#ffe14a', '#ff5fa8'],
    place: 'doces', rim: ['#ffffff', '#25cfc4'], land: ['#c9a4ff', '#dcc2ff'], sky: ['#ff9bd2', '#fff0f8'], light: '#fff0f2', gloss: 0.5,
    floor: (c, px) => {
      paintCells(c, px, '#fff0c9', '#ffdfe9', 0.4);
      speckle(c, px, 700, ['#ff9bc8', '#8fe3ff', '#ffe27a', '#c9a4ff'], 3.4);
    },
  },
  // Pista de dança: cubos de espelho coloridos sobre ladrilhos acesos.
  {
    wall: () => {
      const m = new Model().add('gloss', '#3f4ff0', rounded(0.97, 0.76, 0.97, 0.12, 3), { at: [0, 0.38, 0] });
      const tint = ['#7af0ff', '#8f9bff', '#ff8ae0', '#b7fff0', '#5f7bff', '#ffe78a'];
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
        m.add('gloss', tint[(x * 3 + y * 5) % 6], rounded(0.25, 0.05, 0.25, 0.02), { at: [-0.28 + x * 0.28, 0.755, -0.28 + y * 0.28] });
        if (y < 2) m.add('gloss', tint[(x * 5 + y * 2 + 1) % 6], rounded(0.25, 0.25, 0.05, 0.02), { at: [-0.28 + x * 0.28, 0.24 + y * 0.28, 0.475] });
      }
      return m;
    },
    crate: () => {
      const m = new Model();
      for (const z of [-0.41, 0.41]) for (const y of [0.13, 0.38]) m.add('paint', '#ffb04a', rounded(0.94, 0.2, 0.1, 0.045, 2), { at: [0, y, z] });
      for (const x of [-0.42, 0.42]) m.add('paint', '#ff9a30', rounded(0.1, 0.5, 0.86, 0.04, 2), { at: [x, 0.27, 0] });
      ['#ff3f6e', '#ffe14a', '#23e0c8', '#ff8ae0', '#ffffff', '#33b8ff'].forEach((k, i) => m.add('gloss', k, rounded(0.11, 0.62, 0.7, 0.02), { at: [-0.32 + i * 0.128, 0.38 + (i % 3) * 0.025, 0], turn: [0, 0, (i % 2 ? 1 : -1) * 0.04] }));
      return m;
    },
    bits: ['#ffb04a', '#ff3f6e', '#ffe14a', '#23e0c8', '#ff8ae0'],
    place: 'neon', rim: ['#ff4fb0', '#23f0e0'], land: ['#5a35d8', '#6d47ee'], sky: ['#3a1fb0', '#b04dff'], light: '#f4e8ff', gloss: 0.15,
    floor: (c, px) => { c.fillStyle = '#2a1a78'; c.fillRect(0, 0, 17 * px, 13 * px); },
  },
  // Rinque: gelo com neve por cima e caixas térmicas.
  {
    wall: () => {
      const m = new Model().add('gloss', '#4fc3ff', rounded(0.95, 0.64, 0.95, 0.14, 3), { at: [0, 0.32, 0] })
        .add('paint', '#ffffff', rounded(1, 0.3, 1, 0.14, 4), { at: [0, 0.66, 0] });
      for (const [x, y, r] of [[-0.34, 0.5, 0.11], [-0.12, 0.44, 0.14], [0.13, 0.5, 0.1], [0.34, 0.43, 0.13]]) m.add('paint', '#ffffff', ball(r, 12), { at: [x, y, 0.42], size: [1, 1.1, 0.65] });
      return m.add('gloss', '#d8f4ff', rounded(0.1, 0.24, 0.03, 0.01), { at: [-0.27, 0.2, 0.47], turn: [0, 0, -0.35] });
    },
    crate: () => new Model()
      .add('gloss', '#ffffff', rounded(0.88, 0.48, 0.84, 0.1, 3), { at: [0, 0.25, 0] })
      .add('gloss', '#ff5a3c', rounded(0.94, 0.24, 0.9, 0.11, 4), { at: [0, 0.57, 0] })
      .add('gloss', '#ff8a5c', rounded(0.6, 0.04, 0.54, 0.02), { at: [0, 0.69, 0] })
      .add('gloss', '#ff5a3c', rounded(0.895, 0.1, 0.855, 0.03), { at: [0, 0.2, 0] })
      .add('gloss', '#2f6bff', ring(0.3, 0.05, Math.PI), { at: [0, 0.64, 0], turn: [-0.5, 0, 0] })
      .add('gloss', '#ffd23a', rounded(0.2, 0.16, 0.08, 0.04), { at: [0, 0.44, 0.43] }),
    bits: ['#ff5a3c', '#ffffff', '#2f6bff'],
    place: 'neve', rim: ['#ff5a5f', '#ffd23a'], land: ['#e4f4ff', '#ffffff'], sky: ['#3f9dff', '#e6f7ff'], light: '#fff8ea', gloss: 0.4,
    floor: (c, px) => {
      paintCells(c, px, '#b4e4f7', '#9fd8f2', 0.24);
      speckle(c, px, 900, ['rgba(255,255,255,.75)'], 3.4, 4);
    },
  },
  // Alçapão: parque de diversões, som creme e vermelho, baús verde-água.
  {
    wall: () => speaker('#fff0d2', '#ff4a4f', '#7a2348', '#ffd23a'),
    crate: () => trunk('#0fb39a', '#22d3b4', '#ffd23a'),
    bits: ['#0fb39a', '#22d3b4', '#ffd23a'],
    place: 'parque', rim: ['#ff4a5f', '#ffd23a'], land: ['#4fd0a8', '#6be0ba'], sky: ['#29b2ff', '#fff0c4'], light: '#fff0cc', gloss: 0.55,
    floor: (c, px) => planks(c, 17 * px, 13 * px, '#f7b765', px / 2, 23),
  },
  // Turnê sem fim: avenida na praia, blocos de sinalização e malas.
  {
    wall: () => {
      const m = new Model().add('gloss', '#ffffff', rounded(0.97, 0.76, 0.97, 0.14, 4), { at: [0, 0.38, 0] })
        .add('gloss', '#ff5a6e', rounded(0.985, 0.18, 0.985, 0.05, 2), { at: [0, 0.36, 0] })
        .add('gloss', '#ff5a6e', rounded(0.62, 0.05, 0.62, 0.02), { at: [0, 0.75, 0] })
        .add('gloss', '#ffffff', rounded(0.36, 0.05, 0.36, 0.02), { at: [0, 0.768, 0] });
      return m;
    },
    crate: () => {
      const m = new Model().add('gloss', '#ffb62e', rounded(0.92, 0.66, 0.78, 0.16, 4), { at: [0, 0.37, 0] });
      for (const x of [-0.29, 0, 0.29]) m.add('gloss', '#ff9417', rounded(0.09, 0.675, 0.795, 0.04, 2), { at: [x, 0.37, 0] });
      m.add('paint', '#6a3a8f', ring(0.14, 0.045, Math.PI), { at: [0, 0.48, 0.38], turn: [0.7, 0, 0] });
      m.add('gloss', '#2fb4ff', tube(0.12, 0.02, 20), { at: [0.2, 0.712, 0.1] }).add('paint', '#ffffff', rounded(0.28, 0.02, 0.18, 0.02), { at: [-0.18, 0.712, -0.08], turn: [0, 0.4, 0] });
      return m.many('paint', '#3a2380', ball(0.075, 10), corners(0.32, 0.05, 0.26).map((at) => ({ at })));
    },
    bits: ['#ffb62e', '#ff9417', '#ffffff', '#2fb4ff'],
    place: 'praia', rim: ['#ffffff', '#2fb4ff'], land: ['#ffdf94', '#ffeab2'], sky: ['#1fb0ff', '#d6fbff'], light: '#fff1cf', gloss: 0.8,
    floor: (c, px) => {
      paintCells(c, px, '#8f9fd6', '#8494ce', 0.08);
      c.fillStyle = '#fff6d0';
      const dash = (x: number, y: number, w: number, h: number) => { c.beginPath(); c.roundRect(x * px, y * px, w * px, h * px, px * 0.05); c.fill(); };
      for (let x = 0; x < 17; x++) for (const y of [3, 9]) dash(x + 0.18, y + 0.44, 0.64, 0.12);
      for (let y = 0; y < 13; y++) for (const x of [4, 12]) if (y !== 3 && y !== 9) dash(x + 0.44, y + 0.18, 0.12, 0.64);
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
    .add('gloss', '#3b2f8f', ball(0.34, 32), { at: [0, 0.36, 0] })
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
  c.fillStyle = '#5b3fd6';
  c.fillRect(0, 0, 128, 128);
  c.fillStyle = 'rgba(255,255,255,.06)';
  for (let y = 0; y < 128; y += 16) c.fillRect(0, y, 128, 2);
  c.strokeStyle = '#ffe14a';
  c.lineWidth = 17;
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
