import '@fontsource-variable/fredoka';
import '@fontsource/lilita-one';
import './style.css';
import { COLORS, ITEMS, LEVELS, MAP_ORDER, MAPS, STARS } from './data.ts';
import { EV, KEY, loadEngine, type Event, type GameView, FULL } from './engine.ts';
import { iconUrl } from './icons.ts';
import { Input } from './input.ts';
import { clock, Match } from './match.ts';
import { Guest, Host, Solo, type Hooks, type Session } from './net.ts';
import { open as canGo } from './motion.ts';
import { charge, Renderer } from './render.ts';
import type { Options, ServerMsg } from './room.ts';
import { click, playEvents, setVolume, startMusic, stopMusic, tempo, volume, wake } from './sound.ts';
import { drawStar, type Pose } from './stars.ts';
import type { World } from './three/world.ts';

type RoomMsg = Extract<ServerMsg, { t: 'room' }>;
type Child = Node | string | null | false | undefined;
const app = document.querySelector<HTMLElement>('#app')!;

/** Texto entra sempre como texto, nunca como HTML: os nomes vêm de fora. */
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v === undefined || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') el.style.cssText = v as string;
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...kids.filter((x): x is Node | string => Boolean(x)));
  return el;
}

// ---- bonecos vivos na página ----

function starEl(star: number, cls = '', pose: Partial<Pose> = {}): HTMLCanvasElement {
  const el = h('canvas', { class: `star ${cls}`, 'aria-hidden': 'true' });
  Object.assign(el, { star, pose });
  return el;
}
function paintStars(time: number) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  for (const el of document.querySelectorAll<HTMLCanvasElement & { star: number; pose: Partial<Pose> }>('canvas.star')) {
    const [w, hh] = [el.clientWidth, el.clientHeight];
    if (!w) continue;
    const head = el.classList.contains('head');
    const fresh = el.width !== Math.round(w * dpr) || el.height !== Math.round(hh * dpr);
    if (fresh) {
      el.width = Math.round(w * dpr);
      el.height = Math.round(hh * dpr);
    }
    if (world) {
      // Rosto é retrato parado; corpo inteiro se mexe, a meio ritmo.
      if (fresh || (!head && tick % 2 === 0)) world.portrait(el, el.star, { mood: el.pose.mood === 'win' ? 'win' : 'normal', step: null, time: time + el.star * 0.7 }, head);
      continue;
    }
    const c = el.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, el.width, el.height);
    const k = head ? el.width / 92 : el.height / 170;
    c.scale(k, k);
    c.translate(el.width / k / 2, head ? 132 : 163);
    drawStar(c, el.star, { dir: 3, step: null, time: time + el.star * 0.7, ...el.pose });
  }
}

// ---- estado ----

let session: Session | null = null;
let room: RoomMsg | null = null;
let match: Match | null = null;
let renderer: Renderer | null = null;
let world: World | null = null;
let playing = { map: 0, round: 1 };
let notice: string | null = null;
let myStar = Number(localStorage.getItem('astro') ?? Math.floor(Math.random() * STARS.length)) % STARS.length || 0;
let myName = localStorage.getItem('nome') ?? '';
const input = new Input();
let seen: GameView | null = null;
input.open = (dir) => !seen || !room || canGo(seen, room.me, dir);
let hud: Hud | null = null;

