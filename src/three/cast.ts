import * as THREE from 'three';
import { glances, paintFace, paintTorso, paletteOf, type Mood } from '../stars.ts';
import { ball, canvasTexture, lathe, Model, placed, ring, rounded, toon, tube, type V3 } from './kit.ts';

/**
 * Os astros em 3D, como bonecos de vinil. As medidas são as mesmas do desenho plano: pés em y = 0, cabeça por
 * volta de y = 80. O rosto e a roupa são pintados por `stars.ts` e colados no modelo.
 */
const HEAD: V3 = [33, 31, 30];
const NECK = 80;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Linha do cabelo: até que ângulo ele desce na testa, dos lados e na nuca (0 é o topo). */
const hairline = (front: number, side: number, nape: number) => (a: number) => {
  const k = Math.abs(a) / (Math.PI / 2);
  return k < 1 ? mix(front, side, ease(k)) : mix(side, nape, ease(k - 1));
};

/** Casca em volta da cabeça, do topo até a linha do cabelo, com volume à vontade. */
function shell(line: (a: number) => number, puff: (a: number, t: number) => number, base = 1.07): THREE.BufferGeometry {
  const [around, down] = [56, 18];
  const pos: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= down + 1; j++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2 - Math.PI;
      const t = Math.min(1, j / down);
      const th = line(a) * t;
      // O último anel volta para dentro da cabeça e fecha a borda.
      const k = j > down ? 0.93 : base + puff(a, t);
      pos.push(Math.sin(th) * Math.sin(a) * HEAD[0] * k, NECK + Math.cos(th) * HEAD[1] * k, Math.sin(th) * Math.cos(a) * HEAD[2] * k);
    }
  }
  const w = around + 1;
  for (let j = 0; j <= down; j++) for (let i = 0; i < around; i++) {
    const p = j * w + i;
    index.push(p, p + w, p + 1, p + 1, p + w, p + w + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** Tubo que segue pontos, mais fino na ponta. */
function lock(points: V3[], r: number, tip = 0.35): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 20, r, 10);
  const pos = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / 11) / 20;
    const c = curve.getPointAt(t);
    v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(mix(1, tip, t * t)).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** Aba de chapéu que levanta dos lados. */
function brim(r: number, lift: number, y: number): THREE.BufferGeometry {
  const g = lathe([[0, -1.6], [r * 0.6, -1.8], [r - 1.5, -1.6], [r, 0], [r - 1.5, 1.6], [r * 0.6, 1.8], [0, 1.6]], 48);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r;
    p.setY(i, p.getY(i) + x * x * lift + y);
    p.setZ(i, p.getZ(i) * 0.86);
  }
  g.computeVertexNormals();
  return g;
}

