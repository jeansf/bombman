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
  mood?: Mood;
}
export type Mood = 'normal' | 'blink' | 'dizzy' | 'win' | 'burnt' | 'left' | 'right';
type C = CanvasRenderingContext2D;
export const INK = '#1c1230';

/** No boneco em 3D o volume já desenha a forma: o traço afina. */
let thin = 1;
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
    c.lineWidth = line * thin;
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
  /** `glance`: os olhos correm de um lado para o outro. */
  eyes?: { size: number; lid?: string; lash?: boolean; glance?: boolean };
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
  // Chuque Nórris: chapéu de caubói, barba ruiva fechada, camisa jeans.
  {
    skin: '#edb58c', shade: '#d29468', top: '#4f7fb5', legs: '#8a6a45', shoes: '#4a2c1a', sleeve: '#5b8cc4',
    torso(c, look) {
      put(c, 'M-22 -23Q0 -16 22 -23L23 -17Q0 -10 -23 -17Z', '#4a2c1a', 2.4);
      if (look === 'back') return put(c, 'M-21 -44Q0 -34 21 -44', null, 2.4, '#35608f');
      put(c, 'M0 -52l0 32', null, 2.2, '#35608f');
      put(c, 'M-16 -42l10 0l0 8l-5 3l-5 -3Zm22 0l10 0l0 8l-5 3l-5 -3Z', '#6d9dd3', 1.8);
      put(c, oval(look === 'side' ? 12 : 0, -17, 7, 5), '#ffcf3a', 2.4);
    },
    face(c, look) {
      if (look === 'side') put(c, 'M2 -73q10 -1 14 5q9 -2 16 2q4 21 -12 24q-22 2 -28 -14q3 -10 10 -17Z', '#b5602b', 2.8);
      else put(c, 'M-33 -80q5 14 14 13q6 -6 19 -5q13 -1 19 5q9 1 14 -13q3 41 -33 41q-36 0 -33 -41Z', '#b5602b', 2.8);
      const x = look === 'side' ? 17 : 0;
      put(c, `M${x - 4} -71q4 4 8 0`, null, 2.6);
      put(c, `M${x - 8} -58q8 -3 16 0`, null, 3.2);
      put(c, look === 'side' ? 'M8 -88l15 3' : 'M-23 -90l16 4m30 -4l-16 4', null, 4.4, '#8d471d');
    },
    hair(c, look) {
      if (look === 'back') put(c, 'M-33 -92q-3 26 4 33q29 9 58 0q7 -7 4 -33Z', '#b5602b');
      if (look === 'side') put(c, 'M-31 -94q-6 28 4 35l13 -2q-3 -14 6 -21l0 -12Z', '#b5602b');
      const x = look === 'side' ? 3 : 0;
      put(c, `M${x - 24} -98q-2 -31 11 -33q8 0 13 6q5 -6 13 -6q13 2 11 33Z`, '#d9b27a');
      put(c, `M${x - 24} -107q24 7 48 0l1 8q-25 7 -50 0Z`, '#6b3f22', 2.2);
      put(c, `M${x - 46} -108q8 12 46 10q38 2 46 -10q3 20 -18 22q-28 4 -56 0q-21 -2 -18 -22Z`, '#d9b27a');
    },
    eyes: { size: 5, lid: '#d99f75' },
  },
  // Grétchi do GIF: cabelão, óculos escuros na testa, blazer de paetê.
  {
    skin: '#e8b08a', shade: '#cc8d66', top: '#ff4f9a', legs: '#2b2140', shoes: '#ffcf3a', sleeve: '#ff6fae',
    behind(c, look, t) {
      if (look === 'back') return;
      const z = Math.round(Math.sin(t * 3) * 3) / 2;
      put(c, look === 'side' ? `M-26 -98q-18 30 ${-10 + z} 66q14 6 26 -4l4 -50Z` : `M-31 -96q-17 34 ${-8 + z} 62q10 5 18 -3l42 0q8 8 18 3q17 -28 ${-8 - z} -62Z`, '#e9b949');
    },
    torso(c, look, t) {
      if (look === 'front') put(c, 'M-9 -54L0 -30L9 -54Z', '#2b2140', 2.4);
      for (let i = 0; i < 8; i++) if (Math.sin(t * 5 + i * 1.9) > -0.2) sparkle(c, [-15, 14, -12, 16, -17, 11, -4, 5][i], [-43, -41, -32, -31, -23, -22, -21, -26][i], 3.2, '#ffe3f0');
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 3} -67q3 3 6 0`, null, 2.4);
      put(c, `M${x - 10} -58q5 -6 10 -2q5 -4 10 2q-10 10 -20 0Z`, '#e0336f', 2.4);
      put(c, `M${x - 9} -58q9 3 18 0`, null, 1.8);
      put(c, look === 'side' ? 'M8 -91q8 -5 15 -1' : 'M-23 -90q8 -7 16 -2m30 -2q0 0 0 4q-8 -7 -16 -2', null, 3.2, '#7a4a1c');
      if (look === 'front') for (const s of [-23, 23]) dot(c, s, -65, 5, 'rgba(229,56,42,.28)');
    },
    hair(c, look, t) {
      const z = Math.round(Math.sin(t * 3) * 3) / 2;
      const gold = '#e9b949';
      if (look === 'back') {
        put(c, `M-33 -84q0 -32 33 -32q33 0 33 32q14 26 ${4 + z} 52q-37 12 -74 0q-10 -26 4 -52Z`, gold);
        put(c, 'M-14 -88q-8 26 0 46m28 -46q8 26 0 46m-14 -50l0 52', null, 2.2, '#b98420');
      } else {
        put(c, look === 'side' ? 'M29 -96q-6 -21 -32 -20q-31 2 -31 34q0 14 8 22q8 -4 7 -14q0 -14 12 -20q20 2 36 -2Z' : 'M-34 -70q-5 -46 34 -46q39 0 34 46q-7 -4 -8 -14q-3 -12 -15 -18q-8 12 -37 16q-3 10 -8 16Z', gold);
      }
      // Óculos escuros na testa.
      if (look === 'side') put(c, 'M4 -112q14 -4 22 4q0 9 -9 9q-10 0 -13 -13Zm0 2l-28 8', '#2b2140', 2.4);
      if (look === 'front') put(c, 'M-27 -110q13 -7 26 0q-1 12 -13 12q-11 0 -13 -12Zm28 0q13 -7 26 0q-2 12 -13 12q-12 0 -13 -12Z', '#2b2140', 2.4, '#ffcf3a');
    },
    eyes: { size: 6, lash: true },
  },
  // Rique Rolado: topete ruivo de bom moço, sardas, paletó roxo com ombreira.
  {
    skin: '#f7cba6', shade: '#dfa57b', top: '#6f4bb8', legs: '#2f3b57', shoes: '#f4efe2', sleeve: '#7e5acb',
    torso(c, look) {
      if (look === 'back') return put(c, 'M0 -40l0 24', null, 2.2, '#4c2f8c');
      put(c, 'M-10 -54L0 -24L10 -54Z', '#ffd84d', 2.4);
      put(c, 'M-10 -54l-6 12l12 12m14 -24l6 12l-12 12', null, 2.4, '#4c2f8c');
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 4} -69q4 4 8 0`, null, 2.6);
      put(c, `M${x - 10} -61q10 4 20 -1q-2 10 -10 10q-8 0 -10 -9Z`, '#fff', 2.4);
      for (const [a, b] of look === 'side' ? [[8, -67], [4, -64], [25, -66]] : [[-22, -67], [-17, -64], [-25, -62], [22, -67], [17, -64], [25, -62]]) dot(c, a, b, 1.4, '#cf7f4c');
      put(c, look === 'side' ? 'M8 -91q8 -4 15 0' : 'M-22 -91q8 -4 15 0m14 0q7 -4 15 0', null, 3.4, '#b9521d');
    },
    hair(c, look, t) {
      const b = Math.round(Math.sin(t * 5) * 2) / 2;
      const red = '#dd6b2a';
      if (look === 'back') return put(c, `M-33 -84q-3 -26 8 -32q12 ${-10 + b} 28 -9q28 2 30 41q-3 12 -11 14q-22 5 -44 0q-9 -3 -11 -14Z`, red);
      if (look === 'side') return put(c, `M36 -106q2 ${-15 + b} -12 -19q-20 -5 -36 5q-22 8 -20 38q1 12 7 13l7 -3l2 -13l5 0l4 -14q26 4 43 -7Z`, red);
      put(c, `M-33 -80q-7 -29 8 -37q10 ${-15 + b} 32 -13q22 1 24 16q8 12 3 34l-5 0q0 -14 -6 -19q-24 5 -46 -2q-5 7 -5 21Z`, red);
      put(c, 'M-15 -113q12 -9 32 -7m-28 14q14 -6 30 -5', null, 2.4, '#f39a5b');
    },
    eyes: { size: 5.6 },
    ears: true,
  },
  // Quianu Tristonho: cabelo comprido, barba rala, sobrancelha caída e um sanduíche.
  {
    skin: '#e6b78f', shade: '#c79068', top: '#8b7355', legs: '#3f5573', shoes: '#5a3a24', sleeve: '#9a8263',
    torso(c, look) {
      if (look === 'back') return put(c, 'M-20 -28q20 6 40 0', null, 2.2, '#5f4c35');
      put(c, 'M-10 -55L-7 -17L7 -17L10 -55Q0 -50 -10 -55Z', '#dfe3e6', 2.4);
      put(c, 'M-20 -29l9 2m31 -2l-9 2', null, 2.2, '#5f4c35');
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, look === 'side' ? 'M0 -62q8 6 16 4q8 -8 16 -2q-1 15 -16 14q-13 0 -16 -16Z' : 'M-24 -64q6 5 12 1q5 -6 12 -4q7 -2 12 4q6 4 12 -1q-4 18 -24 18q-20 0 -24 -18Z', '#4a3a35', 1.6);
      put(c, `M${x - 4} -71q4 4 8 0`, null, 2.6);
      put(c, `M${x - 7} -54q7 -6 14 0`, '#c98a72', 2.6);
      put(c, look === 'side' ? 'M8 -92l16 5' : 'M-7 -94l-17 6m31 -6l17 6', null, 4, '#211a22');
    },
    hair(c, look, t) {
      const z = Math.round(Math.sin(t * 2) * 2) / 2;
      const dark = '#211a22';
      if (look === 'back') return put(c, `M-33 -84q-2 -32 33 -32q35 0 33 32q4 22 ${-2 + z} 32q-31 8 -64 0q-5 -12 0 -32Z`, dark);
      if (look === 'side') return put(c, `M28 -98q-5 -19 -31 -18q-34 1 -32 38q0 18 4 27q12 5 19 -2q-2 -22 4 -32q12 -12 36 -13Z`, dark);
      put(c, `M0 -103q-20 6 -23 24q-1 15 ${-3 + z} 26q-10 3 -14 -4q-10 -58 39 -59q50 2 40 59q-4 7 -14 4q-3 -11 ${-3 + z} -26q-3 -18 -22 -24Z`, dark);
    },
    eyes: { size: 5.4, lid: '#d3a078' },
  },
  // Nicolau Jaula: olhos esbugalhados, entradas, sorriso que não acaba, camisa de praia.
  {
    skin: '#f0c19a', shade: '#d49a70', top: '#14a38b', legs: '#e8d9b8', shoes: '#7a4a2e', sleeve: '#14a38b',
    torso(c, look) {
      for (const [x, y, k] of [[-14, -42, '#ff7a4d'], [13, -38, '#ffcf3a'], [-9, -25, '#ffcf3a'], [15, -24, '#ff7a4d'], [2, -34, '#fff']] as const) {
        put(c, `M${x} ${y - 5}q4 2 2 4q5 0 4 3q-4 3 -6 1q-1 4 -4 2q-3 -4 0 -5q-4 -2 -1 -4q3 -1 5 -1Z`, k, 1.2);
      }
      if (look === 'front') put(c, 'M-10 -55L0 -40L10 -55', '#f0c19a', 2.6);
    },
    face(c, look) {
      const x = look === 'side' ? 14 : 0;
      put(c, `M${x - 4} -70q4 5 8 0`, '#dba67d', 2.6);
      put(c, `M${x - 17} -63q17 5 34 0q-2 17 -17 17q-15 0 -17 -17Z`, '#fff', 2.8);
      put(c, `M${x - 15} -55q15 4 30 0m-23 -6l1 13m7 -12l0 13m8 -14l-1 13`, null, 1.5);
      put(c, look === 'side' ? 'M6 -98q10 -8 18 -1' : 'M-25 -96q8 -10 18 -4m32 4q-8 -10 -18 -4', null, 4, '#5a3a22');
    },
    hair(c, look) {
      const brown = '#6b4527';
      if (look === 'back') return put(c, 'M-33 -84q-2 -32 33 -32q35 0 33 32q0 16 -9 21q-24 6 -48 0q-9 -5 -9 -21Z', brown);
      if (look === 'side') return put(c, 'M14 -110q-11 -10 -26 -5q-24 5 -22 35q1 15 9 17l8 -4q-2 -14 4 -21q2 -14 27 -22Z', brown);
      put(c, 'M-33 -74q-7 -26 7 -36q8 -7 20 -7l6 10l6 -10q12 0 20 7q14 10 7 36l-5 -2q1 -17 -8 -27l-14 -3l-6 5l-6 -5l-14 3q-9 10 -8 27Z', brown);
    },
    eyes: { size: 8.4 },
    ears: true,
  },
  // Duáine Rochedo: careca que brilha, uma sobrancelha no teto, ombros de armário.
  {
    skin: '#b97a4f', shade: '#995d37', top: '#d9402f', legs: '#39404f', shoes: '#f2f2f2', sleeve: '#b97a4f', fist: 8.4,
    behind(c, look) {
      if (look !== 'side') for (const s of [-1, 1]) put(c, oval(s * 22, -45, 12, 11), '#b97a4f');
    },
    torso(c, look) {
      put(c, 'M-19 -52L-12 -53Q-10 -42 -20 -38Zm38 0L12 -53Q10 -42 20 -38Z', '#b97a4f', 2.4);
      if (look !== 'back') put(c, 'M-12 -34q6 5 12 0q6 5 12 0', null, 2.4, '#9c2417');
      put(c, 'M-22 -22Q0 -15 22 -22', null, 3.4, '#9c2417');
    },
    face(c, look) {
      const x = look === 'side' ? 16 : 0;
      put(c, `M${x - 5} -69q5 5 10 0`, '#a3673f', 2.6);
      put(c, `M${x - 9} -57q10 5 19 -4`, null, 3.2);
      put(c, look === 'side' ? 'M6 -92q8 -15 19 -5' : 'M-24 -88l17 4', null, 5, '#231914');
      if (look === 'front') {
        put(c, 'M6 -92q8 -15 19 -5', null, 5, '#231914');
        put(c, 'M8 -103q8 -6 15 -1', null, 2, '#95593a');
      }
    },
    hair(c, look) {
      put(c, look === 'side' ? 'M-8 -108q8 -3 15 -1' : 'M-16 -106q7 -5 14 -4', null, 4.4, '#e2b08c');
      if (look === 'back') put(c, 'M-12 -56q12 4 24 0m-20 5q8 3 16 0', null, 2.2, '#95593a');
    },
    eyes: { size: 5.2 },
    ears: true,
  },
  // João Travolto: cabelo penteado para trás, furinho no queixo, olhando para todo lado.
  {
    skin: '#efbd96', shade: '#d39a70', top: '#b8792b', legs: '#2f5d62', shoes: '#efe4cd', sleeve: '#cb8a37',
    torso(c, look) {
      if (look === 'back') return put(c, 'M0 -36l0 20', null, 2.2, '#865316');
      put(c, 'M-11 -54L0 -26L11 -54Z', '#58c1c4', 2.4);
      put(c, 'M-11 -54l-7 11l13 11m16 -22l7 11l-13 11', null, 2.4, '#865316');
    },
    face(c, look) {
      const x = look === 'side' ? 17 : 0;
      put(c, `M${x - 5} -70q5 5 10 0`, '#dda47a', 2.6);
      put(c, oval(x, -59, 5, 3.6), '#8f3f38', 2.4);
      put(c, `M${x} -51l0 3`, null, 2.4);
      put(c, look === 'side' ? 'M7 -94q8 -5 17 1' : 'M-24 -92q8 -8 17 -3m31 3q-8 -8 -17 -3', null, 4, '#1d1720');
    },
    hair(c, look) {
      const dark = '#1d1720';
      if (look === 'back') return put(c, 'M-33 -86q0 -32 33 -32q33 0 33 32q4 18 -5 28q-28 8 -56 0q-9 -10 -5 -28Z', dark);
      if (look === 'side') {
        put(c, 'M29 -100q-8 -20 -34 -18q-31 3 -30 38q1 20 8 24q9 1 12 -5q-2 -14 5 -22l5 0q4 -14 34 -17Z', dark);
        return put(c, 'M16 -108q-22 -2 -34 18', null, 2.6, '#584d61');
      }
      put(c, 'M-33 -70q-9 -48 33 -48q42 0 33 48l-6 -3q2 -20 -8 -29q-19 -8 -38 0q-10 9 -8 29Z', dark);
      put(c, 'M-17 -112q-6 4 -9 10m17 -11q-3 3 -4 6m21 -5q7 4 10 10', null, 2.4, '#584d61');
    },
    eyes: { size: 6, glance: true },
    ears: true,
  },
  // Ópera Uínfri: cabelo de apresentadora, brincos, vestido coral e um presente na mão.
  {
    skin: '#94593a', shade: '#784428', top: '#ff6b57', legs: '#94593a', shoes: '#5b2a86', sleeve: '#ff6b57',
    behind(c, look) {
      if (look !== 'back') put(c, look === 'side' ? 'M-20 -112q-28 14 -20 46q5 16 24 12l14 -30Z' : 'M-30 -108q-22 20 -12 46q6 12 18 8l48 0q12 4 18 -8q10 -26 -12 -46Z', '#2a1a1c');
    },
    torso(c, look) {
      put(c, 'M-22 -28Q0 -20 22 -28L30 -9Q0 1 -30 -9Z', '#ff6b57');
      put(c, 'M-22 -31Q0 -23 22 -31L23 -25Q0 -17 -23 -25Z', '#5b2a86', 2.2);
      if (look === 'front') for (const x of [-9, -3, 3, 9]) dot(c, x, -51 + (9 - Math.abs(x)) * 0.5, 3, '#fff', 1.4);
    },
    face(c, look) {
      const x = look === 'side' ? 15 : 0;
      put(c, `M${x - 6} -69q6 5 12 0`, '#7f4a2d', 2.6);
      put(c, `M${x - 14} -62q14 -3 28 0q-3 16 -14 16q-11 0 -14 -16Z`, '#a31f36', 2.6);
      put(c, `M${x - 11} -61q11 -2 22 0l-2 6q-9 2 -18 0Z`, '#fff', 0);
      put(c, look === 'side' ? 'M7 -92q8 -6 16 -1' : 'M-24 -91q8 -7 17 -2m31 2q-8 -7 -17 -2', null, 3, '#2a1a1c');
      if (look === 'front') for (const s of [-34, 34]) put(c, oval(s, -61, 4.5, 6), '#ffcf3a', 2);
      else put(c, oval(-7, -61, 4.5, 6), '#ffcf3a', 2);
    },
    hair(c, look) {
      const dark = '#2a1a1c';
      if (look === 'back') return put(c, 'M-28 -108q12 -14 28 -13q16 -1 28 13q22 20 12 46q-7 12 -18 8q-22 6 -44 0q-11 4 -18 -8q-10 -26 12 -46Z', dark);
      if (look === 'side') {
        put(c, 'M27 -96q2 -23 -27 -24q-30 0 -36 30q-3 20 8 24q10 0 11 -10q-1 -13 9 -18q20 4 35 -2Z', dark);
        return put(c, 'M-22 -98q8 -12 20 -13', null, 3, '#5c3b38');
      }
      put(c, 'M-34 -74q-14 -47 34 -47q48 0 34 47q-6 -4 -8 -14q-5 -10 -17 -13q-18 9 -34 9q-5 8 -9 18Z', dark);
      put(c, 'M-22 -106q8 -9 20 -9m-14 14q12 -2 22 -8', null, 2.8, '#5c3b38');
    },
    eyes: { size: 6.2, lash: true },
  },
];

