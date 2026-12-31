import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COLORS } from '../data.ts';
import { CELLS, EV, H, MAX_PLAYERS, TRAP, UNIT, W, type Event, type GameView, FULL, RAIL } from '../engine.ts';
import { drawIcon } from '../icons.ts';
import { Motion } from '../motion.ts';
import { callout, headline, poster } from '../render.ts';
import { INK } from '../stars.ts';
import { castLights, Star3D, type Act } from './cast.ts';
import { Effects, Glows, X, Z } from './effects.ts';
import { ball, canvasTexture, Crowd, dice, MATERIAL, Model, ring, rounded, toon, tube, type V3 } from './kit.ts';
import { Scenery } from './scenery.ts';
import { bombModel, cardModel, cartModel, chevrons, iceTexture, lampBlock, mirrorBall, railCurve, railStraight, SETS, swirl, type Set3D } from './props.ts';

export interface Rect { x: number; y: number; w: number; h: number }
const SIZE = 0.0113;
/** O boneco se inclina para trás, para o rosto aparecer a quem olha de cima. */
const LEAN = -0.5;
const at = (v: number) => v / UNIT;
/** Mola: chega, passa um pouco e volta. É o que dá peso ao arranque e à freada. */
interface Spring { v: number; s: number }
const pull = (o: Spring, goal: number, k: number, damp: number, dt: number) => {
  for (let left = dt; left > 0; left -= 0.012) {
    const h = Math.min(left, 0.012);
    o.s += ((goal - o.v) * k - o.s * damp) * h;
    o.v += o.s * h;
  }
  return o.v;
};
const TURN = [0, Math.PI, Math.PI / 2, 0, -Math.PI / 2];

interface Bomb3D { root: THREE.Group; plain: THREE.Object3D; disco: THREE.Object3D; remote: THREE.Object3D; pierce: THREE.Object3D; gift: THREE.Object3D; fuse: THREE.Object3D; star: THREE.Mesh; led: THREE.MeshBasicMaterial; body: THREE.MeshStandardMaterial | null }