function hair(m: Model, star: number) {
  const wave = (a: number, n: number, k: number) => Math.sin(a * n) * k;
  switch (star) {
    case 0: {
      const dark = '#1c1722';
      m.add('paint', dark, shell(hairline(1.0, 2.25, 2.5), (a, t) => 0.05 + wave(a, 9, 0.02) * t, 1.06));
      for (const s of [-1, 1]) for (const [x, z, y] of [[33, 6, 54], [31, 14, 58], [30, -6, 52]]) m.add('paint', dark, lock([[s * x, 92, z], [s * (x + 5), 72, z + 2], [s * (x + 1), y, z + 1]], 6.5, 0.5));
      m.add('paint', dark, lock([[2, 100, 28], [8, 92, 32], [4, 82, 32.5]], 3, 0.3));
      m.add('paint', '#23212f', brim(45, 5, 98), { turn: [0.06, 0, 0] });
      m.add('paint', '#23212f', lathe([[29, 98], [28, 112], [25, 124], [19, 128], [10, 124], [0, 121]]), { size: [1, 1, 0.92] });
      m.add('paint', '#f4f4fb', tube(29.6, 9, 40, 28.8), { at: [0, 105, 0], size: [1, 1, 0.92] });
      break;
    }
    case 1:
      m.add('gloss', '#1b1520', shell(hairline(0.98, 1.75, 2.4), (a, t) => 0.05 + 0.05 * Math.max(0, Math.cos(a)) * (1 - t), 1.06));
      for (const s of [-1, 1]) m.add('gloss', '#1b1520', lock([[0, 69, 31.5], [s * 9, 67.5, 31], [s * 17, 61, 27]], 5.2, 0.45));
      break;
    case 2:
      m.add('paint', '#b5602b', shell(hairline(0.9, 1.9, 2.35), () => 0.04, 1.05));
      m.add('paint', '#c98a4b', brim(50, 13, 101));
      m.add('paint', '#c98a4b', lathe([[30, 100], [29, 118], [26, 130], [18, 134], [9, 129], [0, 126]]), { size: [1, 1, 0.9] });
      m.add('paint', '#5a331a', tube(30.6, 7, 40, 30), { at: [0, 106, 0], size: [1, 1, 0.9] });
      m.add('metal', '#ffd24a', ball(3.4, 12), { at: [0, 106, 27.5], size: [1, 1, 0.5] });
      // Barba com volume; a boca é pintada por cima.
      m.add('paint', '#b5602b', placed(shell((a) => hairline(1.18, 1.5, 1.2)(a), (a) => 0.02 + 0.05 * Math.max(0, Math.cos(a)), 1.0), { at: [0, -NECK, 0] }), { turn: [Math.PI, Math.PI, 0], at: [0, NECK - 0.5, 0] });
      break;
    case 3: {
      const gold = '#efbf45';
      m.add('gloss', gold, shell((a) => hairline(0.95, 1.95, 2.55)(a) + (a > 0 ? 0 : -0.05), (a, t) => 0.09 + 0.05 * t + wave(a, 12, 0.012), 1.06));
      m.add('gloss', gold, ball(1, 32), { at: [0, 58, -15], size: [38, 44, 19] });
      for (const s of [-1, 1]) m.add('gloss', gold, lock([[s * 27, 98, 14], [s * 39, 72, 10], [s * 35, 48, 12], [s * 30, 34, 16]], 9, 0.45));
      for (const s of [-1, 1]) {
        m.add('gloss', '#241c38', ball(1, 24), { at: [s * 13.5, 103, 25], size: [12, 8, 4.5], turn: [-0.75, s * 0.25, 0] });
        m.add('metal', '#ffd24a', ring(1, 0.12), { at: [s * 13.5, 103, 25.4], size: [12, 8, 12], turn: [-0.75, s * 0.25, 0] });
      }
      break;
    }
    case 4: {
      const red = '#e0702c';
      m.add('paint', red, shell(hairline(0.92, 1.6, 2.35), (_, t) => 0.05 + 0.05 * (1 - t), 1.06));
      // Topete: uma onda só, que sobe e vira para o lado.
      m.add('paint', red, ball(1, 32), { at: [-1, 108, 9], size: [28, 12, 21], turn: [0.25, 0, -0.1] });
      m.add('paint', red, ball(1, 28), { at: [5, 114, 17], size: [21, 9.5, 12], turn: [0.35, 0, -0.18] });
      break;
    }
    case 5: {
      const dark = '#241c22';
      m.add('paint', dark, shell(hairline(0.8, 2.15, 2.5), (a, t) => 0.05 + 0.04 * t + wave(a, 14, 0.012) * t, 1.06));
      m.add('paint', dark, ball(1, 32), { at: [0, 66, -15], size: [35, 37, 18] });
      for (const s of [-1, 1]) m.add('paint', dark, lock([[s * 5, 103, 20], [s * 24, 98, 22], [s * 34, 74, 14], [s * 31, 46, 14]], 8.5, 0.55));
      break;
    }
    case 6: {
      const brown = '#74492a';
      // Entradas fundas e um bico no meio.
      const line = (a: number) => hairline(0.62, 1.6, 2.35)(a) + 0.3 * Math.exp(-((a / 0.2) ** 2));
      m.add('paint', brown, shell(line, (a, t) => 0.06 + wave(a, 16, 0.014) + 0.03 * (1 - t), 1.05));
      for (const k of [-1, 1]) m.add('paint', brown, ball(1, 24), { at: [k * 13, 107, 4], size: [16, 8, 20], turn: [0.1, 0, k * -0.35] });
      break;
    }
    case 8: {
      const dark = '#211a24';
      m.add('gloss', dark, shell(hairline(0.88, 1.75, 2.5), (a, t) => 0.08 + 0.05 * (1 - t) + wave(a, 18, 0.01), 1.06));
      m.add('gloss', dark, ball(1, 32), { at: [0, 107, 8], size: [26, 10, 22], turn: [0.2, 0, 0] });
      break;
    }
    case 9: {
      const dark = '#35211f';
      m.add('paint', dark, shell(hairline(0.95, 2.2, 2.6), (a, t) => 0.16 + 0.2 * Math.sin(t * 2.4) + wave(a, 7, 0.03) * t, 1.06));
      m.add('paint', dark, lock([[-14, 108, 24], [6, 116, 24], [28, 104, 16]], 9, 0.6));
      for (const s of [-1, 1]) {
        m.add('paint', dark, ball(1, 20), { at: [s * 35, 62, 2], size: [12, 17, 17] });
        m.add('metal', '#ffd24a', ball(4.4, 14), { at: [s * 34, 61, 19] });
      }
      break;
    }
  }
}

