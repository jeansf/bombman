import { engine, inputOf, MAX_PLAYERS, pack, TICK, type Event, type GameView, type RoundConfig } from './engine.ts';
import type { Session } from './net.ts';
import type { ServerMsg } from './room.ts';

/** Além disso a ligação está ruim demais para adivinhar. */
const AHEAD = 40;

/**
 * A partida nesta tela. Quem criou a sala mostra a partida confirmada. Os outros refazem a confirmada com
 * os passos que chegam e correm na frente com os próprios comandos, para o boneco responder na hora.
 */
export class Match {
  private session: Session;
  private me: number;
  private read: () => number;
  private seq = 0;
  private base = 0;
  private made = 0;
  private pending: number[] = [];
  private unsent: number[] = [];
  private last = 0;
  private tick = 0;
  private waiting = false;
  onEvents: (e: Event[]) => void = () => {};

  constructor(session: Session, me: number, read: () => number) {
    this.session = session;
    this.me = me;
    this.read = read;
  }

  begin(config: RoundConfig, state?: string) {
    if (!this.session.host) {
      engine.start(config);
      if (state) engine.load(state);
      this.tick = engine.confirmed().tick;
    }
    this.pending = [];
    this.unsent = [];
    this.last = 0;
    this.waiting = false;
    this.base = performance.now();
    this.made = 0;
  }

  frames(m: Extract<ServerMsg, { t: 'f' }>) {
    m.f.forEach((frame, i) => {
      const n = m.n + i;
      if (n <= this.tick || this.waiting) return;
      if (n !== this.tick + 1) return this.lost();
      this.tick = n;
      this.last = frame;
      this.onEvents(engine.step(frame));
    });
    // `seq` é o último comando feito; os que já entraram saem da fila.
    this.pending.splice(0, Math.max(0, this.pending.length - (this.seq - m.a)));
    if (m.c !== undefined && !this.waiting && m.c !== engine.checksum()) this.lost();
  }

  private lost() {
    this.waiting = true;
    this.session.send({ t: 'resync' });
  }

  /** Chamado pelo relógio, muitas vezes por segundo. */
  run(now: number) {
    if (this.session.host) return this.session.run(now, this.read, this.onEvents);
    if (now - this.base > (this.made + 20) * TICK) this.base = now - (this.made + 1) * TICK;
    while (now - this.base >= (this.made + 1) * TICK) {
      this.made++;
      this.seq++;
      const key = this.read();
      this.pending.push(key);
      this.unsent.push(key);
      if (this.pending.length > AHEAD) this.pending.shift();
      if (this.seq % 2 === 0) {
        this.session.send({ t: 'i', s: this.seq, k: this.unsent });
        this.unsent = [];
      }
    }
  }

  view(): { now: GameView; sure: GameView } {
    const sure = engine.confirmed();
    if (this.session.host || sure.phase === 2) return { now: sure, sure };
    engine.fork();
    // Dos outros só se supõe que continuam andando para onde iam.
    const others = Array.from({ length: MAX_PLAYERS }, (_, i) => inputOf(this.last, i));
    for (const key of this.pending) {
      others[this.me] = key;
      engine.predict(pack(others));
    }
    return { now: engine.predicted(), sure };
  }
}

/** Relógio que não dorme quando a aba fica escondida: roda num worker. */
export function clock(run: () => void): () => void {
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 5)'], { type: 'text/javascript' }));
  const worker = new Worker(url);
  worker.onmessage = run;
  return () => {
    worker.terminate();
    URL.revokeObjectURL(url);
  };
}
