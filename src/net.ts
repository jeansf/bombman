import { Peer, type DataConnection } from 'peerjs';
import type { Event } from './engine.ts';
import { cleanName, Room, type Client, type ClientMsg, type ServerMsg } from './room.ts';

/**
 * Ligação entre os jogadores, sem servidor próprio. Quem cria a sala atende num endereço feito do código
 * dela, e os outros se ligam direto a esse navegador por WebRTC. O serviço público do PeerJS só
 * apresenta um ao outro; a partida não passa por ele.
 */
const PREFIX = 'pavio-pop-1-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
const BEAT = 2000;
const DEAD = 9000;
const DIAL = 9000;
const MAX_LINKS = 10;

type Up = ClientMsg | { t: 'hello'; key: string; name: string; star: number } | { t: 'ping'; at: number };
type Down = ServerMsg | { t: 'pong'; at: number };

export interface Session {
  readonly host: boolean;
  /** Ida e volta até quem criou a sala, em ms. */
  ping: number;
  send(m: ClientMsg): void;
  /** Só faz algo em quem criou a sala: avança a partida. */
  run(now: number, own: () => number, each: (e: Event[]) => void): void;
  close(): void;
}
export interface Hooks {
  message(m: ServerMsg): void;
  /** Aviso de ligação; `null` quando está tudo bem. */
  status(text: string | null): void;
}
export interface Me { name: string; star: number }

/** A identidade fica na aba: duas abas são duas pessoas, e recarregar volta ao mesmo lugar. */
function identity(): string {
  let key = sessionStorage.getItem('eu');
  if (!key) sessionStorage.setItem('eu', (key = crypto.randomUUID()));
  return key;
}

class Link {
  heard = Date.now();
  budget = 0;
  onMessage: (m: never) => void = () => {};
  onClose: () => void = () => {};
  private conn: DataConnection;
  private over = false;

  constructor(conn: DataConnection) {
    this.conn = conn;
    conn.on('data', (raw) => {
      this.heard = Date.now();
      if (typeof raw !== 'string' || raw.length > 60_000 || this.over) return;
      let msg: unknown;
      try { msg = JSON.parse(raw); } catch { return; }
      if (typeof msg === 'object' && msg !== null) this.onMessage(msg as never);
    });
    conn.on('close', () => this.close());
    conn.on('error', () => this.close());
  }
  send(m: Up | Down) {
    if (this.conn.open) void this.conn.send(JSON.stringify(m));
  }
  close() {
    if (this.over) return;
    this.over = true;
    this.onClose();
    this.conn.close();
  }
}

/** Mantém o endereço no serviço. As ligações já abertas não dependem disso. */
function stay(peer: Peer) {
  peer.on('disconnected', () => setTimeout(() => {
    if (!peer.destroyed && peer.disconnected) peer.reconnect();
  }, 3000));
}

abstract class Local implements Session {
  readonly host = true;
  ping = 0;
  protected room: Room | null = null;
  protected me: Client | null = null;
  protected hooks: Hooks;

  constructor(hooks: Hooks) {
    this.hooks = hooks;
  }
  /** Os avisos saem logo depois, nunca durante: a página ainda pode estar guardando esta sessão. */
  protected sit(code: string, who: Me) {
    this.room = new Room(code);
    this.me = { key: identity(), send: (m) => { const copy = structuredClone(m); queueMicrotask(() => this.room && this.hooks.message(copy)); } };
    this.room.join(this.me, who.name, who.star);
  }
  send(m: ClientMsg) {
    if (this.room && this.me) this.room.handle(this.me, m);
  }
  run(now: number, own: () => number, each: (e: Event[]) => void) {
    if (!this.room) return;
    this.room.own = own;
    this.room.run(now, each);
  }
  abstract close(): void;
}

/** Treino: só a sala, sem rede. */
export class Solo extends Local {
  constructor(who: Me, levels: number[], hooks: Hooks) {
    super(hooks);
    this.sit('', who);
    for (const level of levels) this.send({ t: 'bot', level });
  }
  close() {
    this.room = null;
  }
}

export class Host extends Local {
  private peer: Peer | null = null;
  private links = new Set<Link>();
  private beat: ReturnType<typeof setInterval> | undefined;
  private closed = false;
  private who: Me;

  constructor(who: Me, hooks: Hooks) {
    super(hooks);
    this.who = who;
    hooks.status('Abrindo a sala…');
    this.open(0);
  }

