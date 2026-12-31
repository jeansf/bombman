import { KEY } from './engine.ts';

/** Teclado, toque e controle viram o mesmo comando: direção (1 cima, 2 direita, 3 baixo, 4 esquerda) e botões. */
const DIR: Record<string, number> = {
  ArrowUp: 1, KeyW: 1, ArrowRight: 2, KeyD: 2, ArrowDown: 3, KeyS: 3, ArrowLeft: 4, KeyA: 4,
};
const BUTTON: Record<string, number> = {
  Space: KEY.bomb, KeyJ: KEY.bomb, Enter: KEY.bomb,
  ShiftLeft: KEY.show, ShiftRight: KEY.show, KeyE: KEY.show, KeyK: KEY.show,
  KeyQ: KEY.detonate, KeyL: KEY.detonate,
};

/** Do gesto às direções que ele pede: a principal e, na diagonal, também a outra. */
function compass(x: number, y: number, before: number): number[] {
  const [ax, ay] = [Math.abs(x), Math.abs(y)];
  // Quem já ia de lado continua de lado até o gesto mudar de verdade: a mão treme.
  const flat = before === 2 || before === 4 ? ax * 1.35 > ay : before ? ax > ay * 1.35 : ax > ay;
  const [h, v] = [x > 0 ? 2 : 4, y > 0 ? 3 : 1];
  const both = Math.min(ax, ay) > Math.max(ax, ay) * 0.5;
  return flat ? (both ? [h, v] : [h]) : both ? [v, h] : [v];
}

export class Input {
  active = false;
  /** Dá para andar nessa direção agora? Quem sabe é a partida. */
  open: (dir: number) => boolean = () => true;
  /** Direções seguradas; vale a mais nova. */
  private held: string[] = [];
  private buttons = new Set<string>();
  /** Apertos rápidos demais para o passo do jogo não podem se perder. */
  private taps = 0;
  private touch: number[] = [];
  private stickDir = 0;
  private touchButtons = 0;

  constructor() {
    addEventListener('keydown', (e) => {
      if (!this.active || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, select, dialog')) return;
      if (!(e.code in DIR) && !(e.code in BUTTON)) return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.code in DIR) this.held = [...this.held.filter((c) => c !== e.code), e.code];
      else {
        this.buttons.add(e.code);
        this.taps |= BUTTON[e.code];
      }
    });
    addEventListener('keyup', (e) => {
      this.held = this.held.filter((c) => c !== e.code);
      this.buttons.delete(e.code);
    });
    addEventListener('blur', () => this.clear());
  }

  clear() {
    this.held = [];
    this.buttons.clear();
    this.touch = [];
    this.taps = this.touchButtons = 0;
  }

  read = (): number => {
    if (!this.active) return 0;
    let want = this.touch.length ? this.touch : this.held.map((c) => DIR[c]).reverse();
    let bits = this.taps | this.touchButtons;
    this.taps = 0;
    for (const b of this.buttons) bits |= BUTTON[b];
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (pad) {
      const [x = 0, y = 0] = pad.axes;
      const on = (i: number) => pad.buttons[i]?.pressed;
      if (Math.hypot(x, y) > 0.45) want = compass(x, y, this.stickDir);
      this.stickDir = want[0] ?? 0;
      const cross = [[12, 1], [15, 2], [13, 3], [14, 4]].filter(([b]) => on(b)).map(([, d]) => d);
      if (cross.length) want = cross;
      if (on(0)) bits |= KEY.bomb;
      if (on(1) || on(5)) bits |= KEY.show;
      if (on(2) || on(4)) bits |= KEY.detonate;
    }
    // Vale a direção mais nova; se ela dá numa parede, segue pela outra até a esquina aparecer.
    const [first = 0, ...rest] = want;
    const dir = !first || this.open(first) ? first : (rest.find((d) => d % 2 !== first % 2 && this.open(d)) ?? first);
    return dir | bits;
  };

  /** Direcional que nasce onde o dedo encosta, na metade esquerda; botões à direita. */
  mountTouch(stick: HTMLElement, buttons: HTMLElement) {
    let id = -1;
    let origin = { x: 0, y: 0 };
    const knob = stick.querySelector<HTMLElement>('.knob')!;
    const base = stick.querySelector<HTMLElement>('.base')!;
    const move = (e: PointerEvent) => {
      const [dx, dy] = [e.clientX - origin.x, e.clientY - origin.y];
      const far = Math.hypot(dx, dy);
      this.touch = far < 10 ? [] : compass(dx, dy, this.touch[0] ?? 0);
      const k = Math.min(1, 38 / (far || 1));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      // O centro acompanha o dedo que foi longe, para a volta ser rápida.
      if (far > 60) origin = { x: e.clientX - (dx / far) * 60, y: e.clientY - (dy / far) * 60 };
    };
    stick.addEventListener('pointerdown', (e) => {
      if (id >= 0) return;
      id = e.pointerId;
      stick.setPointerCapture(id);
      origin = { x: e.clientX, y: e.clientY };
      const box = stick.getBoundingClientRect();
      base.style.left = `${e.clientX - box.left}px`;
      base.style.top = `${e.clientY - box.top}px`;
      base.classList.add('on');
    });
    stick.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      this.touch = [];
      knob.style.transform = '';
      base.classList.remove('on');
      base.style.left = base.style.top = '';
    };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    for (const b of buttons.querySelectorAll<HTMLElement>('[data-key]')) {
      const bit = Number(b.dataset.key);
      b.addEventListener('pointerdown', (e) => {
        b.setPointerCapture(e.pointerId);
        this.touchButtons |= bit;
        this.taps |= bit;
      });
      const up = () => (this.touchButtons &= ~bit);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    }
  }
}