export const lookOf = (dir: number): Look => (dir === 1 ? 'back' : dir === 3 || dir === 0 ? 'front' : 'side');

const EYES = ['#7a4a2a', '#5a3a24', '#3f8fd0', '#2fb58a', '#3f8fe0', '#6a4a30', '#3aa0c0', '#6a3f22', '#3f8fd0', '#7a3f1f'];
function eye(c: C, x: number, y: number, art: Art, look: Look, pose: Pose) {
  const { size, lid, lash, glance } = { size: 5.6, ...art.eyes };
  const side = pose.mood === 'left' || pose.mood === 'right' ? size * (pose.mood === 'left' ? -0.42 : 0.42) : glance ? Math.max(-1, Math.min(1, Math.sin(pose.time * 2.2) * 2.4)) * size * 0.4 : look === 'side' ? 1.8 : 0;
  if (pose.mood === 'dizzy') {
    c.beginPath();
    for (let a = 0; a < 11; a += 0.5) c.lineTo(x + Math.cos(a + pose.time * 6) * a * 0.62, y + Math.sin(a + pose.time * 6) * a * 0.62);
    c.lineWidth = 2.2;
    c.strokeStyle = INK;
    return c.stroke();
  }
  // Pisca de vez em quando.
  if (pose.mood === 'blink' || (pose.mood !== 'win' && (pose.time * 0.37 + art.legs.charCodeAt(2) * 0.13) % 1 < 0.035)) return put(c, `M${x - size} ${y}q${size} 4 ${size * 2} 0`, null, 2.6);
  if (pose.mood === 'win') return put(c, `M${x - size} ${y + 2}q${size} -9 ${size * 2} 0`, null, 3.2);
  const [w, h] = [size * 1.28, size * 1.62];
  put(c, oval(x, y, w, h), '#fff', 1.8);
  // Íris grande, colorida e com dois brilhos: é o que dá vida ao olhar.
  const iris = size > 8 ? size * 0.62 : size * 0.98;
  c.save();
  c.clip(path(oval(x, y, w, h)));
  put(c, oval(x + side * 1.2, y + 1.2, iris, iris * 1.18), EYES[ART.indexOf(art)], 1.6);
  put(c, oval(x + side * 1.2, y + 1.6, iris * 0.58, iris * 0.72), INK, 0);
  put(c, oval(x + side * 1.2 + iris * 0.36, y - iris * 0.42, iris * 0.34), '#fff', 0);
  put(c, oval(x + side * 1.2 - iris * 0.34, y + iris * 0.62, iris * 0.18), 'rgba(255,255,255,.85)', 0);
  c.restore();
  put(c, `M${x - w} ${y - h * 0.42}q${w} ${-h * 0.86} ${w * 2} 0`, null, 2.6);
  if (lid) put(c, `M${x - w - 0.6} ${y - h * 0.34}a${w + 0.6} ${h * 0.72} 0 0 1 ${w * 2 + 1.2} 0Z`, lid, 1.8);
  if (lash) put(c, `M${x - w} ${y - 4}l-3.2 -3.4m${w * 2 + 3.2} 3.4l3.2 -3.4`, null, 2);
}