const hooks: Hooks = {
  status(text) {
    notice = text;
    document.querySelector('.notice')?.remove();
    if (text) document.body.append(h('div', { class: 'notice', role: 'status' }, text));
  },
  message(m) {
    switch (m.t) {
      case 'room': {
        const before = room;
        room = m;
        if (m.code && location.hash !== `#${m.code}`) history.replaceState(null, '', `#${m.code}`);
        if (m.code && session?.host !== false) sessionStorage.setItem('dono', m.code);
        if (m.phase === 'lobby') lobby();
        else if (m.phase === 'podium' && before?.phase !== 'podium') podium();
        else if (m.phase === 'play' && hud) hud.names(m);
        return;
      }
      case 'round':
        if (!room || !session) return;
        if (!match) match = new Match(session, room.me, input.read);
        match.onEvents = heard;
        match.begin(m.config, m.state);
        seen = null;
        playing = { map: m.config.map, round: m.round };
        game();
        renderer?.begin();
        world?.begin();
        startMusic(m.config.map);
        return;
      case 'f':
        if (session && !session.host) match?.frames(m);
        return;
      case 'out':
        leave();
        home(m.text);
    }
  },
};

function heard(events: Event[]) {
  if (!events.length || !match || !hud || !room) return;
  playEvents(events, room.me);
  (world ?? renderer)?.events(events, match.view().sure, room.seats.map((s) => s.name));
  if (events.some((e) => e[0] === EV.last)) tempo.rush = true;
}

function leave() {
  session?.close();
  session = null;
  room = null;
  match = null;
  stopMusic();
  input.active = false;
  hud = null;
  renderer = null;
  hooks.status(null);
  history.replaceState(null, '', location.pathname + location.search);
}

function keepMe() {
  myName = document.querySelector<HTMLInputElement>('#nome')?.value.trim() || myName || 'Fã';
  localStorage.setItem('nome', myName);
  localStorage.setItem('astro', String(myStar));
  return { name: myName, star: myStar };
}

// ---- entrada ----

function home(problem?: string) {
  input.active = false;
  const code = /^#[A-Za-z]{4}$/.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
  const go = (make: () => Session) => {
    wake();
    click();
    session?.close();
    room = null;
    match = null;
    session = make();
  };
  const join = () => {
    const typed = document.querySelector<HTMLInputElement>('#codigo')!.value.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(typed)) return home('O código tem quatro letras.');
    const me = keepMe();
    go(() => new Guest(typed, me, hooks));
  };
  const about = h('div', { class: 'about' });
  const pick = (star: number) => {
    myStar = star;
    localStorage.setItem('astro', String(star));
    for (const [i, b] of [...row.children].entries()) {
      b.setAttribute('aria-pressed', String(i === star));
      if (b.firstChild) Object.assign(b.firstChild, { pose: i === star ? { mood: 'win' } : {} });
    }
    const s = STARS[star];
    about.replaceChildren(h('h2', {}, s.name), h('p', { class: 'line' }, s.line), h('p', {}, h('b', {}, `${s.show}: `), s.does));
  };
  const row = h('div', { class: 'lineup', role: 'group', 'aria-label': 'Escolha seu astro' },
    ...STARS.map((s, i) => h('button', { type: 'button', 'aria-label': s.name, onclick: () => (wake(), click(), pick(i)) }, world ? null : starEl(i))));
  const form = h('form', { class: 'ticket', onsubmit: (e: Event2) => { e.preventDefault(); code ? join() : open(); } },
    h('label', { for: 'nome' }, 'Seu nome no cartaz'),
    h('input', { id: 'nome', maxlength: '14', autocomplete: 'nickname', value: myName, placeholder: 'Nome' }),
    code ? null : h('button', { type: 'submit', class: 'big' }, 'Abrir uma sala'),
    h('div', { class: 'join' },
      h('input', { id: 'codigo', maxlength: '4', 'aria-label': 'Código da sala', placeholder: 'CÓDIGO', autocomplete: 'off', autocapitalize: 'characters', value: code }),
      h('button', { type: code ? 'submit' : 'button', class: code ? 'big' : '', onclick: code ? null : join }, code ? 'Entrar na sala' : 'Entrar')),
    code ? h('button', { type: 'button', onclick: () => { history.replaceState(null, '', location.pathname + location.search); home(); } }, 'Abrir outra sala') : null,
    h('button', { type: 'button', onclick: () => { const me = keepMe(); go(() => new Solo(me, [0, 1, 1, 2], hooks)); } }, 'Treinar com robôs'));
  const open = () => { const me = keepMe(); go(() => new Host(me, hooks)); };
  world?.show('home');
  app.replaceChildren(h('main', { class: 'home' },
    h('header', {},
      h('h1', {}, h('span', {}, 'Pavio'), ' ', h('span', {}, 'Pop')),
      h('p', {}, 'Cinco astros, um palco e pavio curto.')),
    problem ? h('p', { class: 'problem', role: 'alert' }, problem) : null,
    h('div', { class: 'desk' }, about, form),
    row,
    h('footer', {}, h('button', { type: 'button', onclick: howTo }, 'Como jogar'), h('button', { type: 'button', onclick: settings }, 'Ajustes'), h('span', {}, `versão ${__VERSION__}`))));
  pick(myStar);
}
type Event2 = globalThis.Event;

