import * as THREE from 'three';
import { CELLS, W } from '../engine.ts';
import { rounded, softDot } from './kit.ts';

export const X = (cell: number) => (cell % W) - 8;
export const Z = (cell: number) => Math.floor(cell / W) - 6;

/** Partículas redondas e macias: brasas que somam luz, e fumaça. */
class Sprites {
  readonly points: THREE.Points;
  private max: number;
  private geo = new THREE.BufferGeometry();
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private live: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; r: number; g: number; b: number; drag: number; pull: number }[] = [];
  private mat: THREE.ShaderMaterial;

  constructor(max: number, add: boolean) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('tint', new THREE.BufferAttribute(this.col, 4));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { scale: { value: 500 } },
      vertexShader: `attribute vec4 tint; attribute float size; uniform float scale; varying vec4 vTint;
        void main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = size * scale / -p.z; }`,
      fragmentShader: `varying vec4 vTint; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., ${add ? '.0' : '.2'}, d); gl_FragColor = vec4(vTint.rgb, vTint.a * a * ${add ? 'a' : '1.'});
        #include <colorspace_fragment>
      }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = add ? 6 : 5;
  }
  scale(v: number) {
    this.mat.uniforms.scale.value = v;
  }
  add(x: number, y: number, z: number, v: [number, number, number], color: THREE.Color, size: number, life: number, o: { grow?: number; drag?: number; pull?: number } = {}) {
    if (this.live.length >= this.max) return;
    this.live.push({ x, y, z, vx: v[0], vy: v[1], vz: v[2], life, max: life, size, grow: o.grow ?? 0, r: color.r, g: color.g, b: color.b, drag: o.drag ?? 1.5, pull: o.pull ?? 0 });
  }
  step(dt: number, alpha: number) {
    this.live = this.live.filter((p) => (p.life -= dt) > 0);
    this.live.forEach((p, i) => {
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - p.pull * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;
      const k = p.life / p.max;
      this.pos.set([p.x, p.y, p.z], i * 3);
      this.col.set([p.r, p.g, p.b, alpha * Math.min(1, k * 2)], i * 4);
      this.size[i] = p.size + p.grow * (1 - k);
    });
    this.geo.setDrawRange(0, this.live.length);
    for (const name of ['position', 'tint', 'size']) this.geo.getAttribute(name).needsUpdate = true;
  }
  clear() {
    this.live = [];
  }
}

interface Chip { p: THREE.Vector3; v: THREE.Vector3; e: THREE.Euler; w: number; life: number; size: number; flat: boolean }
/** Cacos de caixa e papel picado, com peso. */
class Chips {
  readonly mesh: THREE.InstancedMesh;
  private live: Chip[] = [];
  private tint: THREE.Color[] = [];
  private o = new THREE.Object3D();
  constructor(max: number) {
    this.mesh = new THREE.InstancedMesh(rounded(1, 1, 1, 0.12, 1), new THREE.MeshStandardMaterial({ roughness: 0.55 }), max);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }
  add(x: number, y: number, z: number, color: string, power: number, flat: boolean) {
    if (this.live.length >= this.mesh.instanceMatrix.count) return;
    const a = Math.random() * Math.PI * 2;
    const s = power * (0.4 + Math.random());
    this.live.push({ p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(Math.cos(a) * s, power * (1 + Math.random() * 1.2), Math.sin(a) * s), e: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: 4 + Math.random() * 10, life: flat ? 1.6 + Math.random() : 0.7 + Math.random() * 0.5, size: flat ? 0.1 + Math.random() * 0.07 : 0.1 + Math.random() * 0.16, flat });
    this.tint.push(new THREE.Color(color));
  }
  step(dt: number) {
    const keep = this.live.map((c) => (c.life -= dt) > 0);
    this.tint = this.tint.filter((_, i) => keep[i]);
    this.live = this.live.filter((_, i) => keep[i]);
    this.live.forEach((c, i) => {
      c.v.y -= (c.flat ? 5 : 15) * dt;
      if (c.flat) c.v.multiplyScalar(Math.exp(-1.6 * dt));
      c.p.addScaledVector(c.v, dt);
      if (c.p.y < 0.08) {
        c.p.y = 0.08;
        c.v.set(c.v.x * 0.5, Math.abs(c.v.y) * 0.3, c.v.z * 0.5);
        c.w *= 0.6;
      }
      c.e.x += c.w * dt;
      c.e.z += c.w * 0.7 * dt;
      this.o.position.copy(c.p);
      this.o.rotation.copy(c.e);
      const s = c.size * Math.min(1, c.life * 4);
      this.o.scale.set(s, c.flat ? s * 0.12 : s * 0.6, c.flat ? s * 0.6 : s);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
      this.mesh.setColorAt(i, this.tint[i]);
    });
    this.mesh.count = this.live.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  clear() {
    this.live = [];
    this.tint = [];
  }
}

/** Fogo: faixas que ardem com ruído, do centro até onde a explosão chega. */
class Fire {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh;
  private data: THREE.InstancedBufferAttribute;
  private mat: THREE.ShaderMaterial;
  private n = 0;
  private o = new THREE.Object3D();
  constructor() {
    const max = CELLS * 5;
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    geo.setAttribute('info', this.data);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { time: { value: 0 } },
      vertexShader: `attribute vec2 info; varying vec2 vInfo; varying vec2 vUv; varying vec3 vPos;
        void main() { vInfo = info; vUv = uv; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float time; varying vec2 vInfo; varying vec2 vUv; varying vec3 vPos;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 q = vPos.xz;
          float n = noise(q * 3.2 + vec2(time * 3., -time * 4.)) * .6 + noise(q * 7. - vec2(time * 6., time * 3.)) * .4;
          float gold = step(1.5, vInfo.y);
          float d = mod(vInfo.y, 2.) > .5 ? length(vUv - .5) * 2. : abs(vUv.y - .5) * 2.;
          float heat = (1. - d) * 1.5 * vInfo.x + (n - .5) * .75;
          float a = smoothstep(.06, .3, heat) * smoothstep(1., .8, d);
          vec3 c = mix(vec3(.88, .06, .1), vec3(1., .36, .04), smoothstep(.1, .5, heat));
          c = mix(c, vec3(1., .74, .16), smoothstep(.5, .95, heat));
          c = mix(c, vec3(1., .97, .8), smoothstep(1.05, 1.5, heat));
          vec3 g = mix(vec3(1., .48, .0), vec3(1., .78, .05), smoothstep(.15, .6, heat));
          g = mix(g, vec3(1., .98, .72), smoothstep(.75, 1.3, heat)) + pow(noise(q * 9. + time * 5.), 6.) * .9;
          c = mix(c, g, gold);
          gl_FragColor = vec4(c, a * min(1., vInfo.x * 1.6));
        }`,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.root.add(this.mesh);
  }
  private put(x: number, y: number, z: number, turn: number, long: number, wide: number, k: number, kind: number) {
    this.o.position.set(x, y, z);
    this.o.rotation.set(0, turn, 0);
    this.o.scale.set(long, 1, wide);
    this.o.updateMatrix();
    this.mesh.setMatrixAt(this.n, this.o.matrix);
    this.data.setXY(this.n++, k, kind);
  }
  draw(flame: Int32Array, dirs: Int32Array, time: number) {
    this.n = 0;
    this.mat.uniforms.time.value = time;
    for (let i = 0; i < CELLS; i++) {
      const life = flame[i];
      if (!life) continue;
      const k = Math.min(1, life / 11) * Math.min(1, (32 - life) / 3);
      const [x, z, d] = [X(i), Z(i), dirs[i]];
      const wide = 1.05 * (0.5 + 0.5 * k);
      // 1 é miolo, 2 é dourado.
      const gold = d & 32 ? 2 : 0;
      this.put(x, 0.42, z, 0, wide * 1.12, wide * 1.12, k, gold + 1);
      if (d & 2) this.put(x + 0.25, 0.4, z, 0, 0.52, wide, k, gold);
      if (d & 8) this.put(x - 0.25, 0.4, z, 0, 0.52, wide, k, gold);
      if (d & 1) this.put(x, 0.4, z - 0.25, Math.PI / 2, 0.52, wide, k, gold);
      if (d & 4) this.put(x, 0.4, z + 0.25, Math.PI / 2, 0.52, wide, k, gold);
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.data.needsUpdate = true;
  }
}

const EMBER = ['#ffd45a', '#ff8a2a', '#ff4a3a', '#ff6fae'].map((c) => new THREE.Color(c));
const SMOKE = ['#d8c9c4', '#a8989f'].map((c) => new THREE.Color(c));

export class Effects {
  readonly root = new THREE.Group();
  private sparks = new Sprites(900, true);
  private smoke = new Sprites(260, false);
  private chips = new Chips(520);
  private fire = new Fire();
  private lamps = Array.from({ length: 3 }, () => ({ light: new THREE.PointLight('#ff9a40', 0, 7, 1.6), life: 0 }));
  calm = false;

  constructor() {
    this.root.add(this.sparks.points, this.smoke.points, this.chips.mesh, this.fire.root, ...this.lamps.map((l) => l.light));
  }
  scale(v: number) {
    this.sparks.scale(v);
    this.smoke.scale(v);
  }
  clear() {
    this.sparks.clear();
    this.smoke.clear();
    this.chips.clear();
    this.lamps.forEach((l) => (l.life = 0));
  }
  spray(x: number, y: number, z: number, n: number, colors: THREE.Color[], power: number, size = 0.12, pull = 5) {
    if (this.calm) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = power * (0.3 + Math.random());
      this.sparks.add(x, y, z, [Math.cos(a) * s, power * (0.4 + Math.random()), Math.sin(a) * s], colors[i % colors.length], size * (0.6 + Math.random()), 0.35 + Math.random() * 0.5, { pull, drag: 2 });
    }
  }
  boom(x: number, z: number, range: number) {
    this.spray(x, 0.5, z, 26, EMBER, 4.2, 0.17);
    if (!this.calm) for (let i = 0; i < 6; i++) this.smoke.add(x + (Math.random() - 0.5) * 0.7, 0.5, z + (Math.random() - 0.5) * 0.7, [(Math.random() - 0.5) * 0.8, 0.8 + Math.random(), (Math.random() - 0.5) * 0.8], SMOKE[i % 2], 0.5, 0.9 + Math.random() * 0.5, { grow: 0.9 });
    const lamp = this.lamps.reduce((a, b) => (a.life < b.life ? a : b));
    lamp.life = 1;
    lamp.light.position.set(x, 1.4, z);
    lamp.light.distance = 5 + range;
  }
  spark(x: number, y: number, z: number) {
    if (this.calm || Math.random() > 0.55) return;
    this.sparks.add(x, y, z, [(Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6], EMBER[Math.floor(Math.random() * 2)], 0.07 + Math.random() * 0.05, 0.25 + Math.random() * 0.2, { pull: 4 });
  }
  /** Poeira do pé que bate no chão, para trás de quem corre. */
  dust(x: number, z: number, vx: number, vz: number) {
    if (this.calm) return;
    for (let i = 0; i < 2; i++) this.smoke.add(x + (Math.random() - 0.5) * 0.2, 0.08, z + (Math.random() - 0.5) * 0.12, [-vx * 0.12 + (Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.3, -vz * 0.12 + (Math.random() - 0.5) * 0.4], SMOKE[0], 0.16, 0.32 + Math.random() * 0.16, { grow: 0.2, drag: 3 });
  }
  shatter(x: number, z: number, colors: string[]) {
    for (let i = 0; i < (this.calm ? 4 : 13); i++) this.chips.add(x + (Math.random() - 0.5) * 0.6, 0.2 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.6, colors[i % colors.length], 2.6, false);
  }
  confetti(x: number, y: number, z: number, n: number, colors: string[]) {
    for (let i = 0; i < (this.calm ? n / 4 : n); i++) this.chips.add(x, y, z, colors[i % colors.length], 3.4, true);
  }
  step(dt: number, time: number, flame: Int32Array, dirs: Int32Array) {
    this.fire.draw(flame, dirs, time);
    if (!this.calm) for (let i = 0; i < CELLS; i++) if (flame[i] > 6 && Math.random() < 0.16) this.sparks.add(X(i) + (Math.random() - 0.5) * 0.7, 0.5, Z(i) + (Math.random() - 0.5) * 0.7, [(Math.random() - 0.5) * 0.6, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 0.6], EMBER[Math.floor(Math.random() * 3)], 0.1 + Math.random() * 0.1, 0.35 + Math.random() * 0.4);
    this.sparks.step(dt, 1);
    this.smoke.step(dt, 0.2);
    this.chips.step(dt);
    for (const l of this.lamps) {
      l.life = Math.max(0, l.life - dt * 1.9);
      l.light.intensity = l.life ** 2 * 60;
    }
  }
}

/** Manchas de luz no chão: anel de quem joga, brilho dos itens e dos portais. */
export class Glows {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private o = new THREE.Object3D();
  private c = new THREE.Color();
  constructor(max: number, map = softDot(), add = true) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }), max);
    this.mesh.setColorAt(0, this.c);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }
  begin() {
    this.n = 0;
  }
  put(x: number, y: number, z: number, size: number, color: string, k = 1, turn = 0) {
    this.o.position.set(x, y, z);
    this.o.rotation.set(0, turn, 0);
    this.o.scale.setScalar(size);
    this.o.updateMatrix();
    this.mesh.setMatrixAt(this.n, this.o.matrix);
    this.mesh.setColorAt(this.n++, this.c.set(color).multiplyScalar(k));
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