export class World {
  readonly canvas = document.createElement('canvas');
  private gl: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 1, 200);
  private sun = new THREE.DirectionalLight('#fff', 2.6);
  private sky = new THREE.HemisphereLight('#fff', '#5a3a4a', 0.9);
  private board = new THREE.Group();
  private hall = new THREE.Group();
  private scenery: Scenery | null = null;
  private rim: THREE.Group | null = null;
  private stageFloor: THREE.Mesh;
  private map = -2;
  private set: Set3D = SETS[4];
  private look = '';

  private walls: Crowd | null = null;
  private crates: Crowd | null = null;
  private fallen = new Crowd(lampBlock(), CELLS);
  private cards = [new Crowd(cardModel(false), 90), new Crowd(cardModel(true), 40)];
  private icons: THREE.InstancedMesh[] = [];
  private iconCount: number[] = [];
  private belts: THREE.InstancedMesh | null = null;
  private tiles: THREE.InstancedMesh | null = null;
  private traps: { cell: number; doors: THREE.Group[]; lid: THREE.MeshStandardMaterial }[] = [];
  private portals: { cell: number; spin: THREE.Object3D; color: string }[] = [];
  private rails: Crowd[] = [];
  private cart = { root: new THREE.Group(), turn: 0, bump: 0 };
  private bombs: Bomb3D[] = [];
  private tomatoes: THREE.Group[] = [];
  private marks: THREE.Mesh[] = [];
  private bulbs: THREE.InstancedMesh;
  private bubble: THREE.Mesh;
  private shields: THREE.Mesh[] = [];
  private effects = new Effects();
  private glows = new Glows(360);
  private rings = new Glows(16, canvasTexture(256, 256, (c) => {
    c.lineWidth = 17;
    c.strokeStyle = '#fff';
    c.shadowColor = '#fff';
    c.shadowBlur = 26;
    c.beginPath();
    c.arc(128, 128, 92, 0, 7);
    c.stroke();
  }), false);
  private players: ({ body: Star3D; x: number; z: number; turn: number; tall: number; lean: Spring; bank: Spring; squash: Spring; surf: number } | null)[] = Array(MAX_PLAYERS).fill(null);
  private motion = new Motion();
  private drops = new Map<number, number>();
  private shake = 0;
  private flash = 0;
  private then = 0;
  private lit = 0;
  private pops: { x: number; z: number; text: string; color: string; at: number }[] = [];

  private lineup: Star3D[] = [];
  private riser: THREE.Mesh;
  private mode: 'home' | 'back' | 'game' = 'back';
  private portraits: Portraits;
  private m = new THREE.Matrix4();
  private o = new THREE.Object3D();
  private dirt = new THREE.Color();
  /** Tira qualidade quando a máquina não acompanha. */
  private ratio = Math.min(devicePixelRatio || 1, 1.75);
  private slow = 0;
  private frames = 0;
  private settle = 0;
  /** Qualidade travada, para fotografar. */
  fixed = false;
  /** Sem placa de vídeo que acompanhe: a página troca para o modo leve. */
  onLost = () => {};
  private lost = false;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    this.canvas.className = 'world';
    this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.toneMappingExposure = 1.08;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene.environment = new THREE.PMREMGenerator(this.gl).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    this.effects.calm = this.calm;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = 3;
    // Sombra alinhada ao tabuleiro: cabe a plateia sem gastar resolução.
    this.sun.shadow.camera.up.set(0, 0, -1);
    const back = new THREE.DirectionalLight('#8fc8ff', 0.7);
    back.position.set(6, 6, -12);
    this.scene.add(this.sun, this.sun.target, this.sky, back, this.cam, this.board, this.hall);

    this.stageFloor = new THREE.Mesh(new THREE.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.5 }));
    this.stageFloor.receiveShadow = true;
    this.scene.add(this.stageFloor);

    this.board.add(this.fallen.root, ...this.cards.map((c) => c.root), this.effects.root, this.glows.mesh, this.rings.mesh);
    const bulbSpots: V3[] = [];
    for (let i = 0; i <= 18; i++) bulbSpots.push([-9 + i, 0.2, -6.95], [-9 + i, 0.2, 6.95]);
    for (let i = 1; i < 14; i++) bulbSpots.push([-8.95, 0.2, -7 + i], [8.95, 0.2, -7 + i]);
    this.bulbs = new THREE.InstancedMesh(ball(0.1, 10), new THREE.MeshBasicMaterial(), bulbSpots.length);
    bulbSpots.forEach((p, i) => this.bulbs.setMatrixAt(i, this.m.makeTranslation(...p)));
    this.board.add(this.bulbs);

    this.cart.root.add(cartModel().group());
    this.cart.root.scale.setScalar(1.14);
    this.board.add(this.cart.root);
    for (let i = 0; i < 15; i++) {
      const size = 0.62 * 0.86;
      const map = canvasTexture(192, 192, (c) => {
        c.scale(1.92, 1.92);
        c.translate(50, 50);
        drawIcon(c, i);
      });
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.4, depthWrite: false }), 60);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      mesh.count = 0;
      this.icons.push(mesh);
      this.board.add(mesh);
    }
    this.bubble = new THREE.Mesh(rounded(7, 1.7, 7, 0.5, 4), new THREE.MeshPhysicalMaterial({ color: '#9fdcff', transparent: true, opacity: 0.2, roughness: 0.1, depthWrite: false, clearcoat: 1 }));
    this.bubble.visible = false;
    this.bubble.renderOrder = 3;
    this.board.add(this.bubble);
    for (let i = 0; i < 8; i++) {
      const t = new Model().add('gloss', '#e5382a', ball(0.17, 20)).add('paint', '#2f9e44', tube(0.02, 0.09, 8), { at: [0, 0.19, 0] });
      for (let k = 0; k < 5; k++) t.add('paint', '#2f9e44', ball(1, 8), { at: [Math.cos(k * 1.257) * 0.07, 0.16, Math.sin(k * 1.257) * 0.07], size: [0.06, 0.015, 0.025], turn: [0, -k * 1.257, -0.2] });
      const g = t.group();
      this.tomatoes.push(g);
      this.board.add(g);
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: canvasTexture(64, 64, (c) => { c.strokeStyle = '#e5382a'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(10, 10); c.lineTo(54, 54); c.stroke(); }), transparent: true, depthWrite: false }));
      mark.renderOrder = 2;
      this.marks.push(mark);
      this.board.add(mark);
    }
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const s = new THREE.Mesh(ball(0.68, 32), new THREE.MeshPhysicalMaterial({ color: '#dcebff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, clearcoat: 1, depthWrite: false, emissive: '#8fb8ff', emissiveIntensity: 0.25 }));
      s.visible = false;
      s.renderOrder = 3;
      this.shields.push(s);
      this.board.add(s);
    }

    this.riser = new THREE.Mesh(rounded(8, 1.5, 2, 0.25, 4), toon(new THREE.MeshStandardMaterial({ color: '#8a5cff', roughness: 0.4 })));
    this.riser.receiveShadow = this.riser.castShadow = true;
    this.hall.add(this.riser);
    const deck = new Model().add('gloss', '#ffffff', tube(1, 0.3, 64), { at: [0, -0.15, 0], size: [8.2, 1, 3.1] }).add('gloss', '#ff4f8b', tube(1, 0.34, 64), { at: [0, -0.34, 0], size: [8.5, 1, 3.4] }).add('paint', '#ffd65a', tube(1, 0.02, 64), { at: [0, 0.002, 0], size: [7.9, 1, 2.85] });
    this.hall.add(deck.group());
    for (let i = 0; i < 10; i++) {
      const s = new Star3D(i);
      s.root.scale.setScalar(SIZE);
      this.lineup.push(s);
      this.hall.add(s.root);
    }
    this.portraits = new Portraits();
    this.canvas.addEventListener('webglcontextlost', () => this.give());
    this.show('back');
  }

  private give() {
    if (this.lost) return;
    this.lost = true;
    // Fora do quadro em andamento.
    queueMicrotask(() => this.onLost());
  }
  close() {
    this.lost = true;
    this.canvas.remove();
    this.gl.dispose();
    this.gl.forceContextLoss();
    this.portraits.close();
  }

  /** Moldura gordinha do tablado, com bolas nos cantos. */
  private frame([edge, corner]: [string, string]) {
    const m = new Model().add('paint', corner, rounded(18.7, 0.62, 14.7, 0.28, 3), { at: [0, -0.33, 0] });
    for (const s of [-1, 1]) {
      m.add('gloss', edge, rounded(18.5, 0.34, 0.5, 0.16, 4), { at: [0, 0.05, s * 6.97] }).add('gloss', edge, rounded(0.5, 0.34, 14.4, 0.16, 4), { at: [s * 8.97, 0.05, 0] });
      for (const z of [-1, 1]) m.add('gloss', corner, ball(0.52, 24), { at: [s * 8.97, 0.14, z * 6.97], size: [1, 0.72, 1] }).add('gloss', '#ffffff', ball(0.1, 10), { at: [s * 8.97 - 0.14, 0.46, z * 6.97 + 0.05], size: [1.3, 0.5, 1] });
    }
    this.rim?.removeFromParent();
    this.rim?.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    this.rim = m.group();
    this.board.add(this.rim);
  }

  /** Veste o mundo com as cores do palco: céu, chão, luz e o que há em volta. */
  private dress(set: Set3D, hall = false) {
    this.set = set;
    const [top, low] = set.sky;
    (this.scene.background as THREE.Texture | null)?.dispose?.();
    this.scene.background = canvasTexture(1024, 1024, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 720);
      g.addColorStop(0, top);
      g.addColorStop(1, low);
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 1024);
      // Raios de sol abrindo do meio.
      c.translate(512, 640);
      for (let i = 0; i < 14; i++) {
        const ray = c.createRadialGradient(0, 0, 0, 0, 0, 1000);
        ray.addColorStop(0, 'rgba(255,255,255,.34)');
        ray.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = ray;
        c.rotate((Math.PI * 2) / 14);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(1000, -112);
        c.lineTo(1000, 112);
        c.fill();
      }
    });
    this.scene.fog = new THREE.Fog(low, 40, 95);
    this.sun.color.set(set.light);
    this.sky.color.set('#d8f0ff');
    this.sky.groundColor.set(set.land[0]);
    const old = this.stageFloor.material as THREE.MeshStandardMaterial;
    old.map?.dispose();
    // Manchas grandes e macias, que emendam nas bordas.
    old.map = canvasTexture(1024, 1024, (c) => {
      const rnd = dice(31);
      c.fillStyle = set.land[0];
      c.fillRect(0, 0, 1024, 1024);
      c.fillStyle = set.land[1];
      for (let i = 0; i < 26; i++) {
        const [x, y, r] = [rnd() * 1024, rnd() * 1024, 40 + rnd() * 90];
        for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) {
          c.beginPath();
          c.ellipse(x + dx, y + dy, r * 1.5, r * 0.8, 0, 0, 7);
          c.ellipse(x + dx + r, y + dy + r * 0.3, r * 0.9, r * 0.55, 0, 0, 7);
          c.fill();
        }
      }
    });
    old.map.wrapS = old.map.wrapT = THREE.RepeatWrapping;
    old.map.repeat.set(7, 5.5);
    old.needsUpdate = true;
    this.scenery?.dispose();
    this.scenery = new Scenery(set.place, hall);
    this.scenery.root.position.y = hall ? -0.45 : -0.62;
    this.scene.add(this.scenery.root);
    if (!hall) this.frame(set.rim);
    this.look = '';
  }

  show(mode: 'home' | 'back' | 'game') {
    this.mode = mode;
    this.board.visible = mode === 'game';
    this.hall.visible = mode === 'home';
    this.scene.environmentIntensity = 0.42;
    this.sky.intensity = mode === 'game' ? 1.15 : 1.35;
    this.sun.intensity = mode === 'game' ? 2.5 : 2.3;
    this.look = '';
    if (mode !== 'game') {
      this.stageFloor.position.y = -0.45;
      if (this.map !== -1) {
        this.map = -1;
        this.dress(SETS[0], true);
      }
      this.sun.position.set(-5, 14, 12);
      this.sun.target.position.set(0, 0, 0);
      this.shadowBox(13, 11);
    } else {
      this.stageFloor.position.y = -0.62;
      this.sun.position.set(-7, 16, 5);
      this.shadowBox(16.5, 11);
    }
  }
  private shadowBox(w: number, h: number) {
    const s = this.sun.shadow.camera;
    [s.left, s.right, s.top, s.bottom, s.near, s.far] = [-w, w, h, -h, 1, 50];
    s.updateProjectionMatrix();
  }

  // ---- câmera ----

  /** Enquadra os pontos no retângulo da tela, olhando sempre do mesmo ângulo. */
  private aim(points: THREE.Vector3[], target: THREE.Vector3, dir: THREE.Vector3, rect: Rect) {
    const [vw, vh] = [innerWidth, innerHeight];
    const key = `${this.mode}/${vw}/${vh}/${Math.round(rect.x)}/${Math.round(rect.y)}/${Math.round(rect.w)}/${Math.round(rect.h)}/${points.length}/${this.ratio}`;
    if (key === this.look) return;
    this.look = key;
    this.gl.setPixelRatio(this.ratio);
    this.gl.setSize(vw, vh, false);
    this.cam.aspect = vw / vh;
    this.cam.clearViewOffset();
    let [lo, hi] = [4, 160];
    const v = new THREE.Vector3();
    const measure = (d: number) => {
      this.cam.position.copy(target).addScaledVector(dir, d);
      this.cam.lookAt(target);
      this.cam.updateMatrixWorld();
      this.cam.updateProjectionMatrix();
      const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
      for (const p of points) {
        v.copy(p).project(this.cam);
        box.x0 = Math.min(box.x0, v.x);
        box.x1 = Math.max(box.x1, v.x);
        box.y0 = Math.min(box.y0, v.y);
        box.y1 = Math.max(box.y1, v.y);
      }
      return box;
    };
    for (let i = 0; i < 26; i++) {
      const d = (lo + hi) / 2;
      const b = measure(d);
      if (((b.x1 - b.x0) / 2) * vw > rect.w || ((b.y1 - b.y0) / 2) * vh > rect.h || b.x0 < -4) lo = d;
      else hi = d;
    }
    const b = measure(hi);
    const [px, py] = [(((b.x0 + b.x1) / 2 + 1) / 2) * vw, ((1 - (b.y0 + b.y1) / 2) / 2) * vh];
    this.cam.setViewOffset(vw, vh, px - rect.x - rect.w / 2, py - rect.y - rect.h / 2, vw, vh);
    this.cam.updateProjectionMatrix();
    this.effects.scale((this.gl.domElement.height / 2) * this.cam.projectionMatrix.elements[5]);
    const fog = this.scene.fog as THREE.Fog;
    [fog.near, fog.far] = this.mode === 'game' ? [hi * 1.5, hi * 3.4] : [hi + 14, hi + 62];
    this.settle = performance.now() + 1500;
  }

  // ---- entrada e salas ----

  hallFrame(time: number, rect: Rect, cols: number, chosen: number) {
    if (this.mode === 'game') return;
    this.pace(time - this.then);
    this.then = time;
    const rows = this.mode === 'home' ? Math.ceil(10 / cols) : 1;
    const wide = 1.22;
    this.riser.visible = rows > 1;
    this.riser.scale.set((cols * wide + 0.3) / 8, 1, 1);
    this.riser.position.set(0, 0.76, -1.5);
    this.lineup.forEach((s, i) => {
      const row = Math.floor(i / cols);
      const high = rows > 1 && row === 0;
      const on = i === chosen;
      s.root.position.set(((i % cols) - (cols - 1) / 2) * wide, high ? 1.51 : 0, (high ? -1.5 : 0.2) + (on ? 0.35 : 0));
      s.root.rotation.x = -0.06;
      s.root.scale.setScalar(SIZE * (on ? 1.08 : 1));
      s.act({ mood: on ? 'win' : 'normal', step: null, time: time + i * 0.7 });
    });
    const half = (cols * wide) / 2;
    const tall = rows > 1 ? 3.2 : 1.62;
    const pts = [-half, half].flatMap((x) => [new THREE.Vector3(x, 0, 0.6), new THREE.Vector3(x, tall, rows > 1 ? -1.5 : 0.2)]);
    this.aim(pts, new THREE.Vector3(0, tall / 2, 0), new THREE.Vector3(0, 0.2, 1).normalize(), rect);
    this.render(time);
  }

  private render(time: number) {
    this.scenery?.update(this.calm ? 0 : time, Math.min(0.05, Math.max(0, time - this.lit)));
    this.lit = time;
    this.gl.render(this.scene, this.cam);
  }

  portrait(el: HTMLCanvasElement, star: number, act: Act, head: boolean) {
    this.portraits.draw(el, star, act, head);
  }

  // ---- partida ----

  begin() {
    this.effects.clear();
    this.drops.clear();
    this.pops = [];
    this.motion.begin();
    this.players.forEach((p) => p?.body.dispose());
    this.players = Array(MAX_PLAYERS).fill(null);
  }

  private build(g: GameView) {
    this.map = g.map;
    this.dress(SETS[g.map]);
    const set = this.set;
    this.walls?.dispose();
    this.crates?.dispose();
    this.walls = new Crowd(set.wall(), CELLS);
    this.crates = new Crowd(set.crate(), CELLS);
    this.board.add(this.walls.root, this.crates.root);
    for (const o of this.board.children.filter((o) => o.userData.set)) {
      o.traverse((x) => (x as THREE.Mesh).geometry?.dispose());
      o.removeFromParent();
    }
    const own = <T extends THREE.Object3D>(o: T) => {
      o.userData.set = true;
      this.board.add(o);
      return o;
    };
    const PX = 88;
    const floor = own(new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTexture(W * PX, H * PX, (c) => {
      set.floor(c, PX);
      // Penumbra em volta dos blocos fixos: assenta tudo no chão.
      c.save();
      c.filter = `blur(${PX * 0.13}px)`;
      c.fillStyle = 'rgba(40,20,90,.42)';
      for (let i = 0; i < CELLS; i++) if (g.tiles[i] === 1) c.fillRect(((i % W) - 0.05) * PX, (Math.floor(i / W) - 0.05) * PX, PX * 1.1, PX * 1.14);
      c.restore();
    }), roughness: set.gloss })));
    floor.receiveShadow = true;
    const flat = (cells: number[], map: THREE.Texture, rough: number, y: number, turn: (c: number) => number) => {
      const mesh = own(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: rough }), Math.max(1, cells.length)));
      cells.forEach((c, i) => mesh.setMatrixAt(i, this.m.makeRotationY(turn(c)).setPosition(X(c), y, Z(c))));
      mesh.count = cells.length;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    const cells = Array.from({ length: CELLS }, (_, i) => i);
    this.belts = null;
    const belts = cells.filter((c) => g.floor[c] >= 1 && g.floor[c] <= 4);
    if (belts.length) {
      const map = chevrons();
      map.wrapT = THREE.RepeatWrapping;
      this.belts = flat(belts, map, 0.5, 0.012, (c) => -((g.floor[c] - 1) * Math.PI) / 2);
    }
    const ice = cells.filter((c) => g.floor[c] === 5);
    if (ice.length) flat(ice, iceTexture(), 0.08, 0.01, (c) => ((c * 7) % 4) * (Math.PI / 2));
    this.tiles = null;
    if (g.map === 2) {
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0 });
      // O ladrilho brilha com a própria cor.
      mat.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * .35;'));
      const tiles = cells.filter((c) => g.tiles[c] !== 1);
      this.tiles = own(new THREE.InstancedMesh(rounded(0.93, 0.05, 0.93, 0.02, 1), mat, tiles.length));
      tiles.forEach((c, i) => this.tiles!.setMatrixAt(i, this.m.makeTranslation(X(c), 0.005, Z(c))));
      tiles.forEach((_, i) => this.tiles!.setColorAt(i, this.dirt));
      this.tiles.userData.cells = tiles;
      this.tiles.receiveShadow = true;
      this.tiles.frustumCulled = false;
    }
    this.rails.forEach((r) => r.dispose());
    this.rails = [];
    const rails = cells.filter((c) => g.floor[c] === RAIL);
    if (rails.length) {
      const [straight, curve] = (this.rails = [railStraight(), railCurve()].map((m) => new Crowd(m, rails.length, true)));
      this.board.add(straight.root, curve.root);
      this.rails.forEach((r) => r.begin());
      for (const c of rails) {
        // Vizinhos com trilho: cima, direita, baixo, esquerda.
        const [up, right, down, left] = [c - W, c + 1, c + W, c - 1].map((n) => g.floor[n] === RAIL);
        if (up && down) straight.put(X(c), 0, Z(c));
        else if (left && right) straight.put(X(c), 0, Z(c), 1, 1, 1, Math.PI / 2);
        else curve.put(X(c), 0, Z(c), 1, 1, 1, right && down ? 0 : up && right ? Math.PI / 2 : up && left ? Math.PI : -Math.PI / 2);
      }
      this.rails.forEach((r) => r.end());
    }
    this.traps = cells.filter((c) => g.floor[c] === 6).map((cell) => {
      const root = own(new THREE.Group());
      root.position.set(X(cell), 0, Z(cell));
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: canvasTexture(128, 128, (c) => {
        const k = c.createLinearGradient(0, 0, 0, 128);
        k.addColorStop(0, '#2a1420');
        k.addColorStop(0.45, '#07030b');
        c.fillStyle = k;
        c.fillRect(0, 0, 128, 128);
      }) }));
      hole.position.y = 0.012;
      const rim = new Model();
      for (const s of [-1, 1]) rim.add('metal', '#ffd23a', rounded(0.96, 0.07, 0.06, 0.02), { at: [0, 0.02, s * 0.455] }).add('metal', '#ffd23a', rounded(0.06, 0.07, 0.96, 0.02), { at: [s * 0.455, 0.02, 0] });
      root.add(hole, rim.group(false));
      const lid = MATERIAL.gloss();
      lid.roughness = 0.42;
      const doors = [-1, 1].map((s) => {
        const hinge = new THREE.Group();
        hinge.position.set(s * 0.43, 0.035, 0);
        const d = new Model().add('gloss', '#ff4a5f', rounded(0.42, 0.05, 0.85, 0.02), { at: [-s * 0.215, 0, 0] })
          .add('gloss', '#d92a48', rounded(0.27, 0.02, 0.66, 0.02), { at: [-s * 0.215, 0.022, 0] })
          .add('metal', '#ffd058', ring(0.055, 0.014, Math.PI * 2, 18), { at: [-s * 0.34, 0.045, 0], turn: [Math.PI / 2, 0, 0] });
        const parts = d.group();
        (parts.children[0] as THREE.Mesh).material = lid;
        hinge.add(parts);
        root.add(hinge);
        return hinge;
      });
      return { cell, doors, lid };
    });
    const whirl = swirl();
    this.portals = cells.filter((c) => g.floor[c] >= 10).map((cell) => {
      const color = ['#ff5fb0', '#23f0d4', '#ffd24a', '#ffd24a'][g.floor[cell] - 10];
      const root = own(new THREE.Group());
      root.position.set(X(cell), 0, Z(cell));
      const well = new THREE.Mesh(new THREE.CircleGeometry(0.44, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0618' }));
      well.position.y = 0.04;
      const spin = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: whirl, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      spin.position.y = 0.05;
      const edge = new THREE.Mesh(ring(0.43, 0.045, Math.PI * 2, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.3 }));
      edge.position.y = 0.05;
      root.add(well, spin, edge);
      return { cell, spin, color };
    });
    this.look = '';
  }

  events(list: Event[], g: GameView, names: string[]) {
    const now = performance.now();
    for (const event of list) {
      const [kind, a, b, c] = event;
      const [x, z] = [X(a), Z(a)];
      const words = callout(event, names);
      if (words) this.pops.push({ x, z, text: words[0], color: words[1], at: now });
      const tint = [new THREE.Color(COLORS[b] ?? '#fff'), new THREE.Color('#fff')];
      const who = this.players[b];
      if (who && kind === EV.bomb) who.squash.s -= 3.4;
      if (who && kind === EV.kick) who.lean.s -= 5;
      if (who && kind === EV.item) who.squash.s += 3;
      if (kind === EV.boom) {
        this.effects.boom(x, z, c);
        this.scenery?.cheer(0.22);
        this.shake = Math.min(0.2, this.shake + 0.08);
      } else if (kind === EV.item) {
        this.effects.spray(x, 0.6, z, 16, [new THREE.Color('#ffe08a'), new THREE.Color('#fff')], 2, 0.1, 2);
        if (c === 11) this.flash = 1;
      } else if (kind === EV.out) {
        this.scenery?.cheer(0.7);
        this.effects.confetti(x, 0.8, z, 34, [COLORS[b], '#ffffff', '#ffcf3a']);
        this.effects.spray(x, 0.7, z, 24, tint, 3.4, 0.16);
        this.shake = 0.26;
      } else if (kind === EV.show) this.effects.spray(x, 0.8, z, 26, tint, 2.6, 0.13, 1);
      else if (kind === EV.shield) this.effects.spray(x, 0.8, z, 40, [new THREE.Color('#cfe4ff'), new THREE.Color('#fff')], 3.4, 0.14);
      else if (kind === EV.portal) for (const q of [a, c]) this.effects.spray(X(q), 0.4, Z(q), 22, [new THREE.Color('#ff8ad0'), new THREE.Color('#9fd0ff')], 2, 0.13, -1);
      else if (kind === EV.fall) {
        this.drops.set(a, now);
        this.shake = Math.max(this.shake, 0.06);
      } else if (kind === EV.splat) this.effects.confetti(x, 0.9, z, 16, ['#e5382a', '#ff7a4d', '#58cf4a']);
      else if (kind === EV.cart) {
        this.scenery?.cheer(0.8);
        this.effects.spray(x, 0.3, z, 24, [new THREE.Color('#ffe14a'), new THREE.Color('#fff')], 2.4, 0.12);
      }
      if (kind === EV.end) this.scenery?.cheer(1);
      if (kind === EV.end && g.players[b]) for (let k = 0; k < 7; k++) this.effects.confetti((Math.random() - 0.5) * 15, 3, (Math.random() - 0.5) * 10, 26, COLORS);
    }
  }

  draw(g: GameView, sure: GameView, me: number, names: string[], rect: Rect, signs: CanvasRenderingContext2D) {
    const now = performance.now();
    const t = now / 1000;
    const wait = t - this.then;
    const dt = Math.min(0.05, wait);
    this.then = t;
    this.pace(wait);
    if (this.mode !== 'game') this.show('game');
    if (this.map !== g.map) this.build(g);
    const pts = [-9.1, 9.1].flatMap((x) => [new THREE.Vector3(x, 0.7, -7.05), new THREE.Vector3(x, 0, 7.15)]);
    this.aim(pts, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1.42, 1).normalize(), rect);

    this.glows.begin();
    this.rings.begin();
    this.blocks(g, now, t);
    this.floorShow(g, t);
    this.drawItems(g, me, t);
    this.drawBombs(g, t);
    for (const [i, m] of this.tomatoes.entries()) {
      const q = g.tomatoes[i];
      m.visible = !!q;
      if (q) {
        m.position.set(at(q.x) - 8.5, 1, at(q.y) - 6.5);
        m.rotation.set(t * 11, t * 5, 0);
      }
    }
    this.motion.update(g, now);
    this.drawCart(g, t, dt);
    for (let i = 0; i < MAX_PLAYERS; i++) this.drawPlayer(g, i, sure.players[i].alive === 1, i === me, t, dt);
    this.glows.end();
    this.rings.end();
    this.bubble.visible = g.timeStop > 0;
    if (g.timeStop > 0) {
      const k = Math.min(1, g.timeStop / 14, (212 - g.timeStop) / 10);
      this.bubble.position.set(at(g.stopX) - 8.5, 0.7, at(g.stopY) - 6.5);
      this.bubble.scale.setScalar(Math.max(0.05, k));
    }
    this.effects.step(dt, t, g.flame, g.flameDirs);

    // Lâmpadas da moldura correndo; na prorrogação, vermelhas e com pressa.
    const rush = g.limit > 0 && g.tick >= g.limit;
    for (let i = 0; i < this.bulbs.count; i++) this.bulbs.setColorAt(i, this.dirt.set(rush ? '#ff2a3a' : ['#ffe14a', '#ff5fa8', '#33d6ff'][i % 3]).multiplyScalar((i + Math.floor(t * (rush ? 8 : 3))) % 3 ? 0.75 : 1.3));
    this.bulbs.instanceColor!.needsUpdate = true;

    this.shake *= Math.exp(-9 * dt);
    const home = this.cam.position.clone();
    if (!this.calm) this.cam.position.add(new THREE.Vector3((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, 0));
    this.gl.toneMappingExposure = 1.08 + this.flash * (this.calm ? 0.4 : 3);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.render(t);
    this.cam.position.copy(home);
    this.signs(signs, g, sure, me, names, now, rect);
  }

  private blocks(g: GameView, now: number, t: number) {
    const [walls, crates] = [this.walls!, this.crates!];
    walls.begin();
    crates.begin();
    this.fallen.begin();
    for (let i = 0; i < CELLS; i++) {
      const [x, z] = [X(i), Z(i)];
      const kind = g.tiles[i];
      if (kind === 1) walls.put(x, 0, z);
      else if (kind === 2) crates.put(x, 0, z);
      else if (kind === 3) {
        const k = g.burn[i] / 30;
        // Incha, treme e some em cacos.
        if (k > 0.6) crates.put(x + Math.sin(t * 90 + i) * 0.03, 0, z, 1 + (1 - k) * 0.3, 1 - (1 - k) * 0.6);
        else if (!this.broken.has(i)) {
          this.broken.add(i);
          this.effects.shatter(x, z, this.set.bits);
        }
      } else if (kind === 4) {
        const f = Math.max(0, 1 - (now - (this.drops.get(i) ?? 0)) / 260);
        this.fallen.put(x, f * f * 9, z);
        this.glows.put(x, 0.8, z, 0.9, '#ffcf5a', 0.25);
      }
      if (kind !== 3) this.broken.delete(i);
    }
    walls.end();
    crates.end();
    this.fallen.end();
  }
  private broken = new Set<number>();

  private floorShow(g: GameView, t: number) {
    if (this.belts) (this.belts.material as THREE.MeshStandardMaterial).map!.offset.y = -((g.tick * 6) / UNIT) % 1;
    if (this.tiles) {
      const beat = Math.floor(t * 2);
      (this.tiles.userData.cells as number[]).forEach((c, i) => {
        const hue = ((c * 47 + beat * 73) % 360) / 360;
        this.tiles!.setColorAt(i, this.dirt.setHSL(hue, 0.9, 0.42 + 0.07 * Math.sin(t * 4 + c)));
      });
      this.tiles.instanceColor!.needsUpdate = true;
    }
    const cycle = g.tick % TRAP.cycle;
    const open = cycle >= TRAP.open ? Math.min(1, (cycle - TRAP.open) / 9) * Math.min(1, (TRAP.cycle - cycle) / 12) : 0;
    const warn = cycle >= TRAP.warn && cycle < TRAP.open;
    for (const { cell, doors, lid } of this.traps) {
      const shut = g.tiles[cell] !== 0;
      doors.forEach((d, i) => (d.rotation.z = shut ? 0 : (i ? -1 : 1) * (open * 1.75 + (warn ? Math.abs(Math.sin(t * 16)) * 0.09 : 0))));
      lid.emissive.set(warn && Math.floor(g.tick / 8) % 2 ? '#ff9a20' : '#000');
      if (warn && !shut) this.glows.put(X(cell), 0.1, Z(cell), 1.8, '#ff8a20', 0.35 + 0.25 * Math.sin(t * 16));
    }
    for (const p of this.portals) {
      p.spin.rotation.y = -t * 2.6;
      this.glows.put(X(p.cell), 0.09, Z(p.cell), 1.9, p.color, 0.4 + Math.sin(t * 3 + p.cell) * 0.08);
    }
  }

  private drawItems(g: GameView, me: number, t: number) {
    this.cards.forEach((c) => c.begin());
    this.iconCount = this.icons.map(() => 0);
    const show = (cell: number, item: number, tilt: number) => {
      const y = 0.46 + Math.sin(t * 3 + cell) * 0.05;
      this.o.position.set(X(cell), y, Z(cell));
      this.o.rotation.set(-0.72, tilt, tilt * 0.6);
      this.o.scale.setScalar(1);
      this.o.updateMatrix();
      const bad = item === 13;
      this.cards[bad ? 1 : 0].put(X(cell), y, Z(cell), 1, 1, 1, tilt, -0.72);
      // O desenho fica um fio à frente da placa.
      this.m.copy(this.o.matrix).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.064));
      this.icons[item].setMatrixAt(this.iconCount[item]++, this.m);
      this.glows.put(X(cell), 0.06, Z(cell), 1.5, bad ? '#a45cff' : '#ffe2a0', 0.55);
    };
    for (let i = 0; i < CELLS; i++) if (g.items[i] && g.tiles[i] === 0 && this.iconCount[g.items[i]] < 58) show(i, g.items[i], Math.sin(t * 1.6 + i) * 0.16);
    this.marks.forEach((m, i) => {
      const p = g.peels[i];
      m.visible = !!p && p.owner === me;
      if (!p) return;
      show(p.cell, 1 + (p.cell % 3), Math.sin(t * 6) * 0.3);
      m.position.set(X(p.cell), 0.52, Z(p.cell) + 0.1);
      m.rotation.x = -0.72;
    });
    this.cards.forEach((c) => c.end());
    this.icons.forEach((m, i) => {
      m.count = this.iconCount[i];
      m.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- bombas ----

  private makeBomb(): Bomb3D {
    const root = new THREE.Group();
    const plain = bombModel().group();
    const disco = mirrorBall().group();
    const five = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5 + Math.PI / 2;
      const r = k % 2 ? 0.085 : 0.19;
      five[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(five, { depth: 0.03, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ roughness: 0.3, emissiveIntensity: 0.45 }));
    // Virada para a câmera, na pele da bomba.
    star.position.set(0, 0.36 + 0.22, 0.245);
    star.rotation.x = -0.75;
    const fuse = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.07, 0.72, 0], [0.09, 0.84, 0], [0.18, 0.92, 0.02], [0.27, 0.9, 0.03]].map((p) => new THREE.Vector3(...(p as V3)))), 14, 0.028, 8), new THREE.MeshStandardMaterial({ color: '#c9a05c', roughness: 0.9 }));
    const led = new THREE.MeshBasicMaterial({ color: '#ff4b5c' });
    const remote = new THREE.Group();
    const rod = new THREE.Mesh(tube(0.018, 0.34, 8).translate(0.06, 0.86, 0), new THREE.MeshStandardMaterial({ color: '#c9d3e0', metalness: 0.8, roughness: 0.3 }));
    remote.add(rod, new THREE.Mesh(ball(0.06, 12).translate(0.06, 1.05, 0), led));
    const drill = new Model();
    for (const s of [-1, 1]) drill.add('metal', '#d5dce6', new THREE.ConeGeometry(0.13, 0.26, 18), { at: [s * 0.43, 0.36, 0], turn: [0, 0, -s * (Math.PI / 2)] }).add('metal', '#ffb224', tube(0.15, 0.07, 18), { at: [s * 0.31, 0.36, 0], turn: [0, 0, Math.PI / 2] });
    const bow = new Model().add('gloss', '#ffcf3a', ring(0.345, 0.03, Math.PI * 2, 32), { at: [0, 0.36, 0], turn: [0, Math.PI / 2, 0] }).add('gloss', '#ffcf3a', ring(0.345, 0.03, Math.PI * 2, 32), { at: [0, 0.36, 0], turn: [Math.PI / 2, 0, 0] });
    for (const s of [-1, 1]) bow.add('gloss', '#ffcf3a', ball(1, 14), { at: [s * 0.13, 0.76, 0], size: [0.14, 0.08, 0.08], turn: [0, 0, s * 0.4] });
    const [pierce, gift] = [drill.group(), bow.group()];
    root.add(plain, disco, star, fuse, remote, pierce, gift);
    this.board.add(root);
    let body: THREE.MeshStandardMaterial | null = null;
    plain.traverse((o) => { if (!body && (o as THREE.Mesh).isMesh) body = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; });
    return { root, plain, disco, star, fuse, remote, pierce, gift, led, body };
  }

  private drawBombs(g: GameView, t: number) {
    while (this.bombs.length < g.bombs.length) this.bombs.push(this.makeBomb());
    this.bombs.forEach((m, i) => {
      const b = g.bombs[i];
      m.root.visible = !!b;
      if (!b) return;
      const [x, z] = [at(b.x) - 8.5, at(b.y) - 6.5];
      const hop = b.fly ? 0.35 + Math.sin(((b.fly % 40) / 40) * Math.PI) * 1.4 : 0;
      const beat = b.remote ? 0 : Math.sin(t * (b.fuse < 45 ? 26 : 10)) * 0.06;
      m.root.position.set(x, hop, z);
      m.root.scale.set(1 + beat, 1 - beat, 1 + beat);
      m.root.rotation.x = b.fly ? t * 9 : 0;
      m.plain.visible = !b.disco;
      m.disco.visible = !!b.disco;
      m.disco.rotation.y = t * 1.6;
      m.remote.visible = !!b.remote;
      m.pierce.visible = !!b.pierce;
      m.gift.visible = !!b.gift;
      m.fuse.visible = !b.remote;
      const mat = m.star.material as THREE.MeshStandardMaterial;
      mat.color.set(COLORS[b.owner]);
      mat.emissive.set(COLORS[b.owner]);
      m.led.color.set(Math.floor(t * 4) % 2 ? '#ff4b5c' : '#4a1018');
      const hot = !b.remote && b.fuse < 30 && Math.floor(t * 14) % 2;
      m.body?.emissive.set(hot ? '#c01818' : b.range >= FULL ? '#d08a00' : '#000');
      if (!b.remote) {
        this.effects.spark(x + 0.27, hop + 0.92, z + 0.03);
        this.glows.put(x + 0.27, hop + 0.95, z + 0.03, 0.6 + Math.sin(t * 40 + i) * 0.12, '#ffb040', 0.9);
      }
      this.glows.put(x, 0.05, z, 1.35, COLORS[b.owner], 0.3);
    });
  }

  // ---- o carrinho da mina ----

  private drawCart(g: GameView, t: number, dt: number) {
    const { cart } = this;
    const c = g.cart;
    cart.root.visible = c.on === 1;
    if (!c.on) return;
    const [x, z] = [this.motion.cart.x - 8.5, this.motion.cart.y - 6.5];
    const spin = ((TURN[c.dir] - cart.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    cart.turn += spin * (1 - Math.exp(-dt * 16));
    const run = c.left > 0;
    const shake = run && !this.calm ? 1 : 0;
    cart.root.position.set(x, 0.05 + Math.abs(Math.sin(t * 30)) * 0.03 * shake, z);
    cart.root.rotation.set(0, cart.turn, Math.sin(t * 23) * 0.035 * shake);
    if (run) {
      for (let i = 0; i < 2; i++) this.effects.spark(x, 0.1, z);
      // O trecho logo à frente acende: hora de sair.
      let [at, d] = [Math.floor(c.y / UNIT) * W + Math.floor(c.x / UNIT), c.dir];
      const step = [0, -W, 1, W, -1];
      const open = (n: number) => g.floor[n] === RAIL && g.tiles[n] === 0;
      for (let k = 0; k < Math.min(8, c.left); k++) {
        this.glows.put(X(at), 0.13, Z(at), 1.5, '#ff3b30', (0.75 - k * 0.07) * (0.75 + 0.25 * Math.sin(t * 18 - k)));
        const from = ((d + 1) % 4) + 1;
        const next = [d, 1, 2, 3, 4].find((q) => open(at + step[q]) && (q === d || q !== from));
        if (!next) break;
        at += step[next];
        d = next;
      }
    } else if (c.wait === 0) {
      // Livre: chama quem quiser subir.
      const k = 0.6 + 0.3 * Math.sin(t * 5);
      this.glows.put(x, 0.14, z, 2.1, '#ffe14a', k);
      this.rings.put(x, 0.16, z, 1.5 + k * 0.2, '#ffe14a', 1);
    }
  }

  // ---- astros ----

  private drawPlayer(g: GameView, i: number, alive: boolean, mine: boolean, t: number, dt: number) {
    const p = g.players[i];
    const shield = this.shields[i];
    shield.visible = false;
    let q = this.players[i];
    if (!p.active) {
      if (q) q.body.root.visible = false;
      return;
    }
    const go = this.motion.tracks[i];
    const riding = g.cart.rider === i + 1;
    const seat = riding ? this.motion.cart : go;
    const [x, z] = [seat.x - 8.5, seat.y - 6.5];
    if (!q || q.body.star !== p.star) {
      q?.body.dispose();
      const body = new Star3D(p.star);
      this.board.add(body.root);
      q = this.players[i] = { body, x, z, turn: 0, tall: 0, lean: { v: 0, s: 0 }, bank: { v: 0, s: 0 }, squash: { v: 0, s: 0 }, surf: 0 };
    }
    [q.x, q.z] = [x, z];
    const moving = p.walk > 0 || p.dash > 0;
    const mood = !alive ? (p.gone < 60 ? 'burnt' : 'normal') : g.phase === 2 && g.winner === i ? 'win' : p.dizzy > 0 || p.stun > 0 ? 'dizzy' : 'normal';
    const want = mood === 'win' || mood === 'burnt' ? 0 : TURN[p.dir];
    const spin = ((want - q.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const turned = spin * (1 - Math.exp(-dt * 20));
    q.turn += turned;
    // Peso: inclina ao correr, passa do ponto ao frear, deita na curva e se apoia na parede.
    const hurry = Math.min(1, go.pace / 6);
    pull(q.lean, p.dash > 0 ? 0.42 : go.push ? 0.3 : go.gait * (0.05 + 0.15 * hurry), 260, 17, dt);
    pull(q.bank, dt > 0 && Math.abs(spin) < 2.4 ? Math.max(-0.26, Math.min(0.26, (-turned / dt) * 0.022)) * go.gait : 0, 200, 20, dt);
    pull(q.squash, 0, 320, 19, dt);
    q.squash.v = Math.max(-0.3, Math.min(0.25, q.squash.v));
    const slides = !riding && p.walk === 0 && p.dash === 0 && p.stun === 0 && go.pace > 1 && go.gait < 0.3 && alive;
    q.surf += ((slides ? 1 : 0) - q.surf) * (1 - Math.exp(-dt * (slides ? 7 : 12)));
    if (go.plant && alive && go.pace > 2.2 && (p.ghost === 0 || mine)) this.effects.dust(x, z + 0.1, go.vx, go.vy);
    const { root } = q.body;
    root.visible = true;
    root.rotation.set(LEAN, 0, 0);
    root.rotation.order = 'XYZ';
    // Vira sobre os pés e só depois se inclina.
    root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), q.turn));
    let [y, size, alpha] = [0.02, SIZE, 1];
    if (alive) {
      if (riding) y = 0.15;
      if (mood === 'win') y += Math.abs(Math.sin(t * 7)) * 0.3;
      if (p.stun > 0 && p.dash > 0) root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 24) * 0.4));
      if (p.ghost > 0) alpha = mine ? 0.5 : p.ghost < 90 && Math.floor(t * 10) % 2 ? 0.45 : 0.08;
      if (p.invuln > 0 && p.dash === 0 && g.phase === 1) alpha *= Math.floor(t * 14) % 2 ? 0.4 : 1;
      const mark = p.ghost > 0 && !mine ? 0.12 : 1;
      this.rings.put(q.x, 0.035, q.z + 0.04, 1.15 + (mine ? Math.sin(t * 4) * 0.05 : 0), COLORS[i], mark);
      this.glows.put(q.x, 0.03, q.z, 1.5, COLORS[i], (mine ? 0.6 : 0.35) * mark);
      if (p.coffee && moving) this.effects.spark(q.x, 0.2, q.z);
      if (p.dash > 0 && !this.calm) this.effects.spray(q.x, 0.4, q.z, 2, [this.dirt.set(COLORS[i]).clone()], 0.8, 0.14, 0);
      if (p.shield) {
        shield.visible = true;
        shield.position.set(q.x, 0.62, q.z - 0.22);
        shield.scale.set(0.95, 1.12, 0.95);
        shield.rotation.y = t;
      }
      if (p.mico) {
        this.o.position.set(q.x + Math.sin(t * 4) * 0.34, 1.75, q.z - 0.5);
        this.o.rotation.set(-0.8, 0, Math.sin(t * 5) * 0.2);
        this.o.scale.setScalar(0.95);
        this.o.updateMatrix();
        const mesh = this.icons[13];
        mesh.setMatrixAt(mesh.count++, this.o.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
    } else if (p.gone < 60) {
      y += Math.sin(Math.min(1, p.gone / 30) * Math.PI) * 0.6;
      alpha = 1 - Math.max(0, p.gone - 40) / 20;
    } else {
      // Na plateia, em cima da borda.
      const edge = q.x < -7.5 || q.z < -5.5 || q.x > 7.5 || q.z > 5.5;
      root.visible = edge;
      y = 0.76;
      size = SIZE * 0.74;
      if (p.cooldown === 0 && edge) this.glows.put(q.x, 0.8, q.z, 1.1, '#ff5a3a', 0.7);
    }
    q.tall = y;
    root.position.set(q.x, y, q.z + 0.12);
    root.scale.setScalar(size);
    q.body.fade(alpha);
    q.body.act({ mood, step: go.step, time: t + i, gait: mood === 'win' ? 0 : go.gait, lean: q.lean.v, bank: q.bank.v, squash: q.squash.v, surf: q.surf });
  }

  // ---- letreiros ----

  private signs(c: CanvasRenderingContext2D, g: GameView, sure: GameView, me: number, names: string[], now: number, rect: Rect) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const [vw, vh] = [innerWidth, innerHeight];
    if (c.canvas.width !== Math.round(vw * dpr) || c.canvas.height !== Math.round(vh * dpr)) {
      c.canvas.width = Math.round(vw * dpr);
      c.canvas.height = Math.round(vh * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, vw, vh);
    const v = new THREE.Vector3();
    const spot = (x: number, y: number, z: number) => {
      v.set(x, y, z).project(this.cam);
      return [((v.x + 1) / 2) * vw, ((1 - v.y) / 2) * vh] as const;
    };
    const unit = spot(1, 0, 0)[0] - spot(0, 0, 0)[0];
    const text = Math.max(10, Math.min(17, unit * 0.27));
    c.font = `600 ${text}px "Fredoka Variable", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    g.players.forEach((p, i) => {
      const q = this.players[i];
      if (!q || !p.active || !sure.players[i].alive || (p.ghost > 0 && i !== me)) return;
      const [sx, sy] = spot(q.x, q.tall, q.z + 0.62);
      const name = names[i] ?? '';
      const w = c.measureText(name).width + text;
      const x = Math.min(vw - w / 2 - 2, Math.max(w / 2 + 2, sx));
      c.beginPath();
      c.roundRect(x - w / 2, sy - text * 0.72, w, text * 1.44, text * 0.5);
      c.fillStyle = i === me ? COLORS[i] : 'rgba(20,12,30,.78)';
      c.fill();
      c.fillStyle = i === me ? INK : '#fff';
      c.fillText(name, x, sy + 0.5);
    });
    const k = rect.w / 1088;
    this.pops = this.pops.filter((p) => now - p.at < 1200);
    for (const p of this.pops) {
      const age = (now - p.at) / 1200;
      const [x, y] = spot(p.x, 1.5 + age, p.z);
      c.globalAlpha = Math.min(1, (1 - age) * 3);
      poster(c, p.text, Math.min(vw - 80, Math.max(80, x)), y, Math.max(17, 30 * k) * Math.min(1, age * 8 + 0.3), p.color, -0.04);
      c.globalAlpha = 1;
    }
    headline(c, g, names, rect.x + rect.w / 2, rect.y + rect.h / 2 - 14, k);
  }

  /** Mede o ritmo e baixa a resolução; em último caso, tira as sombras. */
  private pace(wait: number) {
    // Montar o palco e voltar de outra aba não contam como lentidão.
    if (this.fixed || document.hidden || wait > 3 || performance.now() < this.settle) return;
    this.frames++;
    this.slow += wait;
    if (this.frames < 90 && this.slow < 4) return;
    const mean = this.slow / this.frames;
    this.frames = this.slow = 0;
    if (mean < 0.0225) return;
    // Sem placa de vídeo, não há ajuste que salve.
    if (mean > 0.15) return this.give();
    if (this.ratio > 0.75) this.ratio = Math.max(0.7, this.ratio * 0.84);
    else if (this.sun.castShadow) this.sun.castShadow = false;
    else if (mean > 0.04) this.give();
  }
}

/** Os mesmos bonecos nas fichas da página, em quadros pequenos. */
class Portraits {
  private gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(18, 1, 10, 2000);
  private cast: (Star3D | undefined)[] = [];
  constructor() {
    this.gl.toneMapping = THREE.NeutralToneMapping;
    this.gl.setPixelRatio(1);
    this.scene.environment = new THREE.PMREMGenerator(this.gl).fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    castLights(this.scene);
  }
  close() {
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
  draw(el: HTMLCanvasElement, star: number, act: Act, head: boolean) {
    const s = (this.cast[star] ??= (() => {
      const n = new Star3D(star);
      this.scene.add(n.root);
      return n;
    })());
    this.cast.forEach((o) => o && (o.root.visible = o === s));
    s.root.rotation.set(0.04, head ? 0.16 : 0.12, 0);
    s.act(act);
    const [w, h] = [el.width, el.height];
    this.gl.setSize(w, h, false);
    const [tall, middle] = head ? [90, 84] : [158, 69];
    this.cam.aspect = w / h;
    // O boneco cabe na altura e também na largura.
    const need = Math.max(tall, (head ? 90 : 116) / this.cam.aspect);
    this.cam.position.set(0, middle + 24, need / 2 / Math.tan((9 * Math.PI) / 180));
    this.cam.lookAt(0, middle, 0);
    this.cam.updateProjectionMatrix();
    this.gl.render(this.scene, this.cam);
    const c = el.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.drawImage(this.gl.domElement, 0, 0);
  }
}
