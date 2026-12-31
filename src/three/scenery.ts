import * as THREE from 'three';
import { ball, Crowd, dice, Model, ring, rounded, tube, type V3 } from './kit.ts';

/** O que há em volta do tablado: árvores, balões, barracas e a plateia, que pula e vibra com as explosões. */
export type Place3D = 'campo' | 'doces' | 'neon' | 'neve' | 'parque' | 'praia' | 'mina';

const PI2 = Math.PI / 2;
const puffs = (m: Model, color: string, light: string, list: [number, number, number, number][]) => {
  for (const [x, y, z, r] of list) m.add('paint', color, ball(r, 14), { at: [x, y, z] }).add('paint', light, ball(r * 0.72, 12), { at: [x - r * 0.24, y + r * 0.34, z + r * 0.24] });
  return m;
};
const tree = (leaf: string, light: string, trunk = '#a8643a') => puffs(new Model().add('paint', trunk, tube(0.2, 0.9, 10, 0.14), { at: [0, 0.45, 0] }), leaf, light,
  [[0, 1.45, 0, 0.72], [-0.5, 1.1, 0.12, 0.5], [0.52, 1.14, 0.08, 0.52], [0.08, 1.05, 0.42, 0.46]]);
const bush = (leaf: string, light: string, bloom: string) => {
  const m = puffs(new Model(), leaf, light, [[0, 0.24, 0, 0.36], [-0.36, 0.18, 0.05, 0.26], [0.36, 0.2, 0.02, 0.28]]);
  for (const [x, y, z] of [[-0.3, 0.4, 0.24], [0.06, 0.52, 0.3], [0.38, 0.4, 0.26], [-0.02, 0.28, 0.42]]) m.add('gloss', bloom, ball(0.075, 8), { at: [x, y, z] });
  return m;
};
const pine = () => {
  const m = new Model().add('paint', '#8a5636', tube(0.16, 0.5, 8), { at: [0, 0.25, 0] });
  for (const [y, r, h] of [[0.85, 0.8, 0.95], [1.4, 0.62, 0.85], [1.9, 0.42, 0.75]]) {
    m.add('paint', '#1fb08a', new THREE.ConeGeometry(r, h, 14), { at: [0, y, 0] }).add('paint', '#ffffff', new THREE.ConeGeometry(r * 0.62, h * 0.55, 14), { at: [0, y + h * 0.24, 0.02] });
  }
  return m;
};
const snowman = () => new Model()
  .add('paint', '#ffffff', ball(0.46, 16), { at: [0, 0.4, 0] }).add('paint', '#ffffff', ball(0.33, 16), { at: [0, 1, 0] })
  .add('gloss', '#ff8a2a', new THREE.ConeGeometry(0.07, 0.34, 8), { at: [0, 1, 0.42], turn: [PI2, 0, 0] })
  .add('paint', '#ff4f8b', ring(0.27, 0.09, Math.PI * 2, 18), { at: [0, 0.76, 0], turn: [PI2, 0, 0] })
  .many('gloss', '#232057', ball(0.05, 8), ([[-0.12, 1.1, 0.29], [0.12, 1.1, 0.29], [0, 0.5, 0.45], [0, 0.3, 0.45]] as V3[]).map((at) => ({ at })));
