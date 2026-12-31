/**
 * Cinco pessoas numa sala, em navegadores separados: convite, astros sem repetição, partida igual em todas as
 * telas, resposta imediata ao comando, queda e volta no meio, até o pódio. O serviço que apresenta os
 * navegadores é imitado aqui; a ligação entre eles é WebRTC de verdade. Com `REAL=1`, usa o de verdade.
 *
 * Uso: `npm run e2e`. `CHROME=caminho` escolhe o navegador, `SITE=endereço` testa uma página publicada e
 * `FOTOS=pasta` guarda as telas.
 */
import assert from 'node:assert/strict';
import { chromium, devices, type BrowserContextOptions, type Page, type WebSocketRoute } from 'playwright';
import { preview } from 'vite';

const server = process.env.SITE ? null : await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
const address = server?.httpServer.address();
const site = process.env.SITE ?? `http://127.0.0.1:${typeof address === 'object' && address ? address.port : ''}/`;
// Sem servidor de nomes local (mDNS), duas abas da mesma máquina não se achariam.
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
const problems: string[] = [];

const book = new Map<string, WebSocketRoute>();
function broker(ws: WebSocketRoute) {
  const id = new URL(ws.url()).searchParams.get('id')!;
  if (book.has(id)) {
    ws.send(JSON.stringify({ type: 'ID-TAKEN', payload: { msg: 'ID is taken' } }));
    return void ws.close();
  }
  book.set(id, ws);
  ws.send(JSON.stringify({ type: 'OPEN' }));
  ws.onClose(() => void (book.get(id) === ws && book.delete(id)));
  ws.onMessage((raw) => {
    const m = JSON.parse(String(raw)) as { type: string; dst: string };
    if (m.type === 'HEARTBEAT') return;
    const to = book.get(m.dst);
    if (to) to.send(JSON.stringify({ ...m, src: id }));
    else if (m.type !== 'LEAVE') ws.send(JSON.stringify({ type: 'EXPIRE', src: m.dst, dst: id }));
  });
}