  private open(tries: number) {
    if (this.closed) return;
    const code = Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
    const peer = new Peer(PREFIX + code, { debug: 0, config: ICE });
    this.peer = peer;
    let settled = false;
    const again = () => {
      if (settled) return;
      settled = true;
      clearTimeout(slow);
      peer.destroy();
      if (this.closed) return;
      if (tries < 4) setTimeout(() => this.open(tries + 1), 500);
      else this.hooks.message({ t: 'out', text: 'Não deu para abrir a sala. Confira a internet e tente de novo.' });
    };
    const slow = setTimeout(again, 12_000);
    peer.on('error', again);
    peer.on('open', () => {
      if (settled || this.closed) return;
      settled = true;
      clearTimeout(slow);
      this.hooks.status(null);
      this.sit(code, this.who);
      this.beat = setInterval(() => {
        for (const l of this.links) {
          l.budget = 0;
          if (Date.now() - l.heard > DEAD) l.close();
        }
      }, BEAT);
    });
    peer.on('connection', (c) => this.answer(c));
    stay(peer);
  }

  private answer(conn: DataConnection) {
    if (this.links.size >= MAX_LINKS) return conn.close();
    const link = new Link(conn);
    let client: Client | null = null;
    this.links.add(link);
    link.onClose = () => {
      this.links.delete(link);
      if (client) this.room?.drop(client);
    };
    link.onMessage = (m: Up) => {
      // Bem acima do que um jogo normal manda em dois segundos.
      if (!this.room || ++link.budget > 400) return;
      if (m.t === 'ping') return link.send({ t: 'pong', at: m.at });
      if (m.t !== 'hello') return void (client && this.room.handle(client, m));
      if (client || typeof m.key !== 'string' || m.key.length > 64 || m.key === this.me!.key || m.key.includes(':')) return;
      const guest: Client = { key: m.key, send: (x) => link.send(x) };
      const refused = this.room.join(guest, cleanName(m.name), m.star);
      if (refused) link.send({ t: 'out', text: refused });
      else client = guest;
    };
  }

  close() {
    this.closed = true;
    clearInterval(this.beat);
    this.room = null;
    for (const l of this.links) l.send({ t: 'out', text: 'Quem criou a sala encerrou o festival.' });
    setTimeout(() => this.peer?.destroy(), 400);
  }
}

export class Guest implements Session {
  readonly host = false;
  ping = 0;
  private peer: Peer | null = null;
  private link: Link | null = null;
  private closed = false;
  private seated = false;
  private tries = 0;
  private beat: ReturnType<typeof setInterval>;
  private code: string;
  private who: Me;
  private hooks: Hooks;

  constructor(code: string, who: Me, hooks: Hooks) {
    this.code = code;
    this.who = who;
    this.hooks = hooks;
    hooks.status('Entrando na sala…');
    this.beat = setInterval(() => {
      if (!this.link) return;
      if (Date.now() - this.link.heard > DEAD) this.link.close();
      else this.link.send({ t: 'ping', at: performance.now() });
    }, BEAT);
    this.dial();
  }

  private dial() {
    if (this.closed) return;
    // Endereço novo a cada tentativa: o antigo pode ter ficado preso numa rede que mudou.
    this.peer?.destroy();
    const peer = new Peer(crypto.randomUUID(), { debug: 0, config: ICE });
    this.peer = peer;
    let done = false;
    const fail = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      peer.destroy();
      this.retry();
    };
    const timer = setTimeout(fail, DIAL);
    peer.on('error', fail);
    peer.on('open', () => {
      if (done) return;
      const conn = peer.connect(PREFIX + this.code, { reliable: true });
      conn.on('open', () => {
        if (done || this.closed) return;
        done = true;
        clearTimeout(timer);
        this.meet(new Link(conn));
      });
      conn.on('error', fail);
      conn.on('close', fail);
    });
  }

  private meet(link: Link) {
    this.link = link;
    link.onClose = () => {
      if (this.link !== link) return;
      this.link = null;
      this.retry();
    };
    link.onMessage = (m: Down) => {
      if (m.t === 'pong') {
        this.ping = Math.round(performance.now() - m.at);
        return;
      }
      if (m.t === 'out') this.close(false);
      if (m.t === 'room') {
        this.seated = true;
        this.tries = 0;
        this.hooks.status(null);
      }
      this.hooks.message(m);
    };
    link.send({ t: 'hello', key: identity(), name: this.who.name, star: this.who.star });
    link.send({ t: 'ping', at: performance.now() });
  }

  private retry() {
    if (this.closed) return;
    this.tries++;
    if (this.tries >= (this.seated ? 12 : 4)) {
      this.close();
      return this.hooks.message({ t: 'out', text: `Não achei a sala ${this.code}. Confira o código e se quem criou está com o jogo aberto.` });
    }
    this.hooks.status(this.seated ? 'A ligação caiu. Tentando voltar…' : 'Entrando na sala…');
    setTimeout(() => this.dial(), Math.min(800 * this.tries, 4000));
  }

  send(m: ClientMsg) {
    this.link?.send(m);
  }
  run() {}
  close(tell = true) {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.beat);
    if (tell) this.link?.send({ t: 'leave' });
    setTimeout(() => this.peer?.destroy(), 400);
  }
}
