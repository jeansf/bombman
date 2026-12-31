/** Nomes e textos. A ordem é a mesma do motor. */
export interface Star { name: string; line: string; show: string; does: string }
export const STARS: Star[] = [
  { name: 'Maiquel Passinho', line: 'Anda para trás melhor do que muita gente anda para a frente.', show: 'Passinho', does: 'Desliza de costas, passa por cima de bombas e não se queima no caminho.' },
  { name: 'Fredão Prateado', line: 'Bigode afinado em si bemol, punho sempre para o alto.', show: 'Agudo', does: 'A nota empurra as bombas em volta e trava quem estiver colado.' },
  { name: 'Chuque Nórris', line: 'Ele não foge da bomba. A bomba é que pede licença.', show: 'Voadora', does: 'Um chute que quebra caixa, arremessa bomba e manda gente longe.' },
  { name: 'Grétchi do GIF', line: 'Tem uma reação pronta para cada explosão.', show: 'Rebolado', does: 'Quem está perto fica tonto e anda ao contrário.' },
  { name: 'Rique Rolado', line: 'Clique aqui e ganhe um item grátis. Pode confiar.', show: 'Pegadinha', does: 'Deixa um item falso no chão. Quem pegar sai escorregando.' },
  { name: 'Quianu Tristonho', line: 'Só queria terminar o sanduíche em paz.', show: 'Pausa', does: 'Uma bolha segura os pavios e deixa os outros em câmera lenta.' },
  { name: 'Nicolau Jaula', line: 'Está tudo sob controle. Olhe bem para a cara dele.', show: 'Jaula', does: 'Tranca a passagem com uma caixa atrás de si.' },
  { name: 'Duáine Rochedo', line: 'A sobrancelha levanta mais peso do que você.', show: 'Arremesso', does: 'Joga uma bomba nova por cima de tudo, cinco casas adiante.' },
  { name: 'João Travolto', line: 'Entrou no labirinto e até agora procura a saída.', show: 'Perdido', does: 'Para, olha para os lados e, quando vê, está em outro canto do palco.' },
  { name: 'Ópera Uínfri', line: 'Hoje ninguém da plateia volta de mãos vazias.', show: 'Presente', does: 'Uma bomba para você, uma para você e uma para cada um dos outros.' },
];
export const MAPS = [
  { name: 'Anfiteatro', does: 'Arcos de caixa de som e nenhuma surpresa no chão.' },
  { name: 'Passarela', does: 'A esteira leva você, e leva as bombas também.' },
  { name: 'Pista de dança', does: 'Portais aos pares. O fogo e as bombas chutadas também passam.' },
  { name: 'Rinque', does: 'No gelo você só para quando encontra alguma coisa.' },
  { name: 'Alçapão', does: 'Quando a tampa pisca, saia de cima: o chão vai abrir.' },
  { name: 'Turnê sem fim', does: 'As saídas da borda dão do outro lado do mapa.' },
  { name: 'Clássico', does: 'Pilares, tijolos e mais nada. Só aqui aparece o fogo dourado, que cruza o palco inteiro.' },
  { name: 'Mina', does: 'Suba no carrinho e dê uma volta: quem estiver no trilho é atropelado.' },
];
/** Ordem em que os palcos aparecem: o clássico primeiro. */
export const MAP_ORDER = [6, 0, 1, 2, 3, 4, 5, 7];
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
  { name: 'Fogo dourado', does: 'Força máxima: a explosão cruza o palco de ponta a ponta. Só aparece no Clássico.' },
];
/** Cor de cada lugar: anel no chão, nome e pavio. */
export const COLORS = ['#ff4b5c', '#23b5f5', '#ffc21f', '#58cf4a', '#c07bff'];
export const LEVELS = ['Calouro', 'Ensaiado', 'Estrela'];