/** Largura do corpo a cada altura. */
const SHAPE: Record<number, [number, number][]> = {
  7: [[0, 14], [22, 15], [23.5, 22], [24, 34], [27, 44], [24, 53], [10, 58], [0, 59]],
  9: [[0, 7], [30, 8], [31, 10], [26, 22], [20, 32], [19, 40], [18, 51], [9, 57], [0, 58]],
};
const COMMON: [number, number][] = [[0, 14], [21, 14.5], [23.5, 18], [22, 32], [20, 45], [17.5, 53], [9, 57.5], [0, 58]];
const THICK = 0.74;

/** Pintura de frente e costas lado a lado, projetada em linha reta sobre o corpo. */
function torsoGeometry(star: number): THREE.BufferGeometry {
  const g = lathe(SHAPE[star] ?? COMMON, 48).toNonIndexed();
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i += 3) {
    const back = p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2) < 0;
    for (let k = i; k < i + 3; k++) {
      const x = Math.max(0.004, Math.min(0.996, (p.getX(k) * (back ? -1 : 1) + 34) / 68));
      uv.setXY(k, x / 2 + (back ? 0.5 : 0), p.getY(k) / 68);
    }
  }
  g.scale(1, 1, THICK);
  g.computeVertexNormals();
  // O torno sem índice perde a suavidade: a normal vem da forma.
  const n = g.getAttribute('normal');
  const q = g.getAttribute('position');
  for (let i = 0; i < q.count; i++) {
    const v = new THREE.Vector3(q.getX(i), n.getY(i) * Math.hypot(q.getX(i), q.getZ(i) / THICK), q.getZ(i) / THICK / THICK).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const torsos = new Map<number, THREE.Texture>();
function torsoTexture(star: number) {
  let t = torsos.get(star);
  if (!t) {
    t = canvasTexture(1024, 512, (c) => {
      c.fillStyle = paletteOf(star).top;
      c.fillRect(0, 0, 1024, 512);
      for (const [i, look] of (['front', 'back'] as const).entries()) {
        c.save();
        c.beginPath();
        c.rect(i * 512, 0, 512, 512);
        c.clip();
        c.translate(i * 512 + 256, 512);
        c.scale(512 / 68, 512 / 68);
        paintTorso(c, star, look);
        c.restore();
      }
    });
    torsos.set(star, t);
  }
  return t;
}

const faces = new Map<string, THREE.Texture>();
function faceTexture(star: number, mood: Mood) {
  const key = `${star}/${mood}`;
  let t = faces.get(key);
  if (!t) {
    t = canvasTexture(512, 512, (c) => {
      c.scale(512 / 66, 512 / 66);
      c.translate(33, 113);
      paintFace(c, star, mood);
    });
    faces.set(key, t);
  }
  return t;
}
/** A frente da cabeça, um fio acima dela, só com a pintura. */
const faceGeometry = (() => {
  let g: THREE.BufferGeometry | null = null;
  return () => {
    if (g) return g;
    g = new THREE.SphereGeometry(1, 40, 32, Math.PI * 0.06, Math.PI * 0.88, 0.3, 2.45);
    g.rotateY(0);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i) * HEAD[0] * 1.022, p.getY(i) * HEAD[1] * 1.022, p.getZ(i) * HEAD[2] * 1.022];
      p.setXYZ(i, x, y + NECK, z);
      uv.setXY(i, (x + 33) / 66, (y + NECK - 47) / 66);
      const v = new THREE.Vector3(x / HEAD[0] ** 2, y / HEAD[1] ** 2, z / HEAD[2] ** 2).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  };
})();

