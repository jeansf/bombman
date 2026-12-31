# Pavio Pop

Até cinco astros, um palco e pavio curto. Um jogo de bombas em labirinto para jogar com os amigos por um link, ou contra robôs, direto no navegador.

É um jogo original do gênero: nome, personagens, palcos, desenhos, sons e música foram feitos para ele. Os astros são caricaturas carinhosas de figuras públicas; ninguém retratado participa do jogo nem o endossa.

Não há servidor de jogo. A página é estática, os jogadores se ligam uns aos outros por WebRTC ([PeerJS](https://peerjs.com)) e as regras rodam em WebAssembly, escritas em Rust.

## Rodar

```sh
npm install
npm run dev      # desenvolvimento
npm run build    # gera a página em dist/
```

O motor compilado (`src/engine.wasm`) vai no repositório, então Rust só é preciso para mudar as regras:

```sh
npm run engine   # recompila o motor (alvo wasm32-unknown-unknown)
npm test         # testes das regras, com partidas inteiras de robôs
npm run balanco  # quanto cada astro ganha em 480 rodadas (uns 4 minutos)
npm run e2e      # cinco navegadores numa sala, até o pódio
```

No `e2e`, `CHROME=caminho` escolhe o navegador, `REAL=1` usa o serviço público do PeerJS, `SITE=endereço` testa uma página publicada e `FOTOS=pasta` guarda as telas.

`npm run publicar` gera a página e envia `main` e `gh-pages`, para o GitHub Pages.

## Controles

| | Teclado | Controle | Celular |
| --- | --- | --- | --- |
| Andar | setas ou WASD | direcional | arrastar do lado esquerdo |
| Bomba | espaço | A | Bomba |
| Número do astro | Shift ou E | B | Número |
| Estourar bomba com controle | Q | X | Estourar |

## O que há no jogo

- **Dez astros**, caricaturas de gente que virou meme, cada um com um número próprio: Maiquel Passinho, Fredão Prateado, Chuque Nórris, Grétchi do GIF, Rique Rolado, Quianu Tristonho, Nicolau Jaula, Duáine Rochedo, João Travolto e Ópera Uínfri.
- **Oito palcos**: Clássico (pilares e tijolos, sem nada no chão), Anfiteatro, Passarela (esteiras), Pista de dança (portais), Rinque (gelo), Alçapão (chão que abre), Turnê sem fim (bordas ligadas) e Mina (trilho com carrinho).
- **Carrinho da mina**: quem sobe dá uma volta no trilho e atropela quem estiver nele. Dá para largar bombas no caminho e pular fora com o botão do número. O fogo ainda derruba quem dirige.
- **Fogo dourado**: só no Clássico, leva o alcance ao máximo, de ponta a ponta do palco.
- **Catorze itens**: os de sempre (mais bombas, alcance, velocidade, chute) e outros, como globo de luz, furadeira, purpurina, troca-troca, paparazzi, café e o mico contagioso.
- **Plateia**: quem sai da rodada volta pela borda e atira tomates.
- **Fim do tempo**: quando o tempo acaba, os refletores caem da borda para o centro.

## Como funciona

| Parte | Onde |
| --- | --- |
| Regras, itens e números dos astros | `engine/src/game.rs` |
| Desenho dos palcos | `engine/src/maps.rs` |
| Robôs | `engine/src/bot.rs` |
| Sala: lugares, rodadas, comandos de todos | `src/room.ts` |
| Ligação entre os navegadores | `src/net.ts` |
| Partida nesta tela, com predição | `src/match.ts` |
| Movimento na tela: posição entre os passos, passada, esquinas | `src/motion.ts` |
| Palco em 3D: câmera, luz, partida | `src/three/world.ts` |
| Astros em 3D | `src/three/cast.ts` |
| Blocos, caixas, chão e cores de cada palco | `src/three/props.ts` |
| O mundo em volta: árvores, doces, neve, praia, balões e plateia | `src/three/scenery.ts` |
| Fogo, faíscas, fumaça e cacos | `src/three/effects.ts` |
| Rosto e roupa dos astros, e o desenho leve | `src/stars.ts` |
| Palco no modo leve | `src/render.ts` |
| Som e música, feitos na hora | `src/sound.ts` |

O motor usa só inteiros e nenhuma fonte de acaso externa: com a mesma semente e os mesmos comandos, a partida é idêntica em qualquer máquina. O navegador de quem cria a sala junta os comandos dos cinco, 60 vezes por segundo, e manda a lista a todos; cada um refaz a partida por conta própria. Para o boneco responder na hora, cada tela copia a partida confirmada e corre alguns passos à frente com os próprios comandos. De dois em dois segundos um resumo confere se ninguém se perdeu.

## Gráficos

O palco é 3D (three.js), modelado em código, sem arquivos de imagem. Se a máquina não acompanha, o jogo baixa a resolução, depois tira as sombras e, em último caso, passa para o modo leve, em 2D. A escolha também está em Ajustes, até no meio da partida. As regras são as mesmas nos dois, e cada pessoa da sala usa o que preferir.

`?leve` abre direto no modo leve; `?3d` trava o 3D na qualidade cheia, para fotos e testes.

## Limites conhecidos

- Se quem criou a sala fechar ou recarregar a página, a partida acaba. Os outros podem recarregar e voltam ao mesmo lugar; enquanto isso o computador joga por eles.
- Não há servidor de repasse (TURN): em algumas redes, como as de certas empresas e operadoras, a ligação direta não se forma.