const lolly = (a: string, b: string) => {
  const m = new Model().add('paint', '#ffffff', tube(0.07, 1.5, 8), { at: [0, 0.75, 0] }).add('gloss', a, tube(0.62, 0.2, 28), { at: [0, 1.9, 0], turn: [PI2 - 0.3, 0, 0] });
  for (const r of [0.48, 0.3, 0.12]) m.add('gloss', b, ring(r, 0.06, Math.PI * 2, 24), { at: [0, 1.93, 0.1], turn: [-0.3, 0, 0] });
  return m;
};
const cupcake = () => {
  const m = new Model().add('paint', '#ffb14a', tube(0.42, 0.55, 18, 0.58), { at: [0, 0.28, 0] });
  m.add('gloss', '#ff8cc6', ball(0.64, 18), { at: [0, 0.66, 0], size: [1, 0.55, 1] }).add('gloss', '#ffa9d6', ball(0.45, 16), { at: [0, 0.96, 0], size: [1, 0.6, 1] }).add('gloss', '#ffc4e4', ball(0.26, 14), { at: [0, 1.2, 0] });
  return m.add('gloss', '#ff3b54', ball(0.14, 12), { at: [0, 1.48, 0] });
};
const palm = () => {
  const m = new Model();
  for (let i = 0; i < 6; i++) m.add('paint', i % 2 ? '#c98a4e' : '#b87840', tube(0.19 - i * 0.012, 0.42, 10, 0.16 - i * 0.012), { at: [i * i * 0.022, 0.2 + i * 0.36, 0], turn: [0, 0, -0.045 * i] });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    m.add('paint', i % 2 ? '#2fc46a' : '#4be07f', ball(1, 12), { at: [0.62 + Math.cos(a) * 0.62, 2.22, Math.sin(a) * 0.62], size: [0.72, 0.08, 0.24], turn: [0, -a, -0.3] });
  }
  return m.many('gloss', '#8a5230', ball(0.13, 10), ([[0.5, 2.12, 0.14], [0.76, 2.1, 0.1], [0.62, 2.1, -0.12]] as V3[]).map((at) => ({ at })));
};
const parasol = (a: string, b: string) => {
  const m = new Model().add('paint', '#ffffff', tube(0.05, 1.7, 8), { at: [0, 0.85, 0] });
  for (let i = 0; i < 8; i++) m.add('paint', i % 2 ? a : b, new THREE.ConeGeometry(1.05, 0.5, 6, 1, false, (i * Math.PI) / 4, Math.PI / 4), { at: [0, 1.75, 0] });
  return m.add('gloss', '#ffd23a', ball(0.1, 10), { at: [0, 2.03, 0] });
};
const tent = (a: string, b: string) => {
  const m = new Model();
  for (let i = 0; i < 12; i++) {
    const t: [number, number] = [(i * Math.PI) / 6, Math.PI / 6];
    m.add('paint', i % 2 ? a : b, new THREE.CylinderGeometry(1.05, 1.05, 0.95, 3, 1, true, ...t), { at: [0, 0.47, 0] }).add('paint', i % 2 ? a : b, new THREE.ConeGeometry(1.28, 1, 3, 1, false, ...t), { at: [0, 1.42, 0] });
  }
  return m.add('gloss', '#ffd23a', ball(0.13, 12), { at: [0, 1.98, 0] });
};
const beachBall = () => {
  const m = new Model();
  ['#ff4f6b', '#ffffff', '#ffd23a', '#ffffff', '#2fb4ff', '#ffffff'].forEach((k, i) => m.add('gloss', k, new THREE.SphereGeometry(0.42, 6, 12, (i * Math.PI) / 3, Math.PI / 3), { at: [0, 0.4, 0], turn: [0.5, 0, 0.3] }));
  return m;
};
const tower = () => {
  const m = new Model();
  for (const [y, k, c] of [[0.45, '#ff3fa4', '#23f0e0'], [1.3, '#7a4dff', '#ffe14a']] as const) {
    m.add('gloss', k, rounded(1.1, 0.82, 0.9, 0.16, 3), { at: [0, y, 0] }).add('glow', c, ring(0.27, 0.05, Math.PI * 2, 24), { at: [0, y, 0.46] }).add('paint', '#1d1450', ball(0.2, 14), { at: [0, y, 0.44], size: [1, 1, 0.35] });
  }
  return m;
};
const star = (color: string) => {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) s[k ? 'lineTo' : 'moveTo'](Math.cos((k * Math.PI) / 5 + PI2) * (k % 2 ? 0.27 : 0.6), Math.sin((k * Math.PI) / 5 + PI2) * (k % 2 ? 0.27 : 0.6));
  return new Model().add('glow', color, new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), { turn: [-0.7, 0, 0], at: [0, 0.9, 0] });
};
const balloon = (color: string) => new Model()
  .add('gloss', color, ball(0.42, 18), { at: [0, 0, 0], size: [1, 1.18, 1] }).add('gloss', color, new THREE.ConeGeometry(0.09, 0.12, 8), { at: [0, -0.54, 0] })
  .add('gloss', '#ffffff', ball(0.1, 8), { at: [-0.16, 0.2, 0.31], size: [1, 1.5, 0.5] }).add('paint', '#ffffff', tube(0.012, 1.5, 4), { at: [0, -1.3, 0] });
