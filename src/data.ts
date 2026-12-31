/** Nomes e textos. A ordem é a mesma do motor. */
export interface Star { name: string; line: string; show: string; does: string }
export const STARS: Star[] = [
  { name: 'Maiquel Passinho', line: 'Anda para trás melhor do que muita gente anda para a frente.', show: 'Passinho', does: 'Desliza de costas, passa por cima de bombas e não se queima no caminho.' },
  { name: 'Fredão Prateado', line: 'Bigode afinado em si bemol.', show: 'Agudo', does: 'A nota empurra as bombas em volta e trava quem estiver colado.' },
  { name: 'Dona Marreta', line: 'Campeã do bairro desde 1974. Faz tricô entre os assaltos.', show: 'Gancho', does: 'Um soco que quebra caixa, arremessa bomba e manda gente longe.' },
  { name: 'Élvis Topete', line: 'O topete chega ao palco dez minutos antes dele.', show: 'Rebolado', does: 'Quem está perto fica tonto e anda ao contrário.' },
  { name: 'Carmem Quitanda', line: 'Leva a feira inteira na cabeça e ainda samba.', show: 'Banana', does: 'Deixa uma casca no chão. Quem pisar sai escorregando.' },
  { name: 'Tio Relativo', line: 'Atrasado? Depende do observador.', show: 'Relatividade', does: 'Uma bolha segura os pavios e deixa os outros em câmera lenta.' },
  { name: 'Frida Flor', line: 'Pinta a si mesma e, se precisar, pinta uma parede.', show: 'Pincelada', does: 'Pinta uma caixa atrás de si e fecha a passagem.' },
  { name: 'Rei Pelota', line: 'Mil e tantos gols, nenhum pavio apagado.', show: 'Bicicleta', does: 'Chuta uma bomba nova por cima de tudo, cinco casas adiante.' },
];
export const MAPS = [
  { name: 'Anfiteatro', does: 'Arcos de caixa de som e nenhuma surpresa no chão.' },
  { name: 'Passarela', does: 'A esteira leva você, e leva as bombas também.' },
  { name: 'Pista de dança', does: 'Portais aos pares. O fogo e as bombas chutadas também passam.' },
  { name: 'Rinque', does: 'No gelo você só para quando encontra alguma coisa.' },
  { name: 'Alçapão', does: 'Quando a tampa pisca, saia de cima: o chão vai abrir.' },
  { name: 'Turnê sem fim', does: 'As saídas da borda dão do outro lado do mapa.' },
];
export const ITEMS: { name: string; does: string }[] = [
  { name: '', does: '' },
  { name: 'Pavio extra', does: 'Mais uma bomba por vez.' },
  { name: 'Pimenta', does: 'O fogo vai uma casa mais longe.' },
  { name: 'Patins', does: 'Mais velocidade.' },
  { name: 'Chuteira', does: 'Encoste na bomba para chutá-la.' },
  { name: 'Colete de lantejoula', does: 'Aguenta uma explosão.' },
  { name: 'Controle', does: 'Quatro bombas que você estoura quando quiser.' },
  { name: 'Globo', does: 'Três bombas que também queimam na diagonal.' },
  { name: 'Furadeira', does: 'Três bombas cujo fogo atravessa as caixas.' },
  { name: 'Purpurina', does: 'Por 8 segundos você atravessa caixas e bombas.' },
  { name: 'Troca-troca', does: 'Você troca de lugar com outro jogador.' },
  { name: 'Paparazzi', does: 'O flash deixa todos os outros tontos.' },
  { name: 'Café', does: 'Por 8 segundos, correria e número pronto na hora.' },
  { name: 'Mico', does: 'Azar: comandos trocados, lerdeza ou bomba sem querer. Encoste em alguém para passar.' },
];
/** Cor de cada lugar: anel no chão, nome e pavio. */
export const COLORS = ['#ff4b5c', '#23b5f5', '#ffc21f', '#58cf4a', '#c07bff'];
export const LEVELS = ['Calouro', 'Ensaiado', 'Estrela'];