export interface Act {
  mood: Mood;
  /** Fase do passo; `null` parado. */
  step: number | null;
  time: number;
  /** Quanto da passada já entrou, de 0 a 1. */
  gait?: number;
  /** Corpo: inclinação para a frente, para o lado na curva, e achatamento (negativo, agachado). */
  lean?: number;
  bank?: number;
  squash?: number;
  /** Deslizando sem andar: abre os braços. */
  surf?: number;
}

/** O jeito de andar de cada um. */
interface Gait { legs: number; arms: number; sway: number; twist: number; bob: number; lean: number }
const GAITS: Gait[] = [
  { legs: 0.95, arms: 0.4, sway: 0.03, twist: 0.3, bob: 1.6, lean: 0.04 },
  { legs: 0.85, arms: 0.7, sway: 0.05, twist: 0.2, bob: 5.5, lean: -0.08 },
  { legs: 0.8, arms: 0.65, sway: 0.11, twist: 0.12, bob: 3.2, lean: 0 },
  { legs: 0.8, arms: 0.6, sway: 0.15, twist: 0.32, bob: 3.6, lean: -0.03 },
  { legs: 0.9, arms: 1.1, sway: 0.08, twist: 0.2, bob: 6, lean: 0 },
  { legs: 0.7, arms: 0.35, sway: 0.05, twist: 0.1, bob: 2, lean: 0.13 },
  { legs: 1, arms: 1.35, sway: 0.09, twist: 0.24, bob: 5.5, lean: 0.06 },
  { legs: 0.7, arms: 0.85, sway: 0.13, twist: 0.24, bob: 3, lean: 0.02 },
  { legs: 0.9, arms: 0.95, sway: 0.07, twist: 0.34, bob: 4, lean: -0.05 },
  { legs: 0.8, arms: 0.9, sway: 0.1, twist: 0.22, bob: 5, lean: 0 },
];
const HIP = 20;
const blend = (a: number, b: number, k: number) => a + (b - a) * k;

export class Star3D {
  readonly root = new THREE.Group();
  readonly star: number;
  private head = new THREE.Group();
  private body = new THREE.Group();
  private arms: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private face: THREE.MeshStandardMaterial;
  private mats: { m: THREE.MeshStandardMaterial; color: THREE.Color; map: THREE.Texture | null }[] = [];
  private mood: Mood | '' = '';
  private burnt = false;
  private alpha = 1;