/** Objeto de cena: o meio pedestal do Fredão, o sanduíche do Quianu, o presente da Ópera. */
function prop(c: C, star: number, x: number, y: number) {
  if (star === 1) {
    put(c, `M${x - 1.6} ${y + 14}L${x - 1.6} ${y - 30}l3.2 0L${x + 1.6} ${y + 14}Z`, '#e8edf5', 2);
    put(c, oval(x, y - 34, 5.5, 7), '#2a2438', 2.4);
  }
  // Sanduíche triangular.
  if (star === 5) {
    put(c, `M${x - 11} ${y - 2}L${x + 11} ${y - 2}L${x + 2} ${y - 19}Z`, '#f3d9a4', 2.4);
    put(c, `M${x - 9} ${y - 6}l18 0`, null, 3, '#58a83c');
  }
  if (star === 9) {
    put(c, `M${x - 9} ${y - 20}l18 0l0 16l-18 0Z`, '#ffcf3a', 2.4);
    put(c, `M${x} ${y - 20}l0 16m0 -16q-9 -8 -8 0q8 0 8 0q9 -8 8 0q-8 0 -8 0`, null, 2.4, '#5b2a86');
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
    // O Travolto pergunta com os braços: cadê?
    else if (star === 8 && look !== 'side') [x, y] = [side * 34, -33 - s * 5 + Math.sin(pose.time * 2.2) * 2];
    else if (star === 7 && look !== 'side') x = side * 31;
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

// ---- para o boneco em 3D: o rosto e a roupa viram pintura sobre o modelo ----

export const paletteOf = (star: number) => {
  const { skin, top, legs, shoes, sleeve, gloves } = ART[star];
  return { skin, top, legs, shoes, sleeve, gloves: gloves ?? [skin, skin] };
};
export const glances = (star: number) => ART[star].eyes?.glance === true;

/** O rosto de frente, sem a cabeça. */
export function paintFace(c: C, star: number, mood: Mood) {
  c.lineJoin = c.lineCap = 'round';
  if (mood !== 'burnt') for (const s of [-22, 22]) {
    const blush = c.createRadialGradient(s, -64, 0, s, -64, 8);
    blush.addColorStop(0, 'rgba(255,90,110,.5)');
    blush.addColorStop(1, 'rgba(255,90,110,0)');
    c.fillStyle = blush;
    c.fillRect(s - 9, -73, 18, 18);
  }
  if (mood === 'burnt') {
    for (const x of [-14, 14]) {
      dot(c, x, -78, 8, '#fff');
      dot(c, x, -78, 3, INK);
    }
    return;
  }
  // Um instante em que ninguém pisca sozinho.
  const pose: Pose = { dir: 3, step: null, time: 0, mood };
  while (mood !== 'blink' && (pose.time * 0.37 + ART[star].legs.charCodeAt(2) * 0.13) % 1 < 0.05) pose.time += 0.3;
  thin = 0.7;
  for (const x of [-14, 14]) eye(c, x, -78, ART[star], 'front', pose);
  ART[star].face(c, 'front');
  thin = 1;
}

/** A roupa, de frente ou de costas. */
export function paintTorso(c: C, star: number, look: 'front' | 'back') {
  c.lineJoin = c.lineCap = 'round';
  thin = 0.6;
  ART[star].torso(c, look, 1.3);
  thin = 1;
}
