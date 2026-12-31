import wasmUrl from './engine.wasm?url';

/** Medidas iguais às do motor (`engine/src/game.rs`). */
export const W = 17;
export const H = 13;
export const CELLS = W * H;
export const UNIT = 256;
export const MAX_PLAYERS = 5;
export const TICK = 1000 / 60;
export const COUNTDOWN = 180;
export const ENDING = 210;
export const COOLDOWN = 600;
export const TRAP = { cycle: 600, warn: 390, open: 480 };

export const KEY = { bomb: 8, show: 16, detonate: 32 };
export const EV = {
  bomb: 1, boom: 2, item: 3, out: 4, show: 5, kick: 6, shield: 7, portal: 8, fall: 9, tomato: 10, splat: 11, end: 12, go: 13, slip: 14, last: 15, cart: 16,
} as const;
export type Event = readonly [kind: number, a: number, b: number, c: number];

export interface RoundConfig { seed: number; map: number; stars: number[]; limit: number; audience: boolean }

interface Exports {
  memory: WebAssembly.Memory;
  start(seed: number, map: number, count: number, stars: number, limit: number, audience: number): void;
  step(frame: number): number;
  events(): number;
  fork(): void;
  predict(frame: number): void;
  think(who: number, level: number): number;
  state(): number;
  state_len(): number;
  view(which: number): number;
  view_len(): number;
  checksum(): number;
}
let wasm: Exports;

export async function loadEngine() {
  const bytes = await (await fetch(wasmUrl)).arrayBuffer();
  wasm = (await WebAssembly.instantiate(bytes)).instance.exports as unknown as Exports;
}

const PLAYER = ['x', 'y', 'active', 'alive', 'star', 'dir', 'walk', 'bombs', 'range', 'speed', 'kick', 'shield', 'remote', 'disco', 'pierce',
  'micoKind', 'dashDir', 'kos', 'portal', 'prev', 'cooldown', 'invuln', 'ghost', 'dizzy', 'slow', 'mico', 'coffee', 'dash', 'stun', 'gone'] as const;
const BOMB = ['x', 'y', 'on', 'owner', 'fuse', 'fly', 'remote', 'disco', 'pierce', 'gift', 'range'] as const;
const TOMATO = ['x', 'y', 'on', 'dir'] as const;
const CART = ['x', 'y', 'on', 'dir', 'rider', 'left', 'wait', 'speed'] as const;
const PEEL = ['cell', 'on', 'owner'] as const;
export type PlayerView = Record<(typeof PLAYER)[number], number>;
export type BombView = Record<(typeof BOMB)[number], number>;
export type TomatoView = Record<(typeof TOMATO)[number], number>;
export type CartView = Record<(typeof CART)[number], number>;
/** Casa com trilho, no chão. */
export const RAIL = 7;
/** Alcance do fogo dourado. */
export const FULL = 16;
export type PeelView = Record<(typeof PEEL)[number], number>;

export interface GameView {
  tick: number;
  /** 0 contagem, 1 valendo, 2 acabou. */
  phase: number;
  winner: number;
  map: number;
  limit: number;
  ending: number;
  timeStop: number;
  stopX: number;
  stopY: number;
  /** O carrinho da mina. `rider` é o lugar de quem dirige, mais um; `left`, quanto falta da volta. */
  cart: CartView;
  players: PlayerView[];
  bombs: BombView[];
  tomatoes: TomatoView[];
  peels: PeelView[];
  tiles: Int32Array;
  floor: Int32Array;
  items: Int32Array;
  flame: Int32Array;
  flameDirs: Int32Array;
  burn: Int32Array;
}

function read(which: 0 | 1): GameView {
  const v = new Int32Array(wasm.memory.buffer, wasm.view(which), wasm.view_len()).slice();
  let at = 12;
  const rows = <K extends string>(count: number, keys: readonly K[]) => Array.from({ length: count }, () => {
    const o = {} as Record<K, number>;
    for (const k of keys) o[k] = v[at++];
    return o;
  });
  const grid = () => v.subarray(at, (at += CELLS));
  return {
    tick: v[0], phase: v[1], winner: v[2], map: v[3], limit: v[4], ending: v[6], timeStop: v[7], stopX: v[8], stopY: v[9],
    cart: rows(1, CART)[0],
    players: rows(MAX_PLAYERS, PLAYER),
    bombs: rows(48, BOMB).filter((b) => b.on),
    tomatoes: rows(8, TOMATO).filter((t) => t.on),
    peels: rows(8, PEEL).filter((p) => p.on),
    tiles: grid(), floor: grid(), items: grid(), flame: grid(), flameDirs: grid(), burn: grid(),
  };
}

/** Os comandos dos cinco num número só, 6 bits para cada. */
export const pack = (inputs: readonly number[]) => inputs.reduce((f, v, i) => f | ((v & 63) << (6 * i)), 0) >>> 0;
export const inputOf = (frame: number, who: number) => (frame >>> (6 * who)) & 63;

export const engine = {
  start(c: RoundConfig) {
    const stars = c.stars.reduce((n, s, i) => n | (s << (4 * i)), 0);
    wasm.start(c.seed, c.map, c.stars.length, stars, c.limit, c.audience ? 1 : 0);
  },
  step(frame: number): Event[] {
    const n = wasm.step(frame);
    const raw = new Int32Array(wasm.memory.buffer, wasm.events(), n * 4);
    return Array.from({ length: n }, (_, i) => [raw[i * 4], raw[i * 4 + 1], raw[i * 4 + 2], raw[i * 4 + 3]] as const);
  },
  fork: () => wasm.fork(),
  predict: (frame: number) => wasm.predict(frame),
  think: (who: number, level: number) => wasm.think(who, level),
  confirmed: () => read(0),
  predicted: () => read(1),
  checksum: () => wasm.checksum() >>> 0,
  save(): string {
    let s = '';
    for (const b of new Uint8Array(wasm.memory.buffer, wasm.state(), wasm.state_len())) s += String.fromCharCode(b);
    return btoa(s);
  },
  load(text: string) {
    const raw = atob(text);
    if (raw.length !== wasm.state_len()) throw new Error('As versões do jogo são diferentes. Recarregue a página.');
    new Uint8Array(wasm.memory.buffer, wasm.state(), raw.length).set(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
    wasm.fork();
  },
};
