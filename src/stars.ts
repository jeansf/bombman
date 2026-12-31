/**
 * Os astros, desenhados à mão em código. Cada um é uma caricatura própria: a mesma anatomia de boneco e, por
 * cima, o que faz aquela figura ser reconhecida de longe. Pés em (0,0), a cabeça fica por volta de y = -80.
 */
export type Look = 'front' | 'back' | 'side';
export interface Pose {
  /** Direção do motor: 1 cima, 2 direita, 3 baixo, 4 esquerda. */
  dir: number;
  /** Fase do passo, em radianos; `null` parado. */
  step: number | null;
  time: number;
  mood?: 'normal' | 'dizzy' | 'win' | 'burnt';
}
type C = CanvasRenderingContext2D;
export const INK = '#1c1230';

const paths = new Map<string, Path2D>();
function path(d: string) {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
}
/** Pinta e contorna. Sem `line`, só pinta. */
function put(c: C, d: string, fill: string | null, line = 3.4, color = INK) {
  const p = path(d);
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
const oval = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const dot = (c: C, x: number, y: number, r: number, fill: string, line = 0) => put(c, oval(x, y, r), fill, line);

interface Art {
  skin: string;
  shade: string;
  top: string;
  legs: string;
  shoes: string;
  /** Mangas; a mão usa a pele ou a luva. */
  sleeve: string;
  gloves?: [string, string];
  /** Mão maior, para luva de boxe. */
  fist?: number;
  behind?(c: C, look: Look, t: number): void;
  torso(c: C, look: Look, t: number): void;
  face(c: C, look: Look): void;
  hair(c: C, look: Look, t: number): void;
  eyes?: { size: number; lid?: string; lash?: boolean };
  ears?: boolean;
}

const sparkle = (c: C, x: number, y: number, r: number, color = '#fff') =>
  put(c, `M${x} ${y - r}L${x + r * 0.25} ${y - r * 0.25}L${x + r} ${y}L${x + r * 0.25} ${y + r * 0.25}L${x} ${y + r}L${x - r * 0.25} ${y + r * 0.25}L${x - r} ${y}L${x - r * 0.25} ${y - r * 0.25}Z`, color, 0);

const ART: Art[] = [
  // Maiquel Passinho: chapéu na testa, cachos soltos, uma luva só, meia branca.
  {
    skin: '#e9b78f', shade: '#cf9468', top: '#23213a', legs: '#23213a', shoes: '#111018', sleeve: '#2e2b4a', gloves: ['#ffffff', '#e9b78f'],
    torso(c, look, t) {
      if (look !== 'back') {
        put(c, 'M-7 -50L0 -30L7 -50Z', '#fff', 2.4);
        put(c, 'M-3 -48L0 -36L3 -48Z', '#e5382a', 0);
      }
      for (let i = 0; i < 7; i++) if (Math.sin(t * 5 + i * 2.1) > 0) sparkle(c, [-15, 13, -11, 16, -17, 11, 0][i], [-42, -40, -30, -30, -24, -23, -24][i], 3, '#a9b8ff');
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 4} -66q4 3 8 0`, null, 2.6);
      put(c, `M${x - 7} -60q7 5 14 0q-7 -3 -14 0Z`, '#c2453d', 2);
      put(c, `M${x - 2} -53l4 0`, null, 2);
    },
    hair(c, look, t) {
      const sway = Math.sin(t * 3) * 1.5;
      if (look === 'back') put(c, `M-33 -92q-9 22 0 38q8 8 14 2q6 7 12 1q7 6 13 -1q7 6 13 0q10 -4 8 -20q4 -10 -2 -20Z`, '#17131f');
      else if (look === 'side') put(c, `M-30 -96q-10 24 -4 40q7 8 13 1q7 5 11 -3q5 -3 3 -12l3 -18Z`, '#17131f');
      else {
        put(c, `M-29 -94q-11 16 -7 32q2 9 9 5q6 -3 4 -14q1 -10 5 -18Z`, '#17131f');
        put(c, `M29 -94q11 16 7 32q-2 9 -9 5q-6 -3 -4 -14q-1 -10 -5 -18Z`, '#17131f');
        put(c, `M4 -95q${6 + sway} 10 ${1 + sway} 19q-6 -2 -5 -8q-3 -5 -4 -10Z`, '#17131f', 2.4);
      }
      // Chapéu inclinado para a frente.
      const x = look === 'side' ? 5 : 0;
      put(c, `M${x - 25} -98q-1 -29 14 -29q5 0 11 4q6 -4 12 -4q14 1 13 29Z`, '#1d1b2c');
      put(c, `M${x - 25} -111q25 7 50 0l1 9q-26 7 -52 0Z`, '#f4f4fb', 2.6);
      put(c, `M${x - 42} -95q42 -13 84 0q-12 13 -42 12q-30 1 -42 -12Z`, '#1d1b2c');
    },
    eyes: { size: 6, lash: true },
  },
  // Fredão Prateado: bigodão, queixo de proa, terno de escamas de prata e meio pedestal na mão.
  {
    skin: '#e2ae83', shade: '#c78c5e', top: '#c9d3e0', legs: '#c9d3e0', shoes: '#f7f7ff', sleeve: '#dfe7f1',
    torso(c, look, t) {
      c.save();
      c.clip(path('M-19 -52Q0 -58 19 -52L23 -19Q0 -12 -23 -19Z'));
      for (let y = 0; y < 5; y++) for (let x = -3; x <= 3; x++) {
        const lit = Math.sin(t * 4 + x * 1.7 + y * 2.3);
        put(c, oval(x * 8 + (y % 2) * 4, -51 + y * 9, 5), lit > 0.5 ? '#ffffff' : lit > -0.3 ? '#aebccd' : '#7f90a8', 1.2, '#5d6b85');
      }
      c.restore();
      if (look === 'front') put(c, 'M-9 -54L0 -28L9 -54Z', '#e2ae83', 2.4);
      put(c, 'M-22 -22Q0 -15 22 -22L23 -17Q0 -10 -23 -17Z', '#e5382a', 2.4);
    },
    face(c, look) {
      const x = look === 'side' ? 17 : 0;
      put(c, `M${x - 5} -72q5 7 10 0`, '#d39a6c', 2.6);
      put(c, `M${x - 9} -56q9 9 18 0q-9 -2 -18 0Z`, '#fff', 2.2);
      put(c, `M${x - 17} -60q3 -9 17 -8q14 -1 17 8q-8 3 -17 0q-9 3 -17 0Z`, '#19131d', 1.6);
      put(c, `M${x - 3} -50q3 -3 6 0`, null, 2);
    },
    hair(c, look) {
      if (look === 'back') return put(c, 'M-33 -84q-3 -30 33 -31q36 1 33 31q-2 16 -10 20q-23 6 -46 0q-8 -5 -10 -20Z', '#19131d');
      if (look === 'side') return put(c, 'M30 -96q-3 -20 -32 -19q-32 2 -32 34q1 12 9 15l8 -2q-3 -12 1 -18l6 0q2 -9 8 -11q18 4 32 1Z', '#19131d');
      put(c, 'M-33 -78q-7 -37 33 -38q40 1 33 38l-5 0q0 -15 -7 -20q-20 -6 -42 0q-7 5 -7 20Z', '#19131d');
      put(c, 'M-18 -108q10 -5 20 -3', null, 2.4, '#51455f');
    },
    eyes: { size: 5.6 },
    ears: true,
  },
  // Dona Marreta: boxeadora de setenta e tantos, coque de lã, óculos, luvas de tricô.
  {
    skin: '#a86c45', shade: '#8a5231', top: '#6b3fa0', legs: '#f2e9d8', shoes: '#6b3fa0', sleeve: '#a86c45', gloves: ['#12a594', '#12a594'], fist: 11.5,
    torso(c, look) {
      put(c, 'M-22 -28Q0 -21 22 -28L23 -19Q0 -12 -23 -19Z', '#ffcf3a', 2.6);
      if (look === 'front') {
        put(c, 'M-12 -54Q0 -38 12 -54L9 -56Q0 -46 -9 -56Z', '#a86c45', 2.2);
        put(c, oval(0, -22, 6, 5), '#fff2c4', 2.2);
      }
      if (look === 'back') put(c, 'M0 -46l2.6 6l6.4 .5l-5 4l1.7 6.4l-5.7 -3.5l-5.7 3.5l1.7 -6.4l-5 -4l6.4 -.5Z', '#ffcf3a', 1.6);
    },
    face(c, look) {
      const x = look === 'side' ? 15 : 0;
      put(c, `M${x - 4} -66q4 4 8 0`, null, 2.8);
      put(c, `M${x - 8} -57q8 6 16 -1`, null, 2.8);
      put(c, `M${x + 6} -61l7 -3m-6 0l5 4`, null, 1.8, '#f3d7b8');
      if (look === 'side') put(c, oval(15, -78, 10.5), 'rgba(255,255,255,.25)', 3, '#ff7a4d');
      else {
        put(c, oval(-14, -78, 11), 'rgba(255,255,255,.25)', 3, '#ff7a4d');
        put(c, oval(14, -78, 11), 'rgba(255,255,255,.25)', 3, '#ff7a4d');
        put(c, 'M-4 -79q4 -3 8 0', null, 3, '#ff7a4d');
      }
    },
    hair(c, look) {
      put(c, oval(look === 'side' ? -8 : 0, -119, 13, 11), '#d9d4e6');
      put(c, `M${look === 'side' ? -17 : -9} -121q9 -7 18 0m-17 6q8 -6 16 0`, null, 1.8, '#8f87a8');
      if (look === 'back') put(c, 'M-33 -80q-4 -34 33 -34q37 0 33 34q-3 17 -14 18q-19 4 -38 0q-11 -2 -14 -18Z', '#d9d4e6');
      else if (look === 'side') put(c, 'M29 -93q-5 -22 -32 -21q-32 2 -31 33q1 13 9 14l7 -2q-2 -14 4 -20q22 -1 43 -4Z', '#d9d4e6');
      else put(c, 'M-33 -78q-6 -37 33 -37q39 0 33 37l-4 0q-1 -10 -5 -14q-12 -5 -24 -10q-10 7 -23 10q-5 4 -6 14Z', '#d9d4e6');
      // Faixa de tricô na testa.
      if (look !== 'back') put(c, look === 'side' ? 'M-29 -101q30 9 58 2l1 8q-30 6 -60 -2Z' : 'M-31 -98q31 -11 62 0l1 8q-32 -10 -64 0Z', '#12a594', 2.6);
      else put(c, 'M-32 -96q32 9 64 0l1 8q-33 9 -66 0Z', '#12a594', 2.6);
    },
    eyes: { size: 5 },
    ears: true,
  },
  // Élvis Topete: topete monumental, costeleta, macacão branco de gola alta.
  {
    skin: '#f3c39c', shade: '#dba177', top: '#fbf8f0', legs: '#fbf8f0', shoes: '#fbf8f0', sleeve: '#fbf8f0',
    behind(c, look) {
      if (look === 'back') return;
      put(c, 'M-25 -44Q-34 -66 -22 -66L0 -50L22 -66Q34 -66 25 -44Z', '#fbf8f0');
    },
    torso(c, look) {
      if (look === 'front') {
        put(c, 'M-10 -54L0 -28L10 -54Z', '#f3c39c', 2.4);
        for (const [x, y] of [[-14, -43], [14, -43], [-12, -34], [12, -34]]) sparkle(c, x, y, 4.5, '#2f6fd0');
      }
      if (look === 'back') {
        put(c, 'M-25 -46Q-33 -64 -20 -64Q0 -56 20 -64Q33 -64 25 -46Q0 -38 -25 -46Z', '#fbf8f0');
        put(c, 'M0 -40l4 7l8 1l-6 6l1 8l-7 -4l-7 4l1 -8l-6 -6l8 -1Z', '#f2b21c', 1.8);
      }
      put(c, 'M-23 -26Q0 -18 23 -26L23 -17Q0 -9 -23 -17Z', '#f2b21c', 2.6);
      if (look !== 'back') put(c, oval(look === 'side' ? 12 : 0, -18, 8, 6), '#e5382a', 2.4);
    },
    face(c, look) {
      const x = look === 'side' ? 17 : 0;
      put(c, `M${x - 4} -68q4 4 8 0`, null, 2.6);
      // O beiço de lado.
      put(c, `M${x - 9} -58q9 5 18 -4q-1 8 -9 8q-6 0 -9 -4Z`, '#d2645a', 2.2);
    },
    hair(c, look, t) {
      const bob = Math.sin(t * 6) * 1.2;
      const dark = '#1b1722';
      if (look === 'back') return put(c, `M-33 -80q-6 -30 6 -40q10 ${-16 + bob} 29 -14q24 0 27 20q8 14 4 34q-3 15 -12 17q-21 5 -42 0q-9 -3 -12 -17Z`, dark);
      if (look === 'side') {
        put(c, `M34 -101q9 ${-14 + bob} -4 -25q-16 -13 -38 -6q-27 8 -27 47q1 17 10 18l8 -3l2 -12l5 0l3 15l6 -3l0 -22q13 -10 35 -9Z`, dark);
        return put(c, `M-14 -118q18 -12 38 0`, null, 3, '#5a5070');
      }
      put(c, 'M-34 -88l0 25q5 5 9 -1l2 -24Z', dark, 2.6);
      put(c, 'M34 -88l0 25q-5 5 -9 -1l-2 -24Z', dark, 2.6);
      put(c, `M-35 -84q-10 -35 11 -45q17 ${-15 + bob} 41 -5q26 10 18 50l-5 0q-3 -13 -12 -15q-15 6 -28 -1q-9 1 -19 1q-3 6 -6 15Z`, dark);
      put(c, `M-20 -118q19 ${-15 + bob} 38 -3m-32 11q14 -10 29 -3`, null, 3, '#5a5070');
    },
    eyes: { size: 5.6, lid: '#e0a985' },
    ears: true,
  },
  // Carmem Quitanda: a feira na cabeça, argolas, babados.
  {
    skin: '#e6a97d', shade: '#c98758', top: '#f2b21c', legs: '#e5382a', shoes: '#f2b21c', sleeve: '#e6a97d',
    torso(c, look) {
      put(c, 'M-25 -34Q0 -26 25 -34L31 -9Q0 1 -31 -9Z', '#e5382a');
      put(c, 'M-28 -22Q0 -13 28 -22L29 -16Q0 -7 -29 -16Z', '#f2b21c', 2);
      put(c, 'M-20 -40Q0 -32 20 -40L21 -33Q0 -25 -21 -33Z', '#e6a97d', 2.2);
      if (look !== 'back') for (const [x, col] of [[-8, '#12a594'], [0, '#e5382a'], [8, '#12a594']] as const) dot(c, x, -50, 4.4, col, 1.8);
    },
    behind(c, look) {
      if (look === 'side') return;
      for (const s of [-1, 1]) {
        put(c, oval(s * 23, -45, 11, 8), '#f2b21c');
        put(c, oval(s * 27, -40, 8, 6), '#e5382a', 2.4);
      }
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 3} -67q3 3 6 0`, null, 2.4);
      put(c, `M${x - 11} -60q11 -4 22 0q-3 12 -11 12q-8 0 -11 -12Z`, '#c81e2f', 2.4);
      put(c, `M${x - 7} -59q7 -2 14 0l-1 4q-6 1 -12 0Z`, '#fff', 0);
      if (look === 'front') {
        dot(c, -23, -65, 5, 'rgba(229,56,42,.32)');
        dot(c, 23, -65, 5, 'rgba(229,56,42,.32)');
      }
    },
    hair(c, look, t) {
      if (look === 'back') put(c, 'M-33 -84q-2 -24 33 -24q35 0 33 24q-2 17 -12 20q-21 6 -42 0q-10 -4 -12 -20Z', '#2a1620');
      // Turbante.
      put(c, look === 'side' ? 'M-34 -86q-4 -28 28 -28q32 0 36 22q-10 6 -30 4q-16 2 -26 14q-7 -4 -8 -12Z' : 'M-35 -88q0 -27 35 -27q35 0 35 27q-10 -7 -20 -7q-15 -2 -30 0q-10 0 -20 7Z', '#e5382a');
      put(c, look === 'side' ? 'M-30 -98q28 -9 56 0' : 'M-31 -98q31 -10 62 0', null, 2.6, '#f2b21c');
      const w = Math.sin(t * 5) * 1.5;
      c.save();
      c.translate(w, 0);
      // Abacaxi, bananas, uvas e uma laranja.
      put(c, 'M-3 -140q-9 -8 -8 -17q6 3 8 8q-1 -9 4 -15q5 6 4 15q3 -6 9 -8q1 10 -8 17Z', '#2f9e44', 2.4);
      put(c, oval(1, -128, 11, 14), '#f7c531');
      put(c, 'M-7 -134l15 12m-17 -4l12 9m4 -23l-14 14m18 -6l-14 14', null, 1.6, '#b9791a');
      put(c, 'M-31 -108q-8 -14 -1 -26q4 -1 5 3q-3 10 8 19q-4 7 -12 4Z', '#ffe066', 2.6);
      put(c, 'M-22 -108q-6 -13 2 -24q4 0 4 4q-3 10 8 17q-5 7 -14 3Z', '#ffd43b', 2.6);
      for (const [x, y] of [[17, -121], [26, -119], [14, -113], [22, -112], [30, -111], [19, -105], [27, -104]]) dot(c, x, y, 5.2, '#8a4fd0', 2);
      dot(c, -7, -112, 8, '#ff8a2a', 2.6);
      c.restore();
      if (look !== 'back') {
        const xs = look === 'side' ? [-6] : [-34, 34];
        for (const x of xs) put(c, oval(x, -58, 5.5, 7), null, 3.6, '#f2b21c');
      }
    },
    eyes: { size: 6.4, lash: true },
  },
  // Tio Relativo: cabelo eletrizado, bigode de vassoura, suéter gasto e giz na mão.
  {
    skin: '#f0c7a3', shade: '#d7a27a', top: '#8a6f4d', legs: '#5a5f73', shoes: '#3a2c2a', sleeve: '#9c7f59',
    torso(c, look) {
      if (look !== 'back') {
        put(c, 'M-11 -54L0 -42L11 -54L8 -57L0 -50L-8 -57Z', '#fff', 2.2);
        put(c, 'M-3 -46l6 0l2 14l-5 5l-5 -5Z', '#12797a', 2);
      }
      put(c, 'M-22 -22Q0 -15 22 -22', null, 2, '#5f4a30');
      put(c, 'M10 -34l8 -1l0 8l-8 1Z', '#c08f4d', 1.8);
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 6} -73q6 9 12 0`, '#e3ad83', 2.6);
      put(c, `M${x - 6} -55q6 5 12 0`, null, 2.4);
      put(c, `M${x - 17} -57q2 -10 17 -10q15 0 17 10q-5 -2 -8 1q-5 -4 -9 0q-4 -4 -9 0q-4 -3 -8 -1Z`, '#f3f1f6', 2.4);
      if (look === 'front') put(c, 'M-14 -97q14 -4 28 0m-24 -6q10 -3 20 0', null, 1.8, '#c58d64');
    },
    hair(c, look, t) {
      const z = Math.sin(t * 9) * 1.6;
      const white = '#f3f1f6';
      if (look === 'back') return put(c, `M-31 -62l-12 2l4 -10l-12 ${-3 + z}l9 -9l-9 -10l12 -2l-4 -13l13 3l1 -13l12 7l7 ${-12 + z}l10 10l10 -10l5 12l13 -6l0 13l12 0l-6 11l11 6l-11 7l9 ${10 + z}l-13 1l3 10l-12 -2q-22 9 -47 8Z`, white);
      if (look === 'side') return put(c, `M24 -103l5 -12l-12 2l-5 ${-13 + z}l-10 10l-11 -9l-3 12l-14 -3l2 13l-13 3l8 10l-11 8l12 5l-6 ${11 + z}l12 -1l2 11l10 -7l6 -6q-2 -14 4 -22q10 -11 24 -12Z`, white);
      put(c, `M-27 -78l-4 14l-7 -5l-9 5l2 -11l-11 ${-3 + z}l10 -8l-9 -10l13 -1l-3 -13l12 4l3 -12l10 7l7 ${-13 + z}q8 -3 -4 13q-13 8 -20 33Z`, white);
      put(c, `M27 -78l4 14l7 -5l9 5l-2 -11l11 ${-3 - z}l-10 -8l9 -10l-13 -1l3 -13l-12 4l-3 -12l-10 7l-7 ${-13 - z}q-8 -3 4 13q13 8 20 33Z`, white);
      put(c, `M-15 -108l3 -13l9 7l7 ${-11 + z}l5 12l9 -5l0 11q-16 -6 -33 -1Z`, white, 2.6);
    },
    eyes: { size: 5.2, lid: '#e0b28c' },
    ears: true,
  },
  // Frida Flor: a sobrancelha, a coroa de flores, o xale.
  {
    skin: '#c98d61', shade: '#aa6f45', top: '#12797a', legs: '#e5382a', shoes: '#3b1f2b', sleeve: '#f4efe2',
    torso(c, look) {
      put(c, 'M-23 -28Q0 -20 23 -28L31 -6Q0 3 -31 -6Z', '#b3202c');
      put(c, 'M-29 -12Q0 -3 29 -12', null, 3.4, '#ffcf3a');
      put(c, look === 'back' ? 'M-26 -48Q0 -58 26 -48L0 -22Z' : 'M-26 -48Q0 -58 26 -48L21 -26L5 -40L0 -34L-5 -40L-21 -26Z', '#ff7a4d', 3);
      if (look === 'front') for (const x of [-8, 0, 8]) dot(c, x, -50 + Math.abs(x) * -0.2 + 2, 3.6, '#2ec4b6', 1.6);
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 4} -68q4 4 8 0`, null, 2.6);
      put(c, `M${x - 8} -58q4 -5 8 -2q4 -3 8 2q-8 7 -16 0Z`, '#c81e2f', 2.2);
      put(c, look === 'side' ? 'M4 -89q8 -7 15 0q5 -4 9 -3' : 'M-27 -88q12 -9 27 0q15 -9 27 0q-13 -4 -27 3q-14 -7 -27 -3Z', '#1d121b', look === 'side' ? 4.4 : 1.4);
      if (look === 'front') {
        dot(c, -22, -64, 4.6, 'rgba(229,56,42,.3)');
        dot(c, 22, -64, 4.6, 'rgba(229,56,42,.3)');
      }
    },
    hair(c, look, t) {
      const dark = '#231722';
      if (look === 'back') {
        put(c, 'M-33 -84q-3 -29 33 -29q36 0 33 29q-3 18 -13 20q-20 5 -40 0q-10 -3 -13 -20Z', dark);
        put(c, 'M0 -108l0 44', null, 2, '#5b4456');
      } else if (look === 'side') put(c, 'M29 -95q-5 -20 -32 -19q-32 2 -31 33q1 14 10 14l10 -4q-2 -14 6 -20q16 0 37 -4Z', dark);
      else put(c, 'M-33 -76q-7 -38 33 -38q40 0 33 38l-3 0q-3 -17 -30 -29q-27 12 -30 29Z', dark);
      // Tranças enroladas e flores por cima.
      put(c, look === 'side' ? 'M-30 -104q28 -16 54 0q-26 -7 -54 0Z' : 'M-31 -103q31 -18 62 0q-31 -8 -62 0Z', '#3a2636');
      const flower = (x: number, y: number, r: number, col: string, mid: string) => {
        const a0 = Math.sin(t * 2 + x) * 0.1;
        for (let k = 0; k < 5; k++) {
          const a = a0 + (k * Math.PI * 2) / 5;
          dot(c, Math.round((x + Math.cos(a) * r * 0.62) * 4) / 4, Math.round((y + Math.sin(a) * r * 0.62) * 4) / 4, r * 0.58, col, 1.8);
        }
        dot(c, x, y, r * 0.4, mid, 1.4);
      };
      put(c, 'M-34 -106q-10 2 -10 10q9 1 13 -6m65 -4q10 2 10 10q-9 1 -13 -6', '#2f9e44', 2);
      flower(-24, -109, 10, '#ff5fa2', '#ffcf3a');
      flower(24, -109, 10, '#ffcf3a', '#e5382a');
      flower(0, -116, 13, '#e5382a', '#ffcf3a');
    },
    eyes: { size: 5.8, lash: true },
  },
  // Rei Pelota: sorriso de campeão, coroa pequena e meião arriado.
  {
    skin: '#7a4a2e', shade: '#5f3620', top: '#ffd21f', legs: '#2a66c8', shoes: '#17131f', sleeve: '#ffd21f',
    torso(c, look) {
      put(c, 'M-22 -24Q0 -17 22 -24L23 -12Q0 -5 -23 -12Z', '#2a66c8', 3);
      if (look === 'back') {
        put(c, 'M-11 -44l5 -3l0 17', null, 3.6, '#157a3c');
        put(c, oval(5, -38, 5, 8), null, 3.6, '#157a3c');
      } else put(c, 'M-10 -55L0 -44L10 -55', null, 4.4, '#157a3c');
    },
    face(c, look) {
      const x = look === 'side' ? 15 : 0;
      put(c, `M${x - 7} -69q7 6 14 0q-7 -5 -14 0Z`, '#633a22', 2.4);
      put(c, `M${x - 13} -61q13 -3 26 0q-3 13 -13 13q-10 0 -13 -13Z`, '#fff', 2.6);
      put(c, `M${x - 12} -56q12 3 24 0`, null, 1.4);
    },
    hair(c, look) {
      const dark = '#17131f';
      if (look === 'back') put(c, 'M-34 -82q-4 -35 34 -35q38 0 34 35q-3 14 -12 16q-22 5 -44 0q-9 -2 -12 -16Z', dark);
      else if (look === 'side') put(c, 'M29 -97q-3 -21 -31 -20q-33 1 -32 34q1 12 9 13l5 -4q0 -12 7 -19l22 -1Z', dark);
      else put(c, 'M-34 -80q-6 -38 34 -38q40 0 34 38l-5 0q0 -12 -5 -18q-24 -6 -48 0q-5 6 -5 18Z', dark);
      const x = look === 'side' ? -4 : 0;
      put(c, `M${x - 14} -112l-4 -18l10 7l8 -12l8 12l10 -7l-4 18q-14 5 -28 0Z`, '#ffcf3a');
      dot(c, x, -119, 3, '#e5382a', 1.6);
    },
    eyes: { size: 5.8 },
    ears: true,
  },
];

