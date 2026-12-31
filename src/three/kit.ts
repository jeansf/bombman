import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Peças para modelar em código: cada uma vira cor nos vértices, e tudo se junta num desenho só. */
export type V3 = [number, number, number];
export interface Place { at?: V3; turn?: V3; size?: V3 | number }

/** Peça miúda não precisa de canto liso: em `Math.min(w, h, d)` pequeno, um segmento basta. */
export const rounded = (w: number, h: number, d: number, r = 0.05, seg = 2) => new RoundedBoxGeometry(w, h, d, Math.min(w, h, d) < 0.1 ? 1 : seg, Math.min(r, w / 2, h / 2, d / 2));
export const tube = (r: number, h: number, seg = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, seg);
export const ball = (r: number, seg = 24) => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.66));
export const ring = (r: number, t: number, arc = Math.PI * 2, seg = 28) => new THREE.TorusGeometry(r, t, t < 0.03 ? 5 : 8, seg, arc);
export const lathe = (points: [number, number][], seg = 32) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);

export function placed<G extends THREE.BufferGeometry>(geo: G, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place): G {
  const s: V3 = typeof size === 'number' ? [size, size, size] : size;
  geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...s)));
  return geo;
}

/** Acabamento de desenho animado: a borda acende com a própria cor, e as cores ficam mais cheias. */
export function toon<M extends THREE.MeshStandardMaterial>(m: M): M {
  m.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
    float edge = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);
    outgoingLight += (diffuseColor.rgb * .75 + vec3(.05, .08, .12)) * edge;
    outgoingLight = max(vec3(0.), mix(vec3(dot(outgoingLight, vec3(.3, .59, .11))), outgoingLight, 1.16));
    #include <opaque_fragment>`));
  m.customProgramCacheKey = () => 'toon';
  return m;
}
export const MATERIAL = {
  paint: () => toon(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 })),
  gloss: () => toon(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.02 })),
  metal: () => toon(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.6 })),
  glow: () => new THREE.MeshBasicMaterial({ vertexColors: true }),
};
export type Finish = keyof typeof MATERIAL;

/** Um modelo: uma malha por acabamento. */
export class Model {
  private parts: Partial<Record<Finish, THREE.BufferGeometry[]>> = {};

  add(finish: Finish, color: string, geo: THREE.BufferGeometry, place: Place = {}) {
    const g = placed(geo.index ? geo.toNonIndexed() : geo.clone(), place);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const c = new THREE.Color(color);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (this.parts[finish] ??= []).push(g);
    return this;
  }
  /** Repete a mesma peça em vários lugares. */
  many(finish: Finish, color: string, geo: THREE.BufferGeometry, spots: Place[]) {
    for (const p of spots) this.add(finish, color, geo, p);
    return this;
  }
  build(): [Finish, THREE.BufferGeometry][] {
    return (Object.entries(this.parts) as [Finish, THREE.BufferGeometry[]][]).map(([f, list]) => [f, mergeVertices(mergeGeometries(list)!, 1e-4)]);
  }
  group(cast = true): THREE.Group {
    const g = new THREE.Group();
    for (const [f, geo] of this.build()) {
      const m = new THREE.Mesh(geo, MATERIAL[f]());
      m.castShadow = cast && f !== 'glow';
      m.receiveShadow = f !== 'glow';
      g.add(m);
    }
    return g;
  }
}

/** Tira o que a câmera, sempre de cima e de frente, nunca vê. */
function front(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const [p, index] = [geo.getAttribute('position'), geo.index!];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    a.fromBufferAttribute(p, t[0]);
    b.fromBufferAttribute(p, t[1]).sub(a);
    c.fromBufferAttribute(p, t[2]).sub(a);
    b.cross(c).normalize();
    if (b.y > -0.6 && b.z > -0.75) keep.push(...t);
  }
  geo.setIndex(keep);
  return geo;
}

/** Sombra de contato: a cor escurece um pouco perto do chão. */
function ground(geo: THREE.BufferGeometry) {
  const [p, c] = [geo.getAttribute('position'), geo.getAttribute('color')];
  for (let i = 0; i < p.count; i++) {
    const k = 0.62 + 0.38 * THREE.MathUtils.smoothstep(p.getY(i), -0.05, 0.5);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * (k + 1) * 0.5);
  }
}