// ---- sala de espera ----

function lobby() {
  if (!room || !session) return;
  input.active = false;
  stopMusic();
  hud = null;
  renderer = null;
  match = null;
  const r = room;
  const host = r.me === 0;
  const send = session.send.bind(session);
  const set = (o: Partial<Options>) => (click(), send({ t: 'options', options: { ...r.options, ...o } }));
  const choice = <T,>(title: string, value: T, list: [T, string][], put: (v: T) => void) => h('fieldset', { disabled: !host },
    h('legend', {}, title),
    h('div', {}, ...list.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => put(v) }, text))));
  const link = `${location.origin}${location.pathname}#${r.code}`;
  const taken = new Set(r.seats.map((s) => s.star));
  const mine = r.seats[r.me];
  world?.show('back');
  app.replaceChildren(h('main', { class: 'lobby' },
    h('header', {},
      h('button', { type: 'button', onclick: () => (leave(), home()) }, 'Sair'),
      r.code
        ? h('div', { class: 'code' }, h('span', {}, 'Sala'), h('strong', {}, r.code),
          h('button', { type: 'button', onclick: (e: Event2) => share(link, e.currentTarget as HTMLElement) }, 'Copiar convite'))
        : h('div', { class: 'code' }, h('strong', {}, 'Treino')),
      h('button', { type: 'button', onclick: settings }, 'Ajustes')),
    h('ol', { class: 'seats' }, ...Array.from({ length: 5 }, (_, i) => {
      const s = r.seats[i];
      if (!s) {
        return h('li', { class: 'empty' }, h('p', {}, 'Camarim vazio'),
          host && h('div', {}, ...LEVELS.map((l, level) => h('button', { type: 'button', onclick: () => (click(), send({ t: 'bot', level })) }, l))),
          host && h('small', {}, 'Chamar um robô'));
      }
      return h('li', { class: `seat${s.online ? '' : ' off'}`, style: `--c:${COLORS[i]}` },
        starEl(s.star), h('strong', {}, s.name),
        h('span', {}, s.bot !== null ? `Robô ${LEVELS[s.bot].toLowerCase()}` : !s.online ? 'Voltando…' : i === r.me ? 'Você' : i === 0 ? 'Criou a sala' : STARS[s.star].name),
        host && i > 0 && h('button', { type: 'button', class: 'x', 'aria-label': `Tirar ${s.name}`, onclick: () => send({ t: 'kick', seat: i }) }, '×'));
    })),
    h('section', { class: 'pick' },
      h('div', { class: 'heads', role: 'group', 'aria-label': 'Trocar de astro' }, ...STARS.map((s, i) => h('button', {
        type: 'button', 'aria-label': s.name, title: s.name, 'aria-pressed': String(mine?.star === i), disabled: taken.has(i) && mine?.star !== i,
        onclick: () => { click(); myStar = i; localStorage.setItem('astro', String(i)); send({ t: 'star', star: i }); },
      }, starEl(i, 'head')))),
      mine && h('p', {}, h('b', {}, `${STARS[mine.star].name}. ${STARS[mine.star].show}: `), STARS[mine.star].does)),
    h('section', { class: 'options' },
      choice('Palco', r.options.map, [[-1, 'Sorteado'], ...MAP_ORDER.map((i) => [i, MAPS[i].name] as [number, string])], (map) => set({ map })),
      r.options.map >= 0 && h('p', {}, MAPS[r.options.map].does),
      choice('Vitórias para levar o festival', r.options.goal, [[1, '1'], [2, '2'], [3, '3'], [5, '5']], (goal) => set({ goal })),
      choice('Duração da rodada', r.options.time, [[60, '1 min'], [120, '2 min'], [180, '3 min']], (time) => set({ time })),
      choice('Quem sai atira tomates', r.options.audience, [[true, 'Sim'], [false, 'Não']], (audience) => set({ audience }))),
    h('footer', {}, host
      ? h('button', { type: 'button', class: 'big', disabled: r.seats.length < 2, onclick: () => (wake(), send({ t: 'start' })) }, r.seats.length < 2 ? 'Falta alguém no palco' : 'Começar o show')
      : h('p', {}, `Esperando ${r.seats[0]?.name ?? ''} começar.`),
    h('button', { type: 'button', onclick: howTo }, 'Como jogar'))));
}