const cloud = () => puffs(new Model(), '#ffffff', '#ffffff', [[0, 0, 0, 0.8], [-0.85, -0.16, 0, 0.55], [0.85, -0.12, 0, 0.6], [0.35, 0.36, -0.1, 0.55], [-1.35, -0.3, 0, 0.32], [1.4, -0.3, 0, 0.34]]);
/** Um fã: corpo de jujuba, olhos arregalados e pulseira de luz. */
const fan = (body: string, light: string) => {
  const m = new Model().add('gloss', body, ball(0.34, 14), { at: [0, 0.44, 0], size: [1, 1.28, 0.95] }).add('paint', light, ball(0.24, 12), { at: [0, 0.34, 0.13], size: [1, 1.1, 0.9] });
  for (const s of [-1, 1]) {
    m.add('gloss', '#ffffff', ball(0.105, 10), { at: [s * 0.12, 0.62, 0.27], size: [1, 1.2, 0.6] }).add('gloss', '#232057', ball(0.055, 8), { at: [s * 0.11, 0.63, 0.335], size: [1, 1.2, 0.5] });
    m.add('gloss', body, ball(0.1, 8), { at: [s * 0.36, 0.66, 0.05], size: [0.75, 1.6, 0.75], turn: [0, 0, -s * 0.5] }).add('paint', '#232057', ball(0.1, 8), { at: [s * 0.14, 0.03, 0.05], size: [1, 0.5, 1.3] });
  }
  return m.add('paint', '#232057', ball(0.08, 8), { at: [0, 0.46, 0.35], size: [1.1, 0.8, 0.3] });
};

const rock = (color: string, light: string) => {
  const m = new Model();
  for (const [x, y, z, r, k] of [[0, 0.5, 0, 0.85, color], [-0.7, 0.28, 0.2, 0.52, light], [0.68, 0.3, 0.15, 0.56, light], [0.1, 1.05, -0.1, 0.5, light]] as const) m.add('paint', k, new THREE.IcosahedronGeometry(r, 1), { at: [x, y, z], turn: [r * 3, r * 5, 0] });
  return m;
};
const crystals = (color: string, light: string) => {
  const m = new Model().add('paint', '#5b62b8', new THREE.IcosahedronGeometry(0.5, 1), { at: [0, 0.05, 0], size: [1.3, 0.6, 1] });
  for (const [x, z, h, a] of [[0, 0, 1.5, 0], [-0.32, 0.1, 1, 0.35], [0.34, 0.08, 1.1, -0.32], [0.1, 0.3, 0.75, -0.1]]) {
    m.add('gloss', color, tube(0.2, h, 6, 0.24), { at: [x + a * -h * 0.5, h / 2, z], turn: [0, 0, a] }).add('gloss', light, new THREE.ConeGeometry(0.24, 0.34, 6), { at: [x - Math.sin(a) * h * 1.13, Math.cos(a) * h * 0.5 + h / 2 + 0.17, z], turn: [0, 0, a] });
  }
  return m;
};
const mushroom = (cap: string) => {
  const m = new Model().add('paint', '#fff0dc', tube(0.2, 0.7, 12, 0.15), { at: [0, 0.35, 0] }).add('gloss', cap, new THREE.SphereGeometry(0.6, 20, 10, 0, Math.PI * 2, 0, PI2), { at: [0, 0.62, 0], size: [1, 0.85, 1] });
  return m.many('paint', '#ffffff', ball(0.11, 10), ([[0, 1.1, 0.12], [-0.34, 0.9, 0.24], [0.32, 0.92, 0.26], [0.02, 0.86, 0.47]] as V3[]).map((at) => ({ at, size: [1, 0.6, 1] as V3 })));
};
const gold = () => {
  const m = new Model();
  for (const [x, y, z, r] of [[0, 0.2, 0, 0.3], [-0.34, 0.14, 0.1, 0.22], [0.33, 0.15, 0.08, 0.24], [0.05, 0.42, 0, 0.2], [0.1, 0.13, 0.32, 0.18]]) m.add('gloss', y > 0.3 ? '#fff08a' : '#ffc21f', new THREE.IcosahedronGeometry(r, 0), { at: [x, y, z], turn: [x * 9, y * 9, 0] });
  return m;
};

