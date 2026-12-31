/** Desenhos pequenos, dentro de um quadrado de 100 com o centro em (0,0). */
import { INK } from './stars.ts';

type C = CanvasRenderingContext2D;
type Step = [d: string, fill: string | null, line?: number, color?: string];

const ICONS: Step[][] = [
  [],
  // Pavio extra: bomba com um mais.
  [['M-28 8a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z', '#3a2a52'], ['M8 -16l8 -9l8 7l-8 9Z', '#8f87a8'], ['M20 -22q6 -14 18 -8', null, 5, '#c08f4d'], ['M-10 8l18 0m-9 -9l0 18', null, 7, '#fff']],
  // Pimenta.
  [['M-22 -20q22 -12 34 6q14 26 -26 50q10 -28 -8 -56Z', '#e5382a'], ['M-22 -20q-6 -14 8 -22', null, 7, '#2f9e44'], ['M-6 -14q10 4 10 18', null, 5, '#ff9d8f']],
  // Patins.
  [['M-26 -34l22 0l2 24q20 2 26 12l0 14l-50 0Z', '#23b5f5'], ['M-26 -22l22 0', null, 5, '#fff'], ['M-24 27a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z', '#ffcf3a'], ['M6 27a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z', '#ffcf3a']],
  // Chuteira.
  [['M-34 -18l20 -4q12 18 42 18q10 4 8 16l-68 0q-8 -14 -2 -30Z', '#58cf4a'], ['M-8 -10l-8 8m18 -4l-7 8', null, 4.5, '#fff'], ['M-26 14l0 10m18 -10l0 10m18 -10l0 10m16 -10l0 10', null, 6]],
  // Colete de lantejoula.
  [['M-26 -32l14 -4q12 16 24 0l14 4q-4 18 4 30l0 32l-60 0l0 -32q8 -12 4 -30Z', '#c9d3e0'], ['M0 -22l0 52', null, 4], ['M-16 6l3 6l6 3l-6 3l-3 6l-3 -6l-6 -3l6 -3Z', '#fff', 0], ['M16 -6l3 6l6 3l-6 3l-3 6l-3 -6l-6 -3l6 -3Z', '#fff', 0]],
  // Controle.
  [['M-17 -20l34 0l0 52l-34 0Z', '#5a5f73'], ['M0 -20l0 -16m-10 -4q10 -8 20 0', null, 5], ['M-9 -4a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z', '#e5382a'], ['M-8 16l16 0m-16 9l16 0', null, 4, '#c9d3e0']],
  // Globo.
  [['M0 -42l0 14', null, 5], ['M-28 4a28 28 0 1 0 56 0a28 28 0 1 0 -56 0Z', '#b9d8ff'], ['M-26 -6l52 0m-52 20l52 0m-34 -36q-8 26 0 52m16 0q8 -26 0 -52', null, 3.2, '#5f7fb8'], ['M-14 -14l8 0l0 6l-8 0Z', '#fff', 0], ['M10 6l8 0l0 6l-8 0Z', '#ff9ad5', 0]],
  // Furadeira.
  [['M-34 -18l34 0l0 18l-14 0l4 26l-16 0l-4 -26l-4 0Z', '#ffb224'], ['M0 -15l10 0l0 12l-10 0Z', '#5a5f73'], ['M10 -14l28 5l-28 5Z', '#c9d3e0', 4]],
  // Purpurina.
  [['M-20 -6l40 0l-5 38l-30 0Z', '#ff8ad0'], ['M-20 -18l40 0l0 12l-40 0Z', '#fff'], ['M-10 -42l3 7l7 3l-7 3l-3 7l-3 -7l-7 -3l7 -3Z', '#ffcf3a', 3], ['M16 -40l2.6 6l6 2.6l-6 2.6l-2.6 6l-2.6 -6l-6 -2.6l6 -2.6Z', '#23b5f5', 3]],
  // Troca-troca.
  [['M-34 -10l0 -14l34 0l0 -14l30 21l-30 21l0 -14Z', '#23b5f5'], ['M34 10l0 14l-34 0l0 14l-30 -21l30 -21l0 14Z', '#ff7a4d']],
  // Paparazzi.
  [['M-36 -18l18 0l6 -10l24 0l6 10l18 0l0 44l-72 0Z', '#5a5f73'], ['M-15 4a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z', '#b9e6ff'], ['M20 -10l8 0', null, 6, '#ffcf3a'], ['M-7 -1q3 -6 9 -5', null, 4, '#fff']],
  // Café.
  [['M-26 -12l44 0q0 42 -22 42q-22 0 -22 -42Z', '#fff'], ['M18 -6q18 -2 14 12q-4 10 -18 8', null, 6], ['M-20 -7l32 0', null, 6, '#7a4a2e'], ['M-12 -22q-6 -8 0 -16m14 16q-6 -8 0 -16', null, 5, '#8f87a8']],
  // Mico.
  [['M-40 -4a11 12 0 1 0 22 0a11 12 0 1 0 -22 0Z', '#d79a63'], ['M18 -4a11 12 0 1 0 22 0a11 12 0 1 0 -22 0Z', '#d79a63'], ['M-28 -2q0 -30 28 -30q28 0 28 30q0 32 -28 32q-28 0 -28 -32Z', '#7a4a2e'], ['M-20 4q-2 -18 10 -16q10 2 10 2q0 0 10 -2q12 -2 10 16q-2 20 -20 20q-18 0 -20 -20Z', '#f0c79a', 3], ['M-11 -1l0 5m22 -5l0 5', null, 6], ['M-9 13q9 8 18 0', null, 4]],
  // Fogo dourado.
  [['M2 -42q-2 18 14 28q14 12 14 28q0 26 -30 26q-30 0 -30 -26q0 -14 10 -24q2 10 9 12q-6 -26 13 -44Z', '#ffb400'], ['M2 -8q12 12 12 26q0 14 -14 14q-14 0 -14 -14q0 -12 16 -26Z', '#fff3a0', 0], ['M30 -34l2.6 6l6 2.6l-6 2.6l-2.6 6l-2.6 -6l-6 -2.6l6 -2.6Z', '#fff', 3]],
];

export function drawIcon(c: C, item: number) {
  c.lineJoin = c.lineCap = 'round';
  for (const [d, fill, line = 5, color = INK] of ICONS[item] ?? []) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (line) {
      c.lineWidth = line;
      c.strokeStyle = color;
      c.stroke(p);
    }
  }
}

const cache = new Map<string, string>();
/** O mesmo desenho como imagem, para a página. */
export function iconUrl(item: number, size = 64): string {
  const key = `${item}/${size}`;
  let url = cache.get(key);
  if (!url) {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    const c = el.getContext('2d')!;
    c.scale(size / 100, size / 100);
    c.translate(50, 50);
    drawIcon(c, item);
    cache.set(key, (url = el.toDataURL()));
  }
  return url;
}