async function share(link: string, el: HTMLElement) {
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return void (await navigator.share({ title: 'Pavio Pop', url: link }));
    await navigator.clipboard.writeText(link);
    el.textContent = 'Copiado';
    setTimeout(() => (el.textContent = 'Copiar convite'), 1500);
  } catch (e) {
    if ((e as Error).name !== 'AbortError') prompt('Copie o convite:', link);
  }
}

// ---- partida ----

class Hud {
  private cards: { root: HTMLElement; bar: HTMLElement; star: number; score: HTMLElement; name: HTMLElement }[] = [];
  private stats = h('div', { class: 'stats' });
  private title = h('span', { class: 'where' });
  private time = h('strong', { class: 'time' });
  private last = '';
  readonly board = h('canvas', { class: 'board', 'aria-label': 'Palco' });
  readonly stage = h('div', { class: 'stage' }, this.board);
  private top = h('div', { class: 'cards' });
  readonly root: HTMLElement;
  private show = h('button', { type: 'button', class: 'show', 'data-key': String(KEY.show) }, 'Número');
  private boom = h('button', { type: 'button', class: 'boom', 'data-key': String(KEY.detonate) }, 'Estourar');

  constructor() {
    const stick = h('div', { class: 'stick' }, h('div', { class: 'base' }, h('div', { class: 'knob' })));
    const buttons = h('div', { class: 'buttons' }, this.boom, this.show, h('button', { type: 'button', class: 'drop', 'data-key': String(KEY.bomb) }, 'Bomba'));
    this.root = h('main', { class: 'game' },
      h('header', {}, h('div', { class: 'info' }, this.time, this.title), this.top,
        h('button', { type: 'button', class: 'menu', onclick: menu }, 'Menu')),
      this.stage, this.stats, stick, buttons);
    input.mountTouch(stick, buttons);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  names(r: RoomMsg) {
    this.cards = r.seats.map((s, i) => {
      const bar = h('i');
      const score = h('span', { class: 'score', 'aria-label': `${s.score} vitórias` }, ...Array.from({ length: Math.max(r.options.goal, s.score) }, (_, k) => h('i', { class: k < s.score ? 'won' : '' }, '★')));
      const name = h('b', {}, s.name);
      const root = h('div', { class: `card${i === r.me ? ' me' : ''}${s.online ? '' : ' off'}`, style: `--c:${COLORS[i]}` },
        starEl(s.star, 'head'), h('div', {}, name, score, h('div', { class: 'bar' }, bar)));
      return { root, bar, star: s.star, score, name };
    });
    this.top.replaceChildren(...this.cards.map((c) => c.root));
  }
  map(which: number, round: number) {
    this.title.textContent = `${MAPS[which].name}, rodada ${round}`;
  }

  update(g: GameView, sure: GameView, me: number) {
    const left = Math.max(0, Math.ceil((g.limit - g.tick) / 60));
    const clockText = g.limit === 0 ? '' : left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Corre!';
    if (this.time.textContent !== clockText) this.time.textContent = clockText;
    this.time.classList.toggle('hot', left <= 15);
    this.cards.forEach((c, i) => {
      const p = g.players[i];
      c.root.classList.toggle('out', p.active === 0 || !sure.players[i].alive);
      c.bar.style.transform = `scaleX(${p.active ? 1 - charge(p.cooldown) : 0})`;
      c.bar.classList.toggle('ready', p.cooldown === 0);
    });
    const p = g.players[me];
    if (!p) return;
    const riding = g.cart.rider === me + 1;
    this.show.classList.toggle('wait', p.cooldown > 0 && !riding);
    const label = riding ? 'Pular' : 'Número';
    if (this.show.textContent !== label) this.show.textContent = label;
    this.boom.hidden = !g.bombs.some((b) => b.remote && b.owner === me);
    const rows: [number, string][] = !p.active || !p.alive ? [] : [
      [1, String(p.bombs)], p.range >= FULL ? [14, 'máx.'] : [2, String(p.range)], [3, String(p.speed + 1)], [4, p.kick ? '' : '-'], [5, p.shield ? '' : '-'], [6, p.remote ? String(p.remote) : '-'],
      [7, p.disco ? String(p.disco) : '-'], [8, p.pierce ? String(p.pierce) : '-'], [9, p.ghost ? `${Math.ceil(p.ghost / 60)}s` : '-'], [12, p.coffee ? `${Math.ceil(p.coffee / 60)}s` : '-'], [13, p.mico ? `${Math.ceil(p.mico / 60)}s` : '-']];
    const text = !p.active ? 'Você entra na próxima rodada.' : !p.alive ? (g.players[me].gone > 60 ? 'Você está na plateia: ande pela borda e atire tomates com o botão da bomba.' : '') : '';
    const key = JSON.stringify([rows, text, riding]);
    if (key === this.last) return;
    this.last = key;
    this.stats.replaceChildren(...rows.filter(([, n]) => n !== '-').map(([item, n]) => h('span', { title: ITEMS[item].name }, h('img', { src: iconUrl(item), alt: ITEMS[item].name }), n)),
      text ? h('p', {}, text) : '', p.alive && p.active ? h('p', { class: 'keys' }, h('kbd', {}, 'Espaço'), 'bomba', h('kbd', {}, 'Shift'), riding ? 'pular do carrinho' : STARS[p.star].show.toLowerCase(), p.remote || !this.boom.hidden ? h('kbd', {}, 'Q') : null, p.remote || !this.boom.hidden ? 'estourar' : null) : '');
  }
}

function game() {
  document.querySelector('dialog[data-podium]')?.remove();
  if (!hud) {
    hud = new Hud();
    app.replaceChildren(hud.root);
    if (!world) renderer = new Renderer(hud.board);
    fit();
  }
  hud.names(room!);
  hud.map(playing.map, playing.round);
  input.clear();
  input.active = true;
}
function fit() {
  if (hud && renderer) renderer.fit(hud.stage.clientWidth, hud.stage.clientHeight);
}
addEventListener('resize', fit);

function menu() {
  const d = dialog('Menu', h('div', { class: 'column' },
    h('button', { type: 'button', class: 'big', onclick: () => d.close() }, 'Continuar'),
    h('button', { type: 'button', onclick: howTo }, 'Como jogar'),
    h('button', { type: 'button', onclick: settings }, 'Ajustes'),
    h('button', { type: 'button', onclick: () => { d.close(); leave(); home(); } }, room?.me === 0 ? 'Encerrar para todos e sair' : 'Sair da partida'),
    room?.code ? h('p', {}, 'A partida continua enquanto este menu está aberto.') : null));
}

function podium() {
  if (!room) return;
  input.active = false;
  stopMusic();
  const r = room;
  const order = r.seats.map((s, i) => ({ s, i })).sort((a, b) => (b.i === r.champion ? 1 : 0) - (a.i === r.champion ? 1 : 0) || b.s.score - a.s.score);
  const winner = order[0];
  world?.show('back');
  app.replaceChildren(h('main', { class: 'podium' },
    h('h1', {}, winner.s.name),
    h('p', {}, `levou o festival. ${STARS[winner.s.star].line}`),
    h('ol', {}, ...order.map(({ s, i }, place) => h('li', { class: `p${place + 1}`, style: `--c:${COLORS[i]}` },
      starEl(s.star, '', place === 0 ? { mood: 'win' } : {}), h('div', {}, h('b', {}, s.name), h('span', {}, s.score === 1 ? '1 vitória' : `${s.score} vitórias`))))),
    h('footer', {}, r.me === 0
      ? [h('button', { type: 'button', class: 'big', onclick: () => session?.send({ t: 'start' }) }, 'Outro festival'), h('button', { type: 'button', onclick: () => session?.send({ t: 'lobby' }) }, 'Voltar à sala')].reduce((f, b) => (f.append(b), f), document.createDocumentFragment())
      : h('p', {}, `Esperando ${r.seats[0]?.name ?? ''}.`))));
  hud = null;
  renderer = null;
}

// ---- janelas ----

function dialog(title: string, body: Node) {
  const d = h('dialog', {}, h('header', {}, h('h2', {}, title), h('button', { type: 'button', 'aria-label': 'Fechar', onclick: () => d.close() }, '×')), body);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => e.target === d && d.close());
  document.body.append(d);
  d.showModal();
  return d;
}