interface Kind { model: Model; n: number; size: [number, number]; /** Raio que ocupa. */ room: number; low?: boolean }
const PLACES: Record<Place3D, () => Kind[]> = {
  campo: () => [
    { model: tree('#35c65a', '#7dea6a'), n: 9, size: [1, 1.5], room: 1.5 }, { model: tree('#ff9f3a', '#ffd06a'), n: 3, size: [0.9, 1.2], room: 1.4 },
    { model: tent('#ff4f6b', '#fff5e8'), n: 2, size: [1.1, 1.2], room: 1.8 }, { model: bush('#2fb552', '#6fe06a', '#ff6fb5'), n: 12, size: [0.8, 1.2], room: 0.8, low: true }, { model: bush('#3fc865', '#8aec7a', '#ffe14a'), n: 10, size: [0.7, 1.1], room: 0.8, low: true }],
  doces: () => [
    { model: lolly('#ff5fa8', '#ffffff'), n: 5, size: [0.9, 1.3], room: 1.2 }, { model: lolly('#25cfc4', '#fff6c8'), n: 4, size: [0.9, 1.3], room: 1.2 }, { model: cupcake(), n: 6, size: [0.9, 1.3], room: 1.1 },
    { model: tree('#ff9bd2', '#ffd0ea', '#ffffff'), n: 6, size: [0.9, 1.4], room: 1.4 }, { model: bush('#b98cff', '#d9beff', '#ffe14a'), n: 14, size: [0.7, 1.1], room: 0.8, low: true }],
  neon: () => [
    { model: tower(), n: 7, size: [1, 1.35], room: 1.4 }, { model: star('#ffe14a'), n: 5, size: [0.8, 1.2], room: 1.1 }, { model: star('#23f0e0'), n: 5, size: [0.7, 1], room: 1.1 },
    { model: tree('#8a4dff', '#c08aff', '#3a2a9a'), n: 6, size: [0.9, 1.3], room: 1.4 }, { model: bush('#ff3fa4', '#ff8acb', '#23f0e0'), n: 12, size: [0.7, 1.1], room: 0.8, low: true }],
  neve: () => [
    { model: pine(), n: 14, size: [0.9, 1.4], room: 1.3 }, { model: snowman(), n: 4, size: [0.9, 1.2], room: 1 },
    { model: puffs(new Model(), '#ffffff', '#ffffff', [[0, 0.1, 0, 0.5], [0.45, 0.05, 0.1, 0.36], [-0.45, 0.04, 0, 0.34]]), n: 14, size: [0.7, 1.3], room: 0.9, low: true }],
  parque: () => [
    { model: tent('#ff4f6b', '#fff5e8'), n: 3, size: [1.1, 1.3], room: 1.9 }, { model: tent('#2f9dff', '#fff5e8'), n: 2, size: [1, 1.2], room: 1.8 }, { model: parasol('#ffb62e', '#fff5e8'), n: 5, size: [0.9, 1.1], room: 1.3 },
    { model: tree('#25c0a0', '#7aeac4'), n: 6, size: [0.9, 1.3], room: 1.4 }, { model: bush('#2fb58a', '#6fe0b0', '#ff7a4d'), n: 14, size: [0.7, 1.1], room: 0.8, low: true }],
  praia: () => [
    { model: palm(), n: 9, size: [1, 1.4], room: 1.5 }, { model: parasol('#ff4f6b', '#ffffff'), n: 4, size: [0.9, 1.1], room: 1.4 }, { model: parasol('#2fb4ff', '#fff3a8'), n: 3, size: [0.9, 1.1], room: 1.4 },
    { model: beachBall(), n: 5, size: [0.8, 1.2], room: 0.8, low: true }, { model: bush('#45cc74', '#8aeca0', '#ff6fb5'), n: 8, size: [0.7, 1], room: 0.8, low: true }],
  mina: () => [
    { model: rock('#5b62b8', '#7480d8'), n: 8, size: [1, 1.5], room: 1.5 }, { model: crystals('#ff6fc4', '#ffc4ea'), n: 5, size: [0.9, 1.4], room: 1.1 }, { model: crystals('#2fe0e8', '#c4fbff'), n: 5, size: [0.9, 1.4], room: 1.1 },
    { model: mushroom('#ff5a5f'), n: 5, size: [0.8, 1.3], room: 1 }, { model: gold(), n: 9, size: [0.8, 1.2], room: 0.7, low: true }, { model: rock('#6a74cc', '#8a96ea'), n: 6, size: [0.35, 0.5], room: 0.7, low: true }],
};
const FANS: [string, string][] = [['#ff5f7e', '#ffc1cc'], ['#33b8ff', '#bfe8ff'], ['#ffc42e', '#fff0b8'], ['#5fd84f', '#d3f7c4'], ['#b57aff', '#e6d2ff']];