  constructor(star: number) {
    this.star = star;
    const pal = paletteOf(star);
    const big = star === 7;

    const skull = new Model().add('paint', pal.skin, ball(1, 40), { at: [0, NECK, 0], size: HEAD });
    if (big) skull.add('gloss', '#c98a5e', ball(1, 32), { at: [0, NECK + 1.2, -0.4], size: [32.6, 30.6, 29.6] });
    if (![0, 3, 5, 9].includes(star)) for (const s of [-1, 1]) skull.add('paint', pal.skin, ball(1, 16), { at: [s * 33, 76, 0], size: [5, 8, 5] });
    skull.add('paint', pal.skin, ball(1, 14), { at: [0, 73, 30.5], size: [4.6, 3.6, 3.6] });
    skull.add('paint', pal.skin, tube(9, 10), { at: [0, 53, 0] });
    hair(skull, star);
    this.head.add(skull.group());
    this.face = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const face = new THREE.Mesh(faceGeometry(), this.face);
    face.renderOrder = 1;
    this.head.add(face);

    const cloth = toon(new THREE.MeshStandardMaterial({ map: torsoTexture(star), roughness: star === 1 ? 0.25 : 0.55, metalness: star === 1 ? 0.3 : 0 }));
    const torso = new THREE.Mesh(torsoGeometry(star), cloth);
    torso.castShadow = torso.receiveShadow = true;
    this.body.add(torso, this.head);

    for (const side of [-1, 1]) {
      const reach = big ? 27 : 20;
      const arm = new THREE.Group();
      arm.position.set(side * (big ? 23 : 17.5), 48, 0);
      const glove = pal.gloves[side < 0 ? 0 : 1];
      const m = new Model()
        .add('paint', big ? pal.skin : pal.sleeve, ball(big ? 10 : 7.4, 18))
        .add('paint', big ? pal.skin : pal.sleeve, tube(big ? 7.6 : 6.2, reach, 18, big ? 9 : 7), { at: [0, -reach / 2, 0] })
        .add('paint', glove, ball(big ? 9 : 7.6, 18), { at: [0, -reach - 2, 0] });
      if (side > 0) this.prop(m, -reach - 2);
      arm.add(m.group());
      this.arms.push(arm);
      const leg = new THREE.Group();
      leg.position.set(side * 9, 20, 0);
      const l = new Model()
        .add('paint', pal.legs, tube(6.8, 16, 18, 8.4), { at: [0, -7, 0] })
        .add(star === 3 || star === 0 ? 'gloss' : 'paint', pal.shoes, ball(1, 20), { at: [0, -15.5, 3], size: [8.2, 5.4, 11.5] })
        .add('paint', '#2a2433', rounded(15, 2.6, 21, 1.2), { at: [0, -19, 3] });
      if (star === 0) l.add('paint', '#ffffff', tube(7.2, 5), { at: [0, -12, 0] });
      leg.add(l.group());
      this.legs.push(leg);
    }
    this.root.add(this.body, ...this.legs);
    this.body.add(...this.arms);
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && m !== this.face) this.mats.push({ m, color: m.color.clone(), map: m.map });
    });
    this.act({ mood: 'normal', step: null, time: 0 });
  }

  /** O que cada um leva na mão. */
  private prop(m: Model, y: number) {
    if (this.star === 1) {
      m.add('metal', '#dfe6f0', tube(1.7, 52, 12), { at: [0, y + 4, 9] });
      m.add('gloss', '#2a2438', ball(6, 18), { at: [0, y + 33, 9], size: [1, 1.25, 1] });
      m.add('metal', '#ffd24a', ring(5.6, 1), { at: [0, y + 29, 9], turn: [Math.PI / 2, 0, 0] });
    }
    if (this.star === 5) {
      const tri = new THREE.Shape([new THREE.Vector2(-13, -7), new THREE.Vector2(13, -7), new THREE.Vector2(0, 13)]);
      const slice = (d: number) => new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: true, bevelSize: 1, bevelThickness: 0.8, bevelSegments: 2 });
      m.add('paint', '#f6dfae', slice(3), { at: [0, y + 6, 7] }).add('paint', '#5fae3f', slice(1.2), { at: [0, y + 6, 11.6], size: 1.05 });
      m.add('paint', '#e65b43', slice(1.2), { at: [0, y + 6, 14], size: 1.02 }).add('paint', '#f6dfae', slice(3), { at: [0, y + 6, 16.6] });
    }
    if (this.star === 9) {
      m.add('gloss', '#ffcf3a', rounded(20, 18, 20, 2), { at: [2, y + 13, 8] });
      m.add('gloss', '#6b2fa0', rounded(4, 18.6, 20.6, 0.6), { at: [2, y + 13, 8] }).add('gloss', '#6b2fa0', rounded(20.6, 18.6, 4, 0.6), { at: [2, y + 13, 8] });
      for (const s of [-1, 1]) m.add('gloss', '#6b2fa0', ball(1, 14), { at: [2 + s * 5, y + 25, 8], size: [5.5, 3.6, 3], turn: [0, 0, s * 0.5] });
    }
    if (this.star === 0) m.add('gloss', '#ffffff', ball(1, 8), { at: [0, y, 0], size: 0.1 });
  }

  act({ mood, step, time, gait = step === null ? 0 : 1, lean = 0, bank = 0, squash = 0, surf = 0 }: Act) {
    // Olhos: pisca, e quem procura a saída olha para os lados.
    let look = mood;
    if (mood === 'normal') {
      if ((time * 0.31 + this.star * 0.37) % 1 < 0.04) look = 'blink';
      else if (glances(this.star)) {
        const g = Math.sin(time * 1.7);
        look = g > 0.35 ? 'right' : g < -0.35 ? 'left' : 'normal';
      }
    }
    if (look !== this.mood) {
      this.mood = look;
      this.face.map = faceTexture(this.star, look);
      this.face.needsUpdate = true;
    }
    if ((mood === 'burnt') !== this.burnt) {
      this.burnt = mood === 'burnt';
      for (const { m, color, map } of this.mats) {
        m.color.copy(this.burnt ? new THREE.Color('#241c2a') : color);
        m.vertexColors = !this.burnt && !map;
        m.map = this.burnt ? null : map;
        m.needsUpdate = true;
      }
    }
    const way = GAITS[this.star];
    const phase = step ?? 0;
    const walk = Math.sin(phase) * gait;
    // Pernas: balançam, e o pé que vem para a frente sai do chão.
    this.legs.forEach((l, i) => {
      const s = i ? -1 : 1;
      l.rotation.x = s * walk * way.legs;
      l.rotation.z = (i ? 1 : -1) * surf * -0.22;
      l.position.y = HIP + Math.max(0, -s * Math.cos(phase)) * 4.2 * gait;
    });
    // Tronco: sobe entre os passos, torce contra as pernas e gira no quadril, não nos pés.
    const pitch = lean + way.lean * gait;
    const roll = walk * way.sway + bank + Math.sin(time * 7) * 0.12 * surf;
    const breath = Math.sin(time * 2.6 + this.star) * 0.7 * (1 - gait);
    this.body.rotation.set(pitch, walk * way.twist, roll);
    this.body.position.set(Math.sin(roll) * HIP, breath + Math.abs(Math.cos(phase)) * way.bob * gait + HIP * (1 - Math.cos(pitch)), -Math.sin(pitch) * HIP);
    this.body.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);
    // A cabeça olha para onde vai e chega um pouco depois do corpo.
    const search = this.star === 8 && mood === 'normal' ? Math.sin(time * 1.7) * 0.4 * (1 - gait) : 0;
    this.head.rotation.set(-pitch * 0.6 + Math.sin(phase * 2 - 0.9) * 0.05 * gait, search - walk * way.twist * 0.8, (mood === 'dizzy' ? Math.sin(time * 9) * 0.14 : 0) - walk * way.sway * 0.8 - bank * 0.6);
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      if (mood === 'win') return void a.rotation.set(0, 0, s * (2.75 + Math.sin(time * 9 + i) * 0.16));
      const holds = i === 1 && [1, 5, 9].includes(this.star);
      const hang = this.star === 7 ? 0.38 : 0.34;
      // Parado, quem perdeu todo mundo abre os braços: cadê?
      const lost = this.star === 8;
      const rest = lost ? [-0.55, s * (0.95 + Math.sin(time * 1.7) * 0.12)] : [holds ? -0.5 : 0, s * (hang + Math.sin(time * 2.6 + this.star) * 0.03)];
      const move = [(holds ? -0.5 : 0) + s * walk * way.arms * (holds ? 0.3 : 1) - pitch * 0.5, s * (hang + 0.08)];
      a.rotation.set(blend(blend(rest[0], move[0], gait), 0, surf), 0, blend(blend(rest[1], move[1], gait), s * (1.35 + Math.sin(time * 7 + i * 2) * 0.2), surf));
    });
  }

  fade(alpha: number) {
    if (alpha === this.alpha) return;
    this.alpha = alpha;
    for (const { m } of this.mats) {
      m.opacity = alpha;
      if (m.transparent !== alpha < 1) {
        m.transparent = alpha < 1;
        m.needsUpdate = true;
      }
    }
    this.face.opacity = alpha;
  }
  dispose() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry !== faceGeometry()) mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
  }
}

/** Luz de ambiente e refletores que servem a qualquer cena com os bonecos. */
export function castLights(scene: THREE.Scene) {
  scene.add(new THREE.HemisphereLight('#fff3df', '#6a4a5a', 1.1));
  const key = new THREE.DirectionalLight('#fff0d8', 2.4);
  key.position.set(-60, 160, 140);
  const rim = new THREE.DirectionalLight('#8fd6ff', 1.6);
  rim.position.set(80, 90, -120);
  scene.add(key, rim);
}
