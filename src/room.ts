import { ENDING, engine, MAX_PLAYERS, pack, TICK, type Event, type RoundConfig } from './engine.ts';
import { MAPS, STARS } from './data.ts';

/**
 * A sala. Roda só no navegador de quem a criou: junta os comandos de todos, um passo de cada vez, e
 * devolve a lista pronta. Como o motor é exato, cada navegador refaz a mesma partida a partir dela.
 */
export interface Options {
  /** Rodadas para ganhar o festival. */
  goal: number;
  /** Palco fixo, ou -1 para sortear. */
  map: number;
  /** Segundos até a prorrogação. */
  time: number;
  /** Quem sai atira tomates. */
  audience: boolean;
}
export type ClientMsg =
  | { t: 'i'; s: number; k: number[] }
  | { t: 'resync' }
  | { t: 'star'; star: number }
  | { t: 'name'; name: string }
  | { t: 'options'; options: Options }
  | { t: 'bot'; level: number }
  | { t: 'kick'; seat: number }
  | { t: 'start' }
  | { t: 'lobby' }
  | { t: 'leave' };
export interface SeatInfo { name: string; star: number; bot: number | null; online: boolean; score: number }
export type Phase = 'lobby' | 'play' | 'podium';
export type ServerMsg =
  | { t: 'room'; code: string; me: number; seats: SeatInfo[]; options: Options; phase: Phase; round: number; champion: number }
  | { t: 'round'; config: RoundConfig; round: number; state?: string }
  /** Passos seguidos a partir de `n`; `a` é o último comando de quem recebe que já entrou. */
  | { t: 'f'; n: number; f: number[]; a: number; c?: number }
  | { t: 'out'; text: string };

export interface Client { key: string; send(m: ServerMsg): void }
interface Seat { key: string; name: string; star: number; bot: number | null; score: number }
interface Queue { inputs: number[]; first: number; ack: number; last: number }

const BOT_NAMES = ['Bis', 'Playback', 'Refrão', 'Karaokê', 'Tietê'];
export const cleanName = (s: unknown) => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 14) || 'Fã';
const int = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;

export class Room {
  readonly code: string;
  private seats: Seat[] = [];
  private options: Options = { goal: 3, map: -1, time: 120, audience: true };
  private phase: Phase = 'lobby';
  private round = 0;
  private champion = -1;
  private clients = new Map<string, Client>();
  private queues = new Map<string, Queue>();
  private config: RoundConfig | null = null;
  /** Quantos lugares estão na rodada em andamento; quem chegou depois espera a próxima. */
  private playing = 0;
  private tick = 0;
  private base = 0;
  private batch: number[] = [];
  private mapBag: number[] = [];
  /** Comando de quem criou a sala, lido na hora, sem fila. */
  own: () => number = () => 0;

  constructor(code: string) {
    this.code = code;
  }

  // ---- entrar e sair ----

  join(client: Client, name: string, star: unknown): string | null {
    let seat = this.seats.find((s) => s.key === client.key);
    if (!seat) {
      if (this.seats.length >= MAX_PLAYERS) return 'A sala está cheia: já são cinco.';
      seat = { key: client.key, name: '', star: 0, bot: null, score: 0 };
      seat.star = this.freeStar(star);
      this.seats.push(seat);
    }
    this.rename(seat, name);
    const old = this.clients.get(client.key);
    if (old && old !== client) old.send({ t: 'out', text: 'O jogo foi aberto em outra aba.' });
    this.clients.set(client.key, client);
    this.queues.set(client.key, { inputs: [], first: 1, ack: 0, last: 0 });
    this.changed();
    if (this.phase === 'play') this.sync(client);
    return null;
  }

  private rename(seat: Seat, name: unknown) {
    const wanted = cleanName(name);
    let unique = wanted;
    for (let n = 2; this.seats.some((s) => s !== seat && s.name === unique); n++) unique = `${wanted} ${n}`;
    seat.name = unique;
  }