function settings() {
  wake();
  const slider = (kind: 'fx' | 'music', text: string) => h('label', { class: 'slider' }, text,
    h('input', { type: 'range', min: '0', max: '1', step: '0.05', value: String(volume[kind]), oninput: (e: Event2) => { setVolume(kind, Number((e.target as HTMLInputElement).value)); if (kind === 'fx') click(); } }));
  const option = (light: boolean, text: string) => h('button', { type: 'button', 'aria-pressed': String(light === !world), onclick: (e: Event2) => {
    click();
    for (const b of (e.currentTarget as HTMLElement).parentElement!.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
    localStorage.setItem('graficos', light ? 'leve' : '3d');
    void graphics(light);
  } }, text);
  dialog('Ajustes', h('div', { class: 'column' }, slider('fx', 'Efeitos'), slider('music', 'Música'),
    h('fieldset', {}, h('legend', {}, 'Gráficos'), h('div', {}, option(false, '3D'), option(true, 'Leve'))),
    h('p', {}, 'Se o jogo engasgar, use o modo leve. A partida é a mesma nos dois.')));
}

function howTo() {
  const key = (k: string, text: string) => h('li', {}, h('kbd', {}, k), text);
  dialog('Como jogar', h('div', { class: 'how' },
    h('p', {}, 'Quebre caixas, junte itens e deixe os outros sem saída. O último de pé leva a rodada. Quando o tempo acaba, os refletores caem da borda para o centro.'),
    h('ul', { class: 'keys' }, key('Setas ou WASD', 'andar'), key('Espaço', 'bomba'), key('Shift ou E', 'número do astro'), key('Q', 'estourar bomba com controle')),
    h('p', {}, 'No celular, arraste o dedo do lado esquerdo para andar. Controle de videogame também funciona.'),
    h('h3', {}, 'Itens'),
    h('ul', { class: 'items' }, ...ITEMS.slice(1).map((it, i) => h('li', {}, h('img', { src: iconUrl(i + 1, 96), alt: '' }), h('div', {}, h('b', {}, it.name), h('span', {}, it.does))))),
    h('h3', {}, 'Números dos astros'),
    h('ul', { class: 'items' }, ...STARS.map((s, i) => h('li', {}, starEl(i, 'head'), h('div', {}, h('b', {}, `${s.name}: ${s.show.toLowerCase()}`), h('span', {}, s.does))))),
    h('h3', {}, 'Palcos'),
    h('ul', { class: 'maps' }, ...MAP_ORDER.map((i) => h('li', {}, h('b', {}, `${MAPS[i].name}. `), MAPS[i].does)))));
}

// ---- gráficos ----

/** Liga o palco em 3D ou volta para o desenho leve, sem interromper a partida. */
async function graphics(light: boolean) {
  if (light === !world) return;
  if (light) {
    world?.close();
    world = null;
  } else {
    try {
      const made = new (await import('./three/world.ts')).World();
      made.fixed = params.has('3d');
      made.onLost = () => void graphics(true);
      document.body.prepend(made.canvas);
      world = made;
    } catch (e) {
      console.warn('Sem 3D neste navegador; segue o modo leve.', e);
      return;
    }
  }
  document.body.classList.toggle('tres', Boolean(world));
  if (!app.childElementCount) return;
  if (hud) {
    hud = null;
    renderer = null;
    game();
  } else if (room?.phase === 'lobby') lobby();
  else if (room?.phase === 'podium') podium();
  else {
    // O que já estava digitado continua lá.
    const typed = [...document.querySelectorAll<HTMLInputElement>('.ticket input')].map((i) => [i.id, i.value, i === document.activeElement] as const);
    home(document.querySelector('.problem')?.textContent ?? undefined);
    for (const [id, value, on] of typed) {
      const field = document.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      if (on) field.focus();
    }
  }
}
const params = new URLSearchParams(location.search);

// ---- laço ----

let tick = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  tick++;
  paintStars(now / 1000);
  if (!match || !hud || !room) {
    const row = document.querySelector('.lineup')?.getBoundingClientRect();
    world?.hallFrame(now / 1000, row ? { x: row.x, y: row.y, w: row.width, h: row.height } : { x: 0, y: innerHeight * 0.55, w: innerWidth, h: innerHeight * 0.35 }, row && matchMedia('(max-width: 820px), (max-height: 480px)').matches ? 5 : 10, myStar);
    return;
  }
  if (tick % 60 === 1) fit();
  const { now: g, sure } = match.view();
  const names = room.seats.map((s) => s.name);
  seen = g;
  if (world) {
    const { x, y, width: w, height } = hud.stage.getBoundingClientRect();
    world.draw(g, sure, room.me, names, { x, y, w, h: height }, hud.board.getContext('2d')!);
  } else renderer?.draw(g, sure, room.me, names);
  if (tick % 5 === 0) hud.update(g, sure, room.me);
}

addEventListener('pointerdown', wake);
addEventListener('keydown', wake);
addEventListener('hashchange', () => !session && home());
addEventListener('beforeunload', (e) => {
  if (session?.host && room?.code && room.phase === 'play') e.preventDefault();
});
// Quem criou a sala e recarregou a página não tem mais sala para onde voltar.
if (location.hash && sessionStorage.getItem('dono') === location.hash.slice(1)) history.replaceState(null, '', location.pathname + location.search);

await Promise.all([loadEngine(), graphics(params.has('leve') || (!params.has('3d') && localStorage.getItem('graficos') === 'leve'))]);
clock(() => match?.run(performance.now()));
home();
requestAnimationFrame(frame);
/** Para os testes. */
Object.assign(window, { pavio: { view: () => match?.view(), session: () => session, room: () => room, notice: () => notice, world: () => world, match: () => match } });