/** Muitas cópias do mesmo modelo num desenho só. A sombra vem de uma caixa simples do mesmo tamanho. */
export class Crowd {
  readonly root = new THREE.Group();
  private meshes: THREE.InstancedMesh[];
  private n = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();

  /** `round`: cada peça faz a própria sombra, para o que não é caixa. */
  constructor(model: Model, max: number, round = false) {
    const size = new THREE.Box3();
    this.meshes = model.build().map(([f, geo]) => {
      geo.computeBoundingBox();
      size.union(geo.boundingBox!);
      if (f !== 'glow') ground(geo);
      const mesh = new THREE.InstancedMesh(round ? geo : front(geo), MATERIAL[f](), max);
      mesh.castShadow = round && f !== 'glow';
      mesh.receiveShadow = f !== 'glow';
      mesh.frustumCulled = false;
      mesh.count = 0;
      return mesh;
    });
    this.root.add(...this.meshes);
    if (round) return;
    const [d, at] = [size.getSize(new THREE.Vector3()), size.getCenter(new THREE.Vector3())];
    const cast = new THREE.InstancedMesh(new THREE.BoxGeometry(d.x * 0.95, d.y * 0.97, d.z * 0.95).translate(at.x, at.y, at.z), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), max);
    cast.castShadow = true;
    cast.frustumCulled = false;
    cast.count = 0;
    this.meshes.push(cast);
    this.root.add(cast);
  }
  begin() {
    this.n = 0;
  }
  put(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, turn = 0, tilt = 0) {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(tilt, turn, 0)), this.s.set(sx, sy, sz));
    for (const mesh of this.meshes) mesh.setMatrixAt(this.n, this.m);
    this.n++;
  }
  end() {
    for (const mesh of this.meshes) {
      mesh.count = this.n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    for (const m of this.meshes) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
      m.dispose();
    }
    this.root.removeFromParent();
  }
}

// ---- texturas pintadas na hora ----

export function canvasTexture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, color = true): THREE.CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  paint(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Acaso sempre igual, para o palco não mudar de cara a cada vez. */
export function dice(seed: number) {
  let x = seed | 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}
/** Tábuas com veio, juntas e um pouco de desgaste. */
export function planks(c: CanvasRenderingContext2D, w: number, h: number, base: string, wide: number, seed = 7) {
  const rnd = dice(seed);
  const col = new THREE.Color(base);
  const hsl = { h: 0, s: 0, l: 0 };
  col.getHSL(hsl, THREE.SRGBColorSpace);
  const tone = (l: number, a = 1) => `hsla(${hsl.h * 360} ${hsl.s * 100}% ${Math.max(0, Math.min(1, hsl.l + l)) * 100}% / ${a})`;
  for (let y = 0; y < h; y += wide) {
    let x = -rnd() * wide * 5;
    while (x < w) {
      const len = wide * (4 + rnd() * 4);
      c.fillStyle = tone((rnd() - 0.5) * 0.09);
      c.fillRect(x, y, len, wide);
      for (let k = 0; k < 7; k++) {
        c.strokeStyle = tone(-0.1 - rnd() * 0.05, 0.16 + rnd() * 0.2);
        c.lineWidth = 0.6 + rnd() * 1.6;
        const gy = y + rnd() * wide;
        c.beginPath();
        c.moveTo(x, gy);
        c.bezierCurveTo(x + len * 0.3, gy + (rnd() - 0.5) * wide * 0.3, x + len * 0.6, gy + (rnd() - 0.5) * wide * 0.3, x + len, gy);
        c.stroke();
      }
      c.fillStyle = tone(-0.24, 0.75);
      c.fillRect(x + len - 1.5, y, 2, wide);
      for (const gy of [0.25, 0.75]) {
        c.beginPath();
        c.arc(x + 7, y + wide * gy, 1.6, 0, 7);
        c.fill();
      }
      x += len;
    }
    c.fillStyle = tone(-0.26, 0.8);
    c.fillRect(0, y - 1, w, 2);
    c.fillStyle = tone(0.12, 0.35);
    c.fillRect(0, y + 1, w, 1.4);
  }
}
/** Brilho redondo e macio, para somar por cima. */
export const softDot = () => canvasTexture(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