  /** O astro pedido ou, se já tem dono, o próximo livre. */
  private freeStar(wanted: unknown, except?: Seat) {
    let star = int(wanted, STARS.length) ? wanted : Math.floor(Math.random() * STARS.length);
    while (this.seats.some((s) => s !== except && s.star === star)) star = (star + 1) % STARS.length;
    return star;
  }

  drop(client: Client) {
    if (this.clients.get(client.key) !== client) return;
    this.clients.delete(client.key);
    this.queues.delete(client.key);
    this.changed();
    // Na espera, quem não volta logo perde o lugar. Na partida, o computador segura até a pessoa voltar.
    setTimeout(() => {
      if (this.phase !== 'play' && !this.clients.has(client.key)) this.remove(client.key);
    }, 10_000);
  }

  private remove(key: string) {
    const seat = this.seats.find((s) => s.key === key);
    this.clients.delete(key);
    this.queues.delete(key);
    if (!seat) return;
    // No meio da rodada a ordem dos lugares não pode mudar.
    if (this.phase === 'play') seat.key = `foi:${crypto.randomUUID()}`;
    else this.seats.splice(this.seats.indexOf(seat), 1);
    this.changed();
  }

  // ---- pedidos ----

  handle(client: Client, msg: ClientMsg) {
    const me = this.seats.findIndex((s) => s.key === client.key);
    if (me < 0) return;
    const seat = this.seats[me];
    switch (msg.t) {
      case 'i': {
        const q = this.queues.get(client.key);
        if (!q || !Number.isInteger(msg.s) || !Array.isArray(msg.k) || msg.k.length > 60 || !msg.k.every((k) => int(k, 64))) return;
        // `s` é o número do último da lista.
        const from = msg.s - msg.k.length + 1;
        if (q.inputs.length === 0) q.first = from;
        q.inputs.push(...msg.k);
        if (q.inputs.length > 120) {
          q.first += q.inputs.length - 120;
          q.inputs.splice(0, q.inputs.length - 120);
        }
        return;
      }
      case 'resync':
        if (this.phase === 'play') this.sync(client);
        return;
      case 'leave':
        return this.remove(client.key);
      case 'star':
        if (this.phase === 'play') return;
        seat.star = this.freeStar(msg.star, seat);
        return this.changed();
      case 'name':
        this.rename(seat, msg.name);
        return this.changed();
    }
    if (me !== 0) return;
    switch (msg.t) {
      case 'options': {
        const o = msg.options;
        if (![1, 2, 3, 5].includes(o?.goal) || !(o.map === -1 || int(o.map, MAPS.length)) || ![60, 120, 180].includes(o.time)) return;
        this.options = { goal: o.goal, map: o.map, time: o.time, audience: o.audience === true };
        break;
      }
      case 'bot': {
        if (this.phase !== 'lobby' || this.seats.length >= MAX_PLAYERS || ![0, 1, 2].includes(msg.level)) return;
        const name = BOT_NAMES.find((n) => !this.seats.some((s) => s.name === n)) ?? 'Robô';
        this.seats.push({ key: `robo:${crypto.randomUUID()}`, name, star: this.freeStar(null), bot: msg.level, score: 0 });
        break;
      }
      case 'kick': {
        const target = this.seats[msg.seat];
        if (this.phase !== 'lobby' || !target || msg.seat === 0) return;
        this.clients.get(target.key)?.send({ t: 'out', text: 'Quem criou a sala tirou você do palco.' });
        return this.remove(target.key);
      }
      case 'start':
        if (this.phase === 'play' || this.seats.length < 2) return;
        this.seats.forEach((s) => (s.score = 0));
        this.round = 0;
        this.champion = -1;
        return this.nextRound();
      case 'lobby':
        if (this.phase !== 'podium') return;
        this.phase = 'lobby';
        this.tidy();
        break;
      default:
        return;
    }
    this.changed();
  }