export const lookOf = (dir: number): Look => (dir === 1 ? 'back' : dir === 3 || dir === 0 ? 'front' : 'side');

function eye(c: C, x: number, y: number, art: Art, look: Look, pose: Pose) {
  const { size, lid, lash } = { size: 5.6, ...art.eyes };
  if (pose.mood === 'dizzy') {
    c.beginPath();
    for (let a = 0; a < 11; a += 0.5) c.lineTo(x + Math.cos(a + pose.time * 6) * a * 0.62, y + Math.sin(a + pose.time * 6) * a * 0.62);
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    return c.stroke();
  }
  // Pisca de vez em quando.
  if (pose.mood !== 'win' && (pose.time * 0.37 + art.legs.charCodeAt(2) * 0.13) % 1 < 0.035) return put(c, `M${x - size} ${y}q${size} 4 ${size * 2} 0`, null, 2.6);
  if (pose.mood === 'win') return put(c, `M${x - size} ${y + 2}q${size} -9 ${size * 2} 0`, null, 3.2);
  put(c, oval(x, y, size, size * 1.2), '#fff', 2.2);
  dot(c, x + (look === 'side' ? 1.8 : 0), y + 1, size * 0.56, INK);
  dot(c, x + (look === 'side' ? 2.8 : 1.2), y - 1.4, size * 0.2, '#fff');
  if (lid) put(c, `M${x - size - 0.6} ${y - 0.5}a${size + 0.6} ${size * 1.25} 0 0 1 ${size * 2 + 1.2} 0Z`, lid, 2);
  if (lash) put(c, `M${x - size} ${y - 3}l-3.5 -3.5m${size * 2 + 3.5} 3.5l3.5 -3.5`, null, 2);
}