async function person(path = '', options: BrowserContextOptions = { viewport: { width: 1280, height: 800 } }) {
  const page = await (await browser.newContext(options)).newPage();
  if (!process.env.REAL) await page.routeWebSocket(/peerjs/, broker);
  page.on('pageerror', (e) => problems.push(String(e.stack)));
  // Cinco páginas em 3D ao mesmo tempo travam uma máquina comum; as regras são as mesmas no modo leve.
  await page.goto(`${site}?leve${path}`);
  await page.waitForSelector('.home');
  return page;
}
interface Shot { tick: number; phase: number; me: number; alive: number; x: number; y: number; dir: number; players: number; tiles: number }
type Win = { pavio: { view(): { now: any; sure: any } | undefined; room(): any; session(): any } };
const look = (p: Page) => p.evaluate((): Shot | null => {
  const w = window as unknown as Win;
  const v = w.pavio.view();
  if (!v) return null;
  const me = w.pavio.room().me;
  const q = v.now.players[me];
  return { tick: v.sure.tick, phase: v.sure.phase, me, alive: q.alive, x: q.x, y: q.y, dir: q.dir, players: v.sure.players.filter((x: any) => x.active).length, tiles: v.sure.tiles.reduce((a: number, b: number, i: number) => (a * 31 + b * (i + 1)) | 0, 7) };
});
const ok = (what: string) => console.log(`ok   ${what}`);
const photo = async (p: Page, name: string) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${name}.png` }); };

try {
  // Uma página só com o palco em 3D: monta, joga e não reclama de nada.
  const stage = await (await browser.newContext({ viewport: { width: 900, height: 560 } })).newPage();
  stage.on('pageerror', (e) => problems.push(String(e.stack)));
  await stage.goto(`${site}?3d`);
  await stage.waitForSelector('canvas.world', { state: 'attached' });
  await stage.click('text=Treinar com robôs');
  await stage.click('text=Começar o show');
  await stage.waitForFunction(() => ((window as unknown as Win).pavio.view()?.sure.tick ?? 0) > 60, null, { timeout: 120_000 });
  assert.ok(await stage.evaluate(() => Boolean(document.querySelector('canvas.world'))));
  await stage.context().close();
  assert.deepEqual(problems, []);
  ok('partida no palco em 3D');

  const solo = await person();
  await solo.fill('#nome', 'Só');
  await solo.click('text=Treinar com robôs');
  await solo.waitForSelector('.lobby', { timeout: 5000 });
  assert.equal(await solo.locator('.seat').count(), 5);
  await solo.click('text=Começar o show');
  await solo.waitForFunction(() => (window as unknown as Win).pavio.view()?.sure.phase === 1, null, { timeout: 15_000 });
  ok('treino com quatro robôs');
  // Duas direções seguradas, a mais nova contra a parede: segue pela outra em vez de parar.
  const slide = await solo.evaluate(async () => {
    const w = window as unknown as Win;
    const me = () => { const v = w.pavio.view()!.sure; return { ...v.players[w.pavio.room().me], tiles: v.tiles }; };
    const p = me();
    const cell = Math.floor(p.y / 256) * 17 + Math.floor(p.x / 256);
    const ways: [string, number][] = [['ArrowUp', -17], ['ArrowRight', 1], ['ArrowDown', 17], ['ArrowLeft', -1]];
    const free = ways.findIndex(([, d]) => p.tiles[cell + d] === 0);
    const wall = ways.findIndex(([, d], i) => i % 2 !== free % 2 && p.tiles[cell + d] !== 0);
    if (free < 0 || wall < 0) return -1;
    const key = (type: string, i: number) => document.body.dispatchEvent(new KeyboardEvent(type, { code: ways[i][0], bubbles: true, cancelable: true }));
    key('keydown', free);
    key('keydown', wall);
    await new Promise((r) => setTimeout(r, 200));
    key('keyup', free);
    key('keyup', wall);
    const q = me();
    return Math.abs(q.x - p.x) + Math.abs(q.y - p.y);
  });
  assert.ok(slide > 60, `andou ${slide} com a parede na direção mais nova`);
  await solo.context().close();
  ok('segue até a esquina com duas direções seguradas');

  const ana = await person();
  await photo(ana, 'entrada');
  await ana.fill('#nome', 'Ana');
  await ana.click('text=Abrir uma sala');
  await ana.waitForSelector('.lobby', { timeout: 20_000 });
  const code = new URL(ana.url()).hash;
  assert.match(code, /^#[A-Z]{4}$/);
  const guests: Page[] = [];
  for (const name of ['<b>Bia</b>', 'Caio', 'Duda', 'Edu']) {
    const p = await person(code, name === 'Edu' ? { ...devices['iPhone 15 landscape'], defaultBrowserType: undefined } as BrowserContextOptions : undefined);
    await p.fill('#nome', name);
    await p.click('text=Entrar na sala');
    await p.waitForSelector('.lobby', { timeout: 30_000 });
    guests.push(p);
  }
  await ana.waitForFunction(() => document.querySelectorAll('.seat').length === 5);
  assert.equal(await ana.locator('.seat strong').nth(1).textContent(), '<b>Bia</b>');
  const stars = await ana.evaluate(() => (window as unknown as Win).pavio.room().seats.map((s: any) => s.star));
  assert.equal(new Set(stars).size, 5);
  ok('cinco pelo link, astros diferentes e nome tratado como texto');
  const sixth = await person(code);
  await sixth.fill('#nome', 'Fim');
  await sixth.click('text=Entrar na sala');
  await sixth.waitForSelector('.problem', { timeout: 20_000 });
  assert.match((await sixth.locator('.problem').textContent())!, /cheia/);
  await sixth.context().close();
  ok('a sexta pessoa é avisada');
  await photo(ana, 'sala');

  const all = [ana, ...guests];
  await ana.locator('fieldset', { hasText: 'Vitórias' }).locator('button', { hasText: '1' }).click();
  await ana.locator('fieldset', { hasText: 'cortina' }).locator('button', { hasText: '1 min' }).click();
  await ana.click('text=Começar o show');
  await Promise.all(all.map((p) => p.waitForSelector('.board')));
  await ana.waitForFunction(() => (window as unknown as Win).pavio.view()?.sure.phase === 1, null, { timeout: 15_000 });
  await photo(ana, 'partida');

  // Quem anda vê o próprio boneco andar logo, e todos veem o mesmo palco.
  const bia = guests[0];
  const before = (await look(bia))!;
  assert.equal(before.players, 5);
  const lag = await bia.evaluate(async () => {
    const w = window as unknown as Win;
    const q = () => { const v = w.pavio.view()!; const p = v.now.players[w.pavio.room().me]; return `${p.x},${p.y}`; };
    const from = q();
    const t = performance.now();
    for (const code of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      dispatchEvent(new KeyboardEvent('keydown', { code }));
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
      for (let i = 0; i < 12 && q() === from; i++) await new Promise((r) => setTimeout(r, 8));
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
      if (q() !== from) break;
    }
    return { ms: performance.now() - t, moved: q() !== from };
  });
  assert.ok(lag.moved, 'o boneco andou');
  ok(`boneco responde (${Math.round(lag.ms)} ms, contando a direção certa)`);

  const same = async (who: Page[]) => {
    // Compara o mesmo passo: guarda alguns de cada tela e procura um em comum.
    const logs = await Promise.all(who.map((p) => p.evaluate(async () => {
      const w = window as unknown as Win;
      const seen: Record<number, string> = {};
      const end = performance.now() + 900;
      while (performance.now() < end) {
        const s = w.pavio.view()?.sure;
        if (s) seen[s.tick] = JSON.stringify([s.players, s.bombs, Array.from(s.tiles), Array.from(s.items)]);
        await new Promise((r) => setTimeout(r, 3));
      }
      return seen;
    })));
    const common = Object.keys(logs[0]).filter((t) => logs.every((l) => t in l));
    assert.ok(common.length > 0, 'nenhum passo em comum');
    for (const t of common) for (const l of logs) assert.equal(l[Number(t)], logs[0][Number(t)], `passo ${t} diferente`);
    return common.length;
  };
  ok(`partida idêntica nas cinco telas (${await same(all)} passos comparados)`);
  await photo(guests[3], 'celular');

  // Recarregar no meio: volta ao mesmo lugar, com a partida em andamento.
  const caio = guests[1];
  const seat = (await look(caio))!.me;
  await caio.reload();
  await caio.waitForSelector('.home');
  await caio.click('text=Entrar na sala');
  await caio.waitForFunction(() => ((window as unknown as Win).pavio.view()?.sure.tick ?? 0) > 200, null, { timeout: 30_000 });
  assert.equal((await look(caio))!.me, seat);
  await same([ana, caio]);
  ok('quem recarrega volta ao mesmo lugar, na mesma partida');

  // Quem sai de vez vira robô, e a rodada continua.
  await guests[2].click('text=Menu');
  await guests[2].click('text=Sair da partida');
  await guests[2].waitForSelector('.home');
  await ana.waitForFunction(() => document.querySelectorAll('.card.off').length === 1);
  ok('quem sai deixa o computador no lugar');

  // Todos parados: a cortina fecha e alguém vence, ou empata e vem outra rodada.
  const until = Date.now() + 330_000;
  let snapped = false;
  while (!(await ana.locator('.podium').count())) {
    assert.ok(Date.now() < until, 'o festival não terminou');
    const s = await look(ana).catch(() => null);
    if (s && s.tick > 3900 && s.phase === 1 && !snapped) {
      snapped = true;
      await photo(ana, 'cortina');
    }
    await ana.waitForTimeout(200);
  }
  await Promise.all([ana, bia, caio].map((p) => p.waitForSelector('.podium', { timeout: 5000 })));
  await photo(ana, 'podio');
  ok('pódio para todos');
  await ana.click('text=Voltar à sala');
  await bia.waitForSelector('.lobby');
  ok('volta à sala');
  await ana.click('text=Sair');
  await bia.waitForSelector('.problem', { timeout: 15_000 });
  ok('quem criou sai, e os outros são avisados');
  assert.deepEqual(problems, []);
  console.log('tudo certo');
} catch (e) {
  console.error(e, problems);
  process.exitCode = 1;
} finally {
  await browser.close();
  await server?.close();
}