  /** Libera os lugares de quem foi embora. */
  private tidy() {
    this.seats = this.seats.filter((s) => s.bot !== null || this.clients.has(s.key));
  }

  // ---- partida ----

  private nextRound() {
    this.tidy();
    if (this.seats.length < 2) {
      this.phase = 'lobby';
      this.config = null;
      return this.changed();
    }
    if (this.mapBag.length === 0) this.mapBag = MAPS.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.round++;
    this.phase = 'play';
    this.playing = this.seats.length;
    this.config = {
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      map: this.options.map < 0 ? this.mapBag.pop()! : this.options.map,
      stars: this.seats.map((s) => s.star),
      limit: this.options.time * 60,
      audience: this.options.audience,
    };
    this.tick = 0;
    this.batch = [];
    this.base = performance.now();
    engine.start(this.config);
    for (const q of this.queues.values()) q.inputs = [];
    this.changed();
    for (const c of this.clients.values()) c.send({ t: 'round', config: this.config, round: this.round });
  }

  private sync(client: Client) {
    this.flush();
    client.send({ t: 'round', config: this.config!, round: this.round, state: engine.save() });
  }

  private take(seat: Seat): number {
    const q = this.queues.get(seat.key);
    if (!q) return -1;
    if (q.inputs.length === 0) return q.last;
    let key = q.inputs.shift()!;
    q.ack = q.first++;
    // Fila grande é atraso: junta dois comandos num passo, sem perder botão apertado.
    if (q.inputs.length > 5) {
      const more = q.inputs.shift()!;
      q.ack = q.first++;
      key = (more & 7) | ((key | more) & ~7);
    }
    q.last = key;
    return key;
  }

  /** Chamado pelo relógio, muitas vezes por segundo. Devolve o que aconteceu, para esta tela. */
  run(now: number, each: (events: Event[]) => void) {
    if (this.phase !== 'play') return;
    // Aba parada pelo sistema: retoma de onde estava, sem correr atrás.
    if (now - this.base > (this.tick + 20) * TICK) this.base = now - (this.tick + 1) * TICK;
    while (this.phase === 'play' && now - this.base >= (this.tick + 1) * TICK) {
      const inputs = this.seats.slice(0, this.playing).map((s, i) => {
        if (s.bot !== null) return engine.think(i, s.bot);
        if (i === 0) return this.own();
        const key = this.take(s);
        return key < 0 ? engine.think(i, 1) : key;
      });
      const frame = pack(inputs);
      this.tick++;
      const events = engine.step(frame);
      this.batch.push(frame);
      if (this.tick % 2 === 0) this.flush(this.tick % 120 === 0);
      each(events);
      if (this.tick % 30 === 0) this.checkEnd();
    }
  }

  private flush(check = false) {
    if (this.batch.length === 0) return;
    const n = this.tick - this.batch.length + 1;
    const c = check ? engine.checksum() : undefined;
    for (const client of this.clients.values()) client.send({ t: 'f', n, f: this.batch, a: this.queues.get(client.key)?.ack ?? 0, c });
    this.batch = [];
  }

  private checkEnd() {
    const g = engine.confirmed();
    if (g.phase !== 2 || g.ending < ENDING) return;
    this.flush();
    const seat = this.seats[g.winner];
    if (seat) {
      seat.score++;
      if (seat.score >= this.options.goal) {
        this.phase = 'podium';
        this.champion = g.winner;
        return this.changed();
      }
    }
    this.nextRound();
  }

  private changed() {
    const seats = this.seats.map((s) => ({ name: s.name, star: s.star, bot: s.bot, online: s.bot !== null || this.clients.has(s.key), score: s.score }));
    for (const c of this.clients.values()) {
      c.send({ t: 'room', code: this.code, me: this.seats.findIndex((s) => s.key === c.key), seats, options: this.options, phase: this.phase, round: this.round, champion: this.champion });
    }
  }
}