export class Scenery {
  readonly root = new THREE.Group();
  private crowds: Crowd[] = [];
  private fans: { crowd: Crowd; spots: { x: number; z: number; turn: number; beat: number }[] }[] = [];
  private balloons: { crowd: Crowd; spots: V3[] }[] = [];
  private clouds: { crowd: Crowd; spots: [number, number, number, number][] } | null = null;
  private joy = 0;

  /** `hall` é a entrada, vista de frente e com horizonte; sem ele, em volta do tablado, vista de cima. */
  constructor(place: Place3D, hall = false) {
    const rnd = dice(place.length * 977 + place.charCodeAt(0) + (hall ? 5 : 0));
    const taken: [number, number, number][] = [];
    const spot = (room: number, low: boolean): [number, number] | null => {
      for (let tries = 0; tries < 60; tries++) {
        let x: number;
        let z: number;
        if (hall) {
          x = (rnd() - 0.5) * 34;
          z = -4.5 - rnd() * 13;
        } else if (rnd() < 0.76) {
          x = (rnd() < 0.5 ? -1 : 1) * ((low ? 9.8 : 12.8) + rnd() * 7);
          z = -11 + rnd() * 20;
        } else {
          x = (rnd() - 0.5) * 24;
          z = low && rnd() < 0.5 ? 8.1 + rnd() * 2 : -9.8 - rnd() * 4;
        }
        // A fila da plateia fica livre.
        if (!hall && Math.abs(x) < 12.4 + room && Math.abs(x) > 9.4 && Math.abs(z) < 7) continue;
        if (taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < (r + room) * 0.75)) continue;
        taken.push([x, z, room]);
        return [x, z];
      }
      return null;
    };
    for (const k of PLACES[place]()) {
      const crowd = this.crowd(k.model, k.n);
      crowd.begin();
      for (let i = 0; i < k.n; i++) {
        const at = spot(k.room, k.low === true);
        const s = k.size[0] + rnd() * (k.size[1] - k.size[0]);
        if (at) crowd.put(at[0], 0, at[1], s * (hall ? 1.25 : 1), s * (hall ? 1.25 : 1), s * (hall ? 1.25 : 1), (rnd() - 0.5) * 0.9);
      }
      crowd.end();
    }
    FANS.forEach(([a, b], c) => {
      const spots = [];
      for (let i = 0; i < (hall ? 5 : 11); i++) {
        const n = i * 5 + c;
        if (hall) spots.push({ x: (n < 12 ? -1 : 1) * (7.4 + (n % 12) * 0.62), z: -0.6 - (n % 3) * 1.1, turn: (n < 12 ? 1 : -1) * 0.5, beat: rnd() * 6 });
        else {
          const s = n % 2 ? -1 : 1;
          const row = Math.floor(n / 2) % 2;
          spots.push({ x: s * (10.35 + row * 1.05 + rnd() * 0.15), z: -6.1 + Math.floor(n / 4) * 0.92 + row * 0.42, turn: -s * (0.75 + rnd() * 0.3), beat: rnd() * 6 });
        }
      }
      this.fans.push({ crowd: this.crowd(fan(a, b), spots.length), spots });
    });
    ['#ff4f6b', '#ffc42e', '#33b8ff', '#5fd84f'].forEach((color, c) => {
      const spots: V3[] = [];
      for (const [x, z] of hall ? [[-8.5, -3.4], [8.8, -3.2], [-12.5, -6], [12.2, -6.4]] : [[-10.6, -8.2], [10.6, -8.2], [-12.9, 6.6], [12.9, 6.6]]) spots.push([x + Math.cos(c * 1.57) * 0.55, (hall ? 3.2 : 2.3) + (c % 2) * 0.45, z + Math.sin(c * 1.57) * 0.4]);
      this.balloons.push({ crowd: this.crowd(balloon(color), spots.length), spots });
    });
    if (hall) {
      const spots: [number, number, number, number][] = [];
      for (let i = 0; i < 9; i++) spots.push([(i - 4) * 6.4 + rnd() * 3, 6 + rnd() * 6, -20 - rnd() * 8, 1.1 + rnd() * 1.1]);
      this.clouds = { crowd: this.crowd(cloud(), 9), spots };
      const hill = (x: number, z: number, r: number, color: string) => {
        const h = new THREE.Mesh(ball(r, 40), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
        h.position.set(x, -r * 0.62, z);
        h.scale.set(1.5, 1, 0.8);
        this.root.add(h);
      };
      for (const [x, z, r, c] of [[-20, -26, 10, '#58cf6a'], [2, -32, 13, '#74dd72'], [24, -27, 11, '#4cc468'], [-38, -34, 14, '#8ae67e'], [42, -34, 14, '#8ae67e']] as const) hill(x, z, r, c);
    }
    this.update(0, 0);
  }
  private crowd(model: Model, n: number) {
    const c = new Crowd(model, n, true);
    this.crowds.push(c);
    this.root.add(c.root);
    return c;
  }
  cheer(k: number) {
    this.joy = Math.min(1, this.joy + k);
  }
  update(t: number, dt: number) {
    this.joy *= Math.exp(-dt * 1.1);
    const [high, fast] = [0.1 + this.joy * 0.55, 5];
    for (const { crowd, spots } of this.fans) {
      crowd.begin();
      for (const p of spots) {
        const k = Math.abs(Math.sin(t * fast + p.beat));
        // Achata ao tocar o chão, estica no ar.
        const s = 0.9 + k * 0.14;
        crowd.put(p.x, k * high, p.z, 1.12 * (2 - s) ** 0.6, 1.12 * s, 1.12, p.turn + Math.sin(t * 1.3 + p.beat) * 0.14);
      }
      crowd.end();
    }
    this.balloons.forEach(({ crowd, spots }, i) => {
      crowd.begin();
      spots.forEach(([x, y, z], k) => crowd.put(x + Math.sin(t * 0.8 + i + k) * 0.14, y + Math.sin(t * 1.1 + i * 2 + k) * 0.12, z, 1, 1, 1, 0, Math.sin(t * 0.7 + i) * 0.08));
      crowd.end();
    });
    if (this.clouds) {
      const { crowd, spots } = this.clouds;
      crowd.begin();
      for (const [x, y, z, s] of spots) crowd.put(((x + t * 0.25 + 34) % 68) - 34, y, z, s);
      crowd.end();
    }
  }
  dispose() {
    this.crowds.forEach((c) => c.dispose());
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.root.removeFromParent();
  }
}
