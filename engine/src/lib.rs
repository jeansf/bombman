//! Ponte com o JavaScript. Há duas cópias da partida: a confirmada, igual para todos, e a prevista, que
//! corre na frente com os comandos de quem joga nesta tela.

pub mod bot;
pub mod game;
pub mod maps;

use game::*;

const HEAD: usize = 20;
const PER_PLAYER: usize = 30;
const PER_BOMB: usize = 11;
const PER_TOMATO: usize = 4;
const PER_PEEL: usize = 3;
const GRIDS: usize = 6;
pub const VIEW: usize = HEAD + PLAYERS * PER_PLAYER + BOMBS * PER_BOMB + TOMATOES * PER_TOMATO + PEELS * PER_PEEL + GRIDS * CELLS;

struct Stage {
    games: [Game; 2],
    events: Events,
    scratch: Events,
    view: [i32; VIEW],
    bot: Rng,
}
static mut STAGE: Option<Stage> = None;

fn stage() -> &'static mut Stage {
    // O WebAssembly daqui tem uma linha de execução só.
    unsafe {
        (*std::ptr::addr_of_mut!(STAGE)).get_or_insert_with(|| Stage {
            games: [Game::new(1, 0, &[0, 1], 0, true); 2],
            events: Vec::new(),
            scratch: Vec::new(),
            view: [0; VIEW],
            bot: Rng(77),
        })
    }
}

/// Cinco comandos de 6 bits num número só.
pub fn unpack(frame: u32) -> [u8; PLAYERS] {
    std::array::from_fn(|i| (frame >> (6 * i) & 63) as u8)
}

#[no_mangle]
pub extern "C" fn start(seed: u32, map: u32, count: u32, stars: u32, limit: u32, audience: u32) {
    let stars: Vec<u8> = (0..count.min(5)).map(|i| (stars >> (4 * i) & 15) as u8).collect();
    let s = stage();
    s.games = [Game::new(seed, map as u8 % maps::MAPS as u8, &stars, limit, audience != 0); 2];
    s.bot = Rng(seed ^ 0xA5A5);
    s.events.clear();
}
/// Avança a partida confirmada; os acontecimentos ficam em `events`.
#[no_mangle]
pub extern "C" fn step(frame: u32) -> usize {
    let s = stage();
    s.events.clear();
    s.games[0].step(&unpack(frame), &mut s.events);
    s.events.len()
}
#[no_mangle]
pub extern "C" fn events() -> *const [i32; 4] {
    stage().events.as_ptr()
}
#[no_mangle]
pub extern "C" fn fork() {
    let s = stage();
    s.games[1] = s.games[0];
}
#[no_mangle]
pub extern "C" fn predict(frame: u32) {
    let s = stage();
    s.scratch.clear();
    s.games[1].step(&unpack(frame), &mut s.scratch);
}
#[no_mangle]
pub extern "C" fn think(who: u32, level: u32) -> u32 {
    let s = stage();
    bot::think(&s.games[0], who as usize % PLAYERS, level as u8, &mut s.bot) as u32
}
/// A partida confirmada em bytes, para quem chega ou volta no meio.
#[no_mangle]
pub extern "C" fn state() -> *mut Game {
    &mut stage().games[0]
}
#[no_mangle]
pub extern "C" fn state_len() -> usize {
    std::mem::size_of::<Game>()
}
#[no_mangle]
pub extern "C" fn view(which: u32) -> *const i32 {
    let s = stage();
    write_view(&s.games[which as usize & 1], &mut s.view);
    s.view.as_ptr()
}
#[no_mangle]
pub extern "C" fn view_len() -> usize {
    VIEW
}
/// Resumo da partida confirmada: se diferir entre dois navegadores, um deles se perdeu.
#[no_mangle]
pub extern "C" fn checksum() -> u32 {
    let s = stage();
    write_view(&s.games[0], &mut s.view);
    s.view.iter().fold(0x811c_9dc5, |h: u32, &v| (h ^ v as u32).wrapping_mul(0x0100_0193))
}

