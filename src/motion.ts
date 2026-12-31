import { H, UNIT, W, type GameView } from './engine.ts';

/**
 * O motor anda em passos de 1/60 s e a tela desenha quando pode. Aqui a posição é lida entre dois passos, num
 * relógio contínuo, e a passada nasce da distância andada. Vale para os dois desenhos, 3D e leve.
 */
export interface Track {
  /** Onde desenhar, em casas. */
  x: number;
  y: number;
  /** Velocidade, em casas por segundo. */
  vx: number;
  vy: number;
  pace: number;
  /** Fase da passada: o pé toca o chão em π/2, 3π/2… */
  step: number;
  /** 0 parado, 1 andando; no meio, arrancando ou freando. */
  gait: number;
  /** Anda contra a parede. */
  push: boolean;
  /** Um pé acabou de tocar o chão. */
  plant: boolean;
}
interface Sample { t: number; x: number; y: number }
interface Hidden extends Track { past: Sample[]; ox: number; oy: number; seen: boolean }

/** O passo mais largo possível num tique, com tudo ligado; além disso, foi correção da rede. */
const STRIDE = 0.24;
const LEAP = 1.6;

function at(past: Sample[], t: number): Sample {
  let i = past.length - 1;
  while (i > 0 && past[i - 1].t >= t) i--;
  const b = past[i];
  const a = past[i - 1];
  if (!a || t >= b.t) return b;
  const k = Math.max(0, (t - a.t) / (b.t - a.t));
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

const track = (): Hidden => ({ x: 0, y: 0, vx: 0, vy: 0, pace: 0, step: 0, gait: 0, push: false, plant: false, past: [], ox: 0, oy: 0, seen: false });

export class Motion {
  private clock = -1;
  private then = 0;
  readonly tracks: Hidden[] = Array.from({ length: 5 }, track);
  readonly cart: Hidden = track();

  begin() {
    this.clock = -1;
    for (const q of [...this.tracks, this.cart]) Object.assign(q, { past: [], ox: 0, oy: 0, vx: 0, vy: 0, pace: 0, step: 0, gait: 0, seen: false });
  }

  update(g: GameView, now: number) {
    const dt = Math.min(0.25, Math.max(0, (now - this.then) / 1000));
    this.then = now;
    // Pouco atrás do motor: assim há quase sempre dois pontos entre os quais andar.
    const goal = g.tick - 0.7;
    this.clock += dt * 60;
    if (this.clock < 0 || Math.abs(goal - this.clock) > 12) this.clock = goal;
    else this.clock = Math.min(g.tick, this.clock + (goal - this.clock) * (1 - Math.exp(-dt * 5)));
    g.players.forEach((p, i) => this.follow(this.tracks[i], p, g.tick, dt));
    this.follow(this.cart, { active: g.cart.on, x: g.cart.x, y: g.cart.y, walk: 0, dash: 0 }, g.tick, dt);
  }

  private follow(q: Hidden, p: Pick<GameView['players'][number], 'active' | 'x' | 'y' | 'walk' | 'dash'>, tick: number, dt: number) {
    if (!p.active) return void (q.seen = false);
    const fresh = { t: tick, x: p.x / UNIT, y: p.y / UNIT };
    const last = q.past.at(-1);
    let jumped = !q.seen || !last;
    if (last && !jumped) {
      const known = tick <= last.t ? at(q.past, tick) : last;
      let [dx, dy] = [fresh.x - known.x, fresh.y - known.y];
      const far = Math.hypot(dx, dy);
      const fair = tick <= last.t ? 0 : STRIDE * (tick - last.t);
      if (far > LEAP + fair) jumped = true;
      else if (far > fair + 0.001) {
        // O palpite estava errado: o caminho muda já, e o boneco escorrega até ele em vez de pular.
        [dx, dy] = [dx * (1 - fair / far), dy * (1 - fair / far)];
        for (const s of q.past) {
          s.x += dx;
          s.y += dy;
        }
        q.ox -= dx;
        q.oy -= dy;
      }
    }
    if (jumped) {
      q.past = [];
      q.ox = q.oy = 0;
    }
    q.past = q.past.filter((s) => s.t < tick && s.t > tick - 20);
    q.past.push(fresh);
    q.seen = true;

    const spot = at(q.past, this.clock);
    const calm = Math.exp(-dt * 12);
    q.ox *= calm;
    q.oy *= calm;
    const [x, y] = [spot.x + q.ox, spot.y + q.oy];
    if (dt > 0) {
      const k = 1 - Math.exp(-dt * 18);
      const [vx, vy] = jumped ? [q.vx, q.vy] : [(x - q.x) / dt, (y - q.y) / dt];
      q.vx += (vx - q.vx) * k;
      q.vy += (vy - q.vy) * k;
      q.pace = Math.hypot(q.vx, q.vy);
    }
    [q.x, q.y] = [x, y];

    const going = p.walk > 0 || p.dash > 0;
    q.push = going && q.pace < 0.5 && q.gait > 0.8;
    q.gait += ((going ? 1 : 0) - q.gait) * (1 - Math.exp(-dt * (going ? 20 : 13)));
    const before = Math.floor(q.step / Math.PI + 0.5);
    q.step += dt * (q.push ? 8 : 8 + Math.min(9, q.pace) * 2.7) * (going ? 1 : q.gait);
    q.plant = q.gait > 0.5 && Math.floor(q.step / Math.PI + 0.5) !== before;
    if (!going && q.gait < 0.02) q.step = q.gait = 0;
  }
}

// ---- esquinas ----

const MOVE = [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]];
/** A mesma conta do motor: dá para andar nessa direção daqui, seguindo reto ou contornando a quina? */
export function open(g: GameView, who: number, d: number): boolean {
  const p = g.players[who];
  if (!p?.active || !p.alive || g.cart.rider === who + 1 || p.dizzy > 0 || (p.mico > 0 && p.micoKind === 1)) return true;
  const [cx, cy] = [Math.floor(p.x / UNIT), Math.floor(p.y / UNIT)];
  const [dx, dy] = MOVE[d];
  const shut = (x: number, y: number) => {
    const [a, b] = [(x + W) % W, (y + H) % H];
    const tile = g.tiles[b * W + a];
    if (p.ghost > 0) return tile === 1 || tile === 4;
    return tile !== 0 || (!p.kick && g.bombs.some((m) => !m.fly && Math.floor(m.x / UNIT) === a && Math.floor(m.y / UNIT) === b));
  };
  if (!shut(cx + dx, cy + dy)) return true;
  const [ox, oy] = [p.x - (cx + 0.5) * UNIT, p.y - (cy + 0.5) * UNIT];
  if (ox * dx + oy * dy < 0) return true;
  const side = dx ? oy : ox;
  if (Math.abs(side) <= 30) return false;
  const s = Math.sign(side);
  const [sx, sy] = dx ? [0, s] : [s, 0];
  return !shut(cx + sx, cy + sy) && !shut(cx + sx + dx, cy + sy + dy);
}