/** Objeto de cena: o meio pedestal do Fredão e o giz do Tio Relativo. */
function prop(c: C, star: number, x: number, y: number) {
  if (star === 1) {
    put(c, `M${x - 1.6} ${y + 14}L${x - 1.6} ${y - 30}l3.2 0L${x + 1.6} ${y + 14}Z`, '#e8edf5', 2);
    put(c, oval(x, y - 34, 5.5, 7), '#2a2438', 2.4);
  }
  if (star === 5) put(c, `M${x - 1} ${y - 12}l4 0l0 9l-4 0Z`, '#fff', 1.8);
  if (star === 6) {
    put(c, `M${x - 1.2} ${y + 8}l0 -24l3 0l0 24Z`, '#c08f4d', 1.8);
    put(c, `M${x - 2.6} ${y - 16}q-1 -7 3 -11q4 5 2.6 11Z`, '#23b5f5', 1.8);
  }
}

export function drawStar(c: C, star: number, pose: Pose) {
  const art = ART[star];
  const look = lookOf(pose.dir);
  const moving = pose.step !== null;
  const swing = moving ? Math.sin(pose.step!) : 0;
  const hop = moving ? Math.abs(Math.cos(pose.step!)) * 4 : Math.sin(pose.time * 3 + star) * 0.8;
  const win = pose.mood === 'win';
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (pose.dir === 4) c.scale(-1, 1);

  // Pernas.
  const leg = (side: number, s: number) => {
    const x = look === 'side' ? s * 11 + side * 3 : side * 9;
    const y = look === 'side' ? -Math.max(0, side * swing) * 4 : -Math.max(0, s) * 7;
    c.save();
    c.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
    put(c, 'M-6 -22L6 -22L5.5 -5L-5.5 -5Z', art.legs);
    if (star === 0) put(c, 'M-5.6 -9.5L5.6 -9.5L5.5 -4L-5.5 -4Z', '#fff', 2.2);
    if (star === 7) put(c, 'M-5.8 -14L5.8 -14L5.5 -4L-5.5 -4Z', '#fff', 2.4);
    put(c, look === 'side' ? 'M-7 -6q8 -3 14 1q5 1 4 6l-18 0Z' : 'M-8 0q-1 -8 8 -8q9 0 8 8Z', art.shoes);
    c.restore();
  };
  leg(-1, -swing);
  leg(1, swing);

  c.translate(0, -hop);
  const hand = (side: number) => {
    const s = side * swing;
    const glove = art.gloves?.[side < 0 ? 0 : 1] ?? art.skin;
    let x = look === 'side' ? -s * 14 + 2 : side * 27;
    let y = look === 'side' ? -26 : -25 - s * 5;
    if (win) [x, y] = [side * 33, -74 - Math.abs(Math.sin(pose.time * 8)) * 8];
    else if (star === 2) [x, y] = look === 'side' ? [16 + s * 7, -36 - side * 3] : [side * 25, -38 - s * 5];
    [x, y] = [Math.round(x * 2) / 2, Math.round(y * 2) / 2];
    const sx = look === 'side' ? 0 : side * 18;
    c.lineWidth = 14;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(sx, -45);
    c.quadraticCurveTo(look === 'side' ? x * 0.3 - 3 : side * 28, (y - 45) / 2 - 2, x, y);
    c.stroke();
    c.lineWidth = 8;
    c.strokeStyle = art.sleeve;
    c.stroke();
    if (side > 0) prop(c, star, x + (look === 'side' ? 3 : 2), y);
    dot(c, x, y, art.fist ?? 6.6, glove, 3);
    if (star === 0 && side < 0) sparkle(c, x + 1, y - 1, 5 + Math.sin(pose.time * 7) * 2, '#bcd0ff');
    if (star === 2) put(c, `M${x - 6} ${y + 3}q6 4 12 0`, null, 2, '#0a6d62');
  };
  if (look === 'side') hand(-1);
  if (look === 'back') {
    hand(-1);
    hand(1);
  }
  art.behind?.(c, look, pose.time);
  put(c, 'M-19 -52Q0 -58 19 -52L23 -19Q0 -12 -23 -19Z', art.top);
  art.torso(c, look, pose.time);

  // Cabeça.
  c.save();
  c.translate(0, moving ? Math.round(Math.sin(pose.step! * 2) * 2) / 2 : 0);
  if (art.ears && look !== 'side') for (const s of [-1, 1]) put(c, oval(s * 33, -76, 6, 8), art.skin);
  put(c, look === 'side'
    ? 'M-30 -82q0 -30 31 -30q29 0 29 27q6 4 3 8q0 11 -5 18q-6 11 -24 11q-34 0 -34 -34Z'
    : 'M-33 -82q0 -30 33 -30q33 0 33 30q0 34 -33 35q-33 -1 -33 -35Z', art.skin);
  if (look !== 'back') {
    put(c, look === 'side' ? 'M-22 -58q14 12 34 7q10 -3 14 -10q-2 14 -22 14q-18 0 -26 -11Z' : 'M-27 -63q8 12 27 12q19 0 27 -12q-7 16 -27 16q-20 0 -27 -16Z', art.shade, 0);
    if (look === 'side') eye(c, 15, -78, art, look, pose);
    else {
      eye(c, -14, -78, art, look, pose);
      eye(c, 14, -78, art, look, pose);
    }
    art.face(c, look);
  }
  art.hair(c, look, pose.time);
  if (art.ears && look === 'side') put(c, oval(-6, -74, 6, 8), art.skin);
  c.restore();
  if (look === 'side') hand(1);
  if (look === 'front') {
    hand(-1);
    hand(1);
  }
  c.restore();
}

/** Queimado: só a silhueta de fuligem e dois olhos arregalados. */
export function drawBurnt(c: C, star: number, time: number) {
  const s = burnt(star);
  c.drawImage(s, -60, -165, 120, 180);
  for (const x of [-14, 14]) {
    dot(c, x, -78, 7, '#fff');
    dot(c, x + Math.sin(time * 14) * 2, -78, 2.8, INK);
  }
}
const soot = new Map<number, HTMLCanvasElement>();
function burnt(star: number) {
  let el = soot.get(star);
  if (!el) {
    el = document.createElement('canvas');
    el.width = 240;
    el.height = 360;
    const c = el.getContext('2d')!;
    c.scale(2, 2);
    c.translate(60, 165);
    drawStar(c, star, { dir: 3, step: null, time: 0.5, mood: 'win' });
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#2b2233';
    c.fillRect(-60, -165, 120, 180);
    soot.set(star, el);
  }
  return el;
}