fn write_view(g: &Game, out: &mut [i32; VIEW]) {
    let mut n = 0;
    let mut put = |v: i32| {
        out[n] = v;
        n += 1;
    };
    for v in [g.tick as i32, g.phase as i32, g.winner as i32, g.map as i32, g.limit as i32, g.fallen as i32, g.ending as i32,
        g.time_stop as i32, g.stop_x, g.stop_y, g.rng.0 as i32, g.audience as i32] {
        put(v);
    }
    let (c, (x, y)) = (&g.cart, g.cart.place());
    for v in [x, y, c.on as i32, c.dir as i32, c.rider as i32, c.left as i32, c.wait as i32, c.speed as i32] {
        put(v);
    }
    for p in &g.players {
        let small = [p.active, p.alive, p.star, p.dir, p.walk, p.bombs, p.range, p.speed, p.kick, p.shield, p.remote, p.disco,
            p.pierce, p.mico_kind, p.dash_dir, p.kos, p.portal, p.prev].map(i32::from);
        let timers = [p.cooldown, p.invuln, p.ghost, p.dizzy, p.slow, p.mico, p.coffee, p.dash, p.stun, p.gone].map(i32::from);
        put(p.x);
        put(p.y);
        small.into_iter().chain(timers).for_each(&mut put);
    }
    for b in &g.bombs {
        for v in [b.x, b.y, b.on as i32, b.owner as i32, b.fuse as i32, b.fly as i32, b.remote as i32, b.disco as i32, b.pierce as i32, b.gift as i32, b.range as i32] {
            put(v);
        }
    }
    for t in &g.tomatoes {
        for v in [t.x, t.y, t.on as i32, t.dir as i32] {
            put(v);
        }
    }
    for p in &g.peels {
        for v in [p.cell as i32, p.on as i32, p.owner as i32] {
            put(v);
        }
    }
    for grid in [&g.tiles, &g.floor, &g.items, &g.flame, &g.flame_dirs, &g.burn] {
        grid.iter().for_each(|&v| put(v as i32));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn arena(stars: &[u8]) -> Game {
        let mut g = Game::new(9, 0, stars, 0, true);
        g.tiles.iter_mut().for_each(|t| if *t == CRATE { *t = FREE });
        g.floor = [0; CELLS];
        g.phase = 1;
        g.players.iter_mut().for_each(|p| p.cooldown = 0);
        for (i, spot) in [(1, 1), (15, 11), (15, 1), (1, 11), (8, 6)].iter().enumerate().take(stars.len()) {
            (g.players[i].x, g.players[i].y) = mid(spot.1 * W + spot.0);
        }
        g
    }
    fn run(g: &mut Game, who: usize, key: u8, steps: usize) -> Events {
        let mut ev = Vec::new();
        let mut input = [0; PLAYERS];
        input[who] = key;
        for _ in 0..steps {
            g.step(&input, &mut ev);
        }
        ev
    }
    fn at(g: &Game, i: usize) -> (usize, usize) {
        let c = cell(g.players[i].x, g.players[i].y);
        (c % W, c / W)
    }

    #[test]
    fn palcos_sao_ligados_e_justos() {
        for map in 0..maps::MAPS as u8 {
            let g = Game::new(3, map, &[0; 5], 0, true);
            let mut seen = [false; CELLS];
            let (x, y) = maps::spawn(map, 4);
            let start = y as usize * W + x as usize;
            let mut todo = vec![start];
            while let Some(c) = todo.pop() {
                if !seen[c] && g.tiles[c] != WALL {
                    seen[c] = true;
                    todo.extend((1..=4).map(|d| next(c, d)));
                }
            }
            for c in 0..CELLS {
                assert!(seen[c] || g.tiles[c] == WALL, "palco {map}: casa {c} isolada");
                let mirror = (c / W) * W + W - 1 - c % W;
                assert_eq!(g.tiles[c] == WALL, g.tiles[mirror] == WALL, "palco {map} torto");
                if g.floor[c] >= 10 {
                    let to = maps::partner(&g.floor, c).expect("portal sem par");
                    assert_eq!(maps::partner(&g.floor, to), Some(c));
                }
            }
            for (x, y) in (0..5).map(|k| maps::spawn(map, k)) {
                let c = y as usize * W + x as usize;
                let corner = (1..=4).any(|d| g.tiles[next(c, d)] == FREE && (1..=4).any(|e| e != d && e != back(d) && g.tiles[next(next(c, d), e)] == FREE))
                    || (1..=4).any(|d| g.tiles[next(c, d)] == FREE) && (1..=4).filter(|&d| g.tiles[next(c, d)] == FREE).count() >= 2;
                assert!(corner, "palco {map}: ({x},{y}) começa sem saída");
            }
        }
    }

    #[test]
    fn bomba_mata_e_colete_salva() {
        let mut g = arena(&[0, 1, 2]);
        run(&mut g, 0, BOMB, 1);
        run(&mut g, 0, 0, FUSE as usize + 5);
        assert_eq!(g.players[0].alive, 0);
        let mut g = arena(&[0, 1, 2]);
        g.players[0].shield = 1;
        run(&mut g, 0, BOMB, 1);
        run(&mut g, 0, 0, FUSE as usize + 40);
        assert_eq!((g.players[0].alive, g.players[0].shield), (1, 0));
    }

    #[test]
    fn caixa_segura_o_fogo_e_a_furadeira_nao() {
        for pierce in [0, 1] {
            let mut g = arena(&[0, 1, 2]);
            (g.tiles[W + 2], g.tiles[W + 3]) = (CRATE, CRATE);
            g.players[0].range = 3;
            g.players[0].pierce = pierce;
            g.players[0].invuln = 1000;
            run(&mut g, 0, BOMB, 1);
            run(&mut g, 0, 0, FUSE as usize + 60);
            assert_eq!(g.tiles[W + 2], FREE);
            assert_eq!(g.tiles[W + 3], if pierce == 1 { FREE } else { CRATE });
        }
    }

    #[test]
    fn reacao_em_cadeia() {
        let mut g = arena(&[0, 1, 2]);
        g.players[0].bombs = 2;
        g.players[0].invuln = 2000;
        run(&mut g, 0, BOMB, 1);
        run(&mut g, 0, RIGHT, 40);
        run(&mut g, 0, BOMB, 1);
        let ev = run(&mut g, 0, 0, FUSE as usize - 30);
        assert_eq!(ev.iter().filter(|e| e[0] == EV_BOOM).count(), 2);
    }

    #[test]
    fn chuteira_e_controle() {
        let mut g = arena(&[0, 1, 2]);
        g.players[0].kick = 1;
        g.players[0].remote = 1;
        let b = W + 2;
        run(&mut g, 0, BOMB, 1);
        (g.bombs[0].x, g.bombs[0].y) = mid(b);
        run(&mut g, 0, RIGHT, 130);
        assert_eq!(cell(g.bombs[0].x, g.bombs[0].y) % W, 14, "para antes de quem está no canto");
        assert_eq!(run(&mut g, 0, DETONATE, 2).iter().filter(|e| e[0] == EV_BOOM).count(), 1);
    }

    #[test]
    fn cada_astro_tem_seu_numero() {
        // Passinho: olhando para a direita, desliza para a esquerda.
        let mut g = arena(&[PASSINHO, 1, 2]);
        run(&mut g, 0, RIGHT, 70);
        let before = g.players[0].x;
        run(&mut g, 0, SHOW, 1);
        run(&mut g, 0, 0, 25);
        assert!(g.players[0].x < before - 2 * UNIT);
        // Bicicleta: a bomba cai cinco casas adiante.
        let mut g = arena(&[ARREMESSO, 1, 2]);
        run(&mut g, 0, RIGHT, 1);
        run(&mut g, 0, SHOW, 1);
        run(&mut g, 0, 0, 45);
        assert_eq!(cell(g.bombs[0].x, g.bombs[0].y), W + 6);
        // Gancho: quebra a caixa da frente.
        let mut g = arena(&[VOADORA, 1, 2]);
        g.tiles[W + 2] = CRATE;
        run(&mut g, 0, RIGHT, 1);
        run(&mut g, 0, SHOW, 20);
        assert_eq!(g.tiles[W + 2], FREE);
        // Pincel: fecha a passagem atrás.
        let mut g = arena(&[JAULA, 1, 2]);
        run(&mut g, 0, RIGHT, 50);
        let (x, y) = at(&g, 0);
        run(&mut g, 0, SHOW, 1);
        assert_eq!(g.tiles[y * W + x - 1], CRATE);
        // Rebolado e agudo mexem com quem está perto; a relatividade segura o pavio.
        let mut g = arena(&[REBOLADO, 1]);
        g.players[1].x = g.players[0].x + 3 * UNIT;
        g.players[1].y = g.players[0].y;
        run(&mut g, 0, SHOW, 1);
        assert!(g.players[1].dizzy > 100);
        let mut g = arena(&[PAUSA, 1]);
        run(&mut g, 0, SHOW, 1);
        run(&mut g, 0, BOMB, 1);
        run(&mut g, 0, 0, 100);
        assert_eq!(g.bombs[0].fuse, FUSE);
        let mut g = arena(&[PEGADINHA, 1]);
        run(&mut g, 0, SHOW, 1);
        assert_eq!(g.peels[0].on, 1);
        (g.players[1].x, g.players[1].y) = (g.players[0].x, g.players[0].y);
        run(&mut g, 0, 0, 2);
        assert!(g.players[1].dash > 0 && g.players[0].dash == 0);
    }

    #[test]
    fn perdido_e_presente() {
        let mut g = arena(&[PERDIDO, 1, 2]);
        let from = at(&g, 0);
        run(&mut g, 0, SHOW, 1);
        run(&mut g, 0, RIGHT, 60);
        assert_eq!(at(&g, 0), from, "parado enquanto procura");
        run(&mut g, 0, 0, 20);
        assert_ne!(at(&g, 0), from);
        let mut g = arena(&[PRESENTE, 1, 2, 3, 4]);
        run(&mut g, 0, SHOW, 1);
        assert_eq!(g.bombs.iter().filter(|b| b.on == 1).count(), 4);
        assert_eq!(g.placed(0), 0, "presente não gasta a bomba de quem deu");
        assert!(g.bomb_at(cell(g.players[0].x, g.players[0].y)).is_none());
    }

    #[test]
    fn bordas_abertas_dao_do_outro_lado() {
        let mut g = arena(&[0, 1]);
        g.tiles[3 * W] = FREE;
        g.tiles[3 * W + W - 1] = FREE;
        (g.players[0].x, g.players[0].y) = mid(3 * W + 1);
        run(&mut g, 0, LEFT, 40);
        assert!(at(&g, 0).0 >= W - 2);
    }

    #[test]
    fn plateia_atira_tomate() {
        let mut g = arena(&[0, 1, 2]);
        g.players[2].alive = 0;
        (g.players[2].x, g.players[2].y) = mid(W + 1);
        run(&mut g, 2, 0, 200);
        assert!(is_border(at(&g, 2)));
        (g.players[1].x, g.players[1].y) = mid(5 * W + at(&g, 2).0);
        let ev = run(&mut g, 2, BOMB, 60);
        assert!(ev.iter().any(|e| e[0] == EV_TOMATO));
    }
    fn is_border((x, y): (usize, usize)) -> bool {
        x == 0 || y == 0 || x == W - 1 || y == H - 1
    }

    #[test]
    fn fogo_dourado_so_no_classico() {
        let mut g = arena(&[0, 1, 2]);
        g.players[0].invuln = 1000;
        g.items[W + 1] = DOURADO;
        run(&mut g, 0, 0, 1);
        assert_eq!(g.players[0].range, FULL);
        g.items[W + 1] = PIMENTA;
        run(&mut g, 0, 0, 1);
        assert_eq!(g.players[0].range, FULL, "pimenta não encolhe o fogo");
        run(&mut g, 0, BOMB, 1);
        run(&mut g, 0, 0, FUSE as usize);
        assert!(g.flame[W + 14] > 0 && g.flame_dirs[W + 14] & 32 > 0, "vai até a outra ponta");
        let mut seen = [false; 2];
        for (k, map) in [maps::CLASSICO, maps::ANFITEATRO].into_iter().enumerate() {
            for seed in 1..60 {
                let mut g = Game::new(seed, map, &[0, 1], 0, true);
                g.phase = 1;
                for c in 0..CELLS {
                    if g.tiles[c] == CRATE {
                        (g.tiles[c], g.burn[c]) = (BURNING, 1);
                    }
                }
                run(&mut g, 0, 0, 1);
                seen[k] |= g.items.contains(&DOURADO);
            }
        }
        assert_eq!(seen, [true, false]);
    }

    fn mina() -> Game {
        let mut g = Game::new(4, maps::MINA, &[0, 1, 2], 0, true);
        g.tiles.iter_mut().for_each(|t| if *t == CRATE { *t = FREE });
        g.phase = 1;
        (g.cart.cell, g.cart.wait) = ((4 * W + 8) as u8, 0);
        g.players[0].dir = RIGHT;
        (g.players[0].x, g.players[0].y) = mid(4 * W + 8);
        g
    }

    #[test]
    fn carrinho_da_a_volta_e_atropela() {
        let rails = (0..CELLS).filter(|&c| mina().floor[c] == maps::RAIL).count();
        let mut g = mina();
        // Um no trilho, outro ao lado dele.
        (g.players[1].x, g.players[1].y) = mid(10 * W + 8 - 5);
        (g.players[2].x, g.players[2].y) = mid(5 * W + 13);
        let ev = run(&mut g, 0, 0, 40);
        assert!(ev.iter().any(|e| e[0] == EV_CART) && g.riding(0));
        let ev = run(&mut g, 0, 0, 400);
        assert_eq!(rails, 48, "a volta tem o tamanho do trilho");
        assert_eq!((g.cart.left, g.cart.rider, g.cart.cell as usize), (0, 0, 4 * W + 8));
        assert_eq!(at(&g, 0), (8, 4), "desce onde subiu");
        assert_eq!([0, 1, 2].map(|i| g.players[i].alive), [1, 0, 1]);
        assert!(ev.iter().any(|e| e[0] == EV_OUT && e[2] == 1 && e[3] == 0));
        assert_eq!(g.players[0].kos, 1);
        assert!(g.cart.wait > 0, "descansa antes de levar outro");
    }

    #[test]
    fn carrinho_bomba_salto_e_fogo() {
        // Larga bomba no caminho, para trás.
        let mut g = mina();
        run(&mut g, 0, 0, 60);
        run(&mut g, 0, BOMB, 1);
        assert_eq!(g.floor[cell(g.bombs[0].x, g.bombs[0].y)], maps::RAIL);
        assert!(g.riding(0));
        // Bomba na frente voa para fora do trilho.
        let mut g = mina();
        let b = 4 * W + 11;
        let (x, y) = mid(b);
        g.bombs[0] = Bomb { x, y, on: 1, owner: 1, range: 1, remote: 1, fuse: 900, ..Default::default() };
        run(&mut g, 0, 0, 90);
        assert!(g.bombs[0].on == 1 && g.floor[cell(g.bombs[0].x, g.bombs[0].y)] != maps::RAIL);
        // Pula fora e sai do trilho; o carrinho segue vazio.
        let mut g = mina();
        run(&mut g, 0, 0, 12);
        run(&mut g, 0, SHOW, 1);
        run(&mut g, 0, 0, 12);
        assert!(!g.riding(0) && g.cart.left > 0 && g.players[0].alive == 1);
        let (x, y) = at(&g, 0);
        assert_ne!(g.floor[y * W + x], maps::RAIL);
        // O fogo derruba quem dirige.
        let mut g = mina();
        run(&mut g, 0, 0, 20);
        g.flame = [20; CELLS];
        run(&mut g, 0, 0, 2);
        assert!(g.players[0].alive == 0 && g.cart.rider == 0);
        // Refletor caído no trilho para o carrinho.
        let mut g = mina();
        g.tiles[4 * W + 11] = FALLEN;
        run(&mut g, 0, 0, 100);
        assert_eq!((g.cart.left, g.cart.cell as usize), (0, 4 * W + 10));
    }

    fn bots(seed: u32, map: u8, stars: &[u8], level: u8) -> (Game, u32, u32) {
        let mut g = Game::new(seed, map, stars, 120 * 60, true);
        let mut rng = Rng(seed);
        let mut ev = Vec::new();
        let mut own = 0;
        while g.phase != 2 {
            let input = std::array::from_fn(|i| bot::think(&g, i, level, &mut rng));
            g.step(&input, &mut ev);
            own += ev.drain(..).filter(|e| e[0] == EV_OUT && e[2] == e[3]).count() as u32;
            assert!(g.tick < 20_000, "partida sem fim: semente {seed}, palco {map}");
        }
        (g, g.tick, own)
    }

    #[test]
    fn mesma_semente_mesma_partida() {
        let mut a = [0; VIEW];
        let mut b = [0; VIEW];
        write_view(&bots(5, 2, &[0, 1, 2, 3, 4], 2).0, &mut a);
        write_view(&bots(5, 2, &[0, 1, 2, 3, 4], 2).0, &mut b);
        assert!(a == b);
    }

    #[test]
    fn robos_terminam_e_nao_se_matam_a_toa() {
        for map in 0..maps::MAPS as u8 {
            let (mut ticks, mut own, mut draws) = (0, 0, 0);
            for seed in 1..=12 {
                let (g, t, o) = bots(seed * 7919, map, &[0, 1, 2, 3, 4], 2);
                ticks += t;
                own += o;
                draws += (g.winner == 254) as u32;
            }
            println!("palco {map}: {}s em média, {own} acidentes em 60, {draws} empates em 12", ticks / 12 / 60);
            // Conta também quem foi encurralado ou escorregou numa pegadinha para dentro do próprio fogo.
            assert!(own < 30, "palco {map}: {own} acidentes");
        }
    }

    #[test]
    fn robos_usam_o_carrinho() {
        let (mut rides, mut runs) = (0, 0);
        for seed in 1..=20 {
            let mut g = Game::new(seed * 131, maps::MINA, &[0, 1, 2, 3, 4], 120 * 60, true);
            let mut rng = Rng(seed);
            let mut ev = Vec::new();
            while g.phase != 2 {
                let input = std::array::from_fn(|i| bot::think(&g, i, 2, &mut rng));
                let was = g.players.map(|p| cell(p.x, p.y));
                ev.clear();
                g.step(&input, &mut ev);
                rides += ev.iter().filter(|e| e[0] == EV_CART).count();
                runs += ev.iter().filter(|e| e[0] == EV_OUT && g.flame[was[e[2] as usize]] == 0 && g.flame[e[1] as usize] == 0).count();
            }
        }
        println!("mina: {rides} corridas e {runs} saídas sem fogo em 20 rodadas");
        assert!(rides > 20);
    }

    /// `npm run balanco`
    #[test]
    #[ignore]
    fn balanco() {
        let mut wins = [0u32; STARS as usize];
        let mut played = [0u32; STARS as usize];
        for seed in 0..480u32 {
            let stars: [u8; 5] = std::array::from_fn(|i| ((seed + i as u32 * (1 + seed / 8 % 2 * 2)) % STARS as u32) as u8);
            let (g, _, _) = bots(seed * 31 + 7, (seed % maps::MAPS as u32) as u8, &stars, 2);
            stars.iter().for_each(|&s| played[s as usize] += 1);
            if g.winner < 5 {
                wins[stars[g.winner as usize] as usize] += 1;
            }
        }
        for s in 0..STARS as usize {
            println!("astro {s}: {:.1}% de {}", 100.0 * wins[s] as f32 / played[s] as f32, played[s]);
        }
    }
}
