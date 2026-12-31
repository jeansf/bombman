//! O computador: vê o mesmo palco que todos e devolve um comando, como se fosse um controle.

use crate::game::*;
use crate::maps;

const NEVER: i32 = i32::MAX / 4;
/// Folga entre passar por uma casa e ela pegar fogo.
const MARGIN: i32 = 14;

/// Casas que a explosão alcança, com as caixas que ela quebra.
fn blast(g: &Game, at: usize, range: u8, disco: bool, pierce: bool, mut hit: impl FnMut(usize, bool)) {
    hit(at, false);
    let mut ray = |d: u8, e: Option<u8>, len: i32| {
        let mut c = at;
        for _ in 0..len {
            c = next(c, d);
            if let Some(e) = e {
                c = next(c, e);
            }
            match g.tiles[c] {
                WALL | FALLEN | BURNING => return,
                CRATE => {
                    hit(c, true);
                    if !pierce {
                        return;
                    }
                }
                _ => {
                    hit(c, false);
                    if let Some(to) = maps::partner(&g.floor, c) {
                        hit(to, false);
                    }
                }
            }
        }
    };
    for d in 1..=4 {
        ray(d, None, range as i32);
    }
    if disco {
        for (d, e) in [(UP, RIGHT), (RIGHT, DOWN), (DOWN, LEFT), (LEFT, UP)] {
            ray(d, Some(e), (range as i32 + 1) / 2);
        }
    }
}

struct Threat { at: usize, range: u8, disco: bool, pierce: bool, when: i32 }

/// Quando cada casa fica mortal; `NEVER` se nada a ameaça.
fn dangers(g: &Game, me: usize, extra: Option<Threat>) -> [i32; CELLS] {
    let mut threats: Vec<Threat> = g.bombs.iter().filter(|b| b.on == 1).map(|b| {
        // Bomba com controle alheia pode estourar a qualquer momento.
        let when = if b.remote == 1 && b.owner as usize != me { 40 } else { b.fuse as i32 + b.fly as i32 };
        let at = if b.fly > 0 { cell(b.tx, b.ty) } else { cell(b.x, b.y) };
        Threat { at, range: b.range, disco: b.disco == 1, pierce: b.pierce == 1, when }
    }).collect();
    // Na esteira a bomba anda: conta o trecho todo por onde ela ainda vai passar.
    for k in 0..threats.len() {
        let (mut at, range, disco, pierce, when) = { let t = &threats[k]; (t.at, t.range, t.disco, t.pierce, t.when) };
        for _ in 0..(when / 32).clamp(0, 5) {
            if !(1..=4).contains(&g.floor[at]) {
                break;
            }
            at = next(at, g.floor[at]);
            threats.push(Threat { at, range, disco, pierce, when });
        }
    }
    threats.extend(extra);
    let mut map = [NEVER; CELLS];
    // Do estouro mais cedo ao mais tarde, para a reação em cadeia adiantar os outros.
    for n in 0..threats.len() {
        let first = (n..threats.len()).min_by_key(|&k| threats[k].when).unwrap();
        threats.swap(n, first);
        let (done, rest) = threats.split_at_mut(n + 1);
        let t = &done[n];
        blast(g, t.at, t.range, t.disco, t.pierce, |c, _| {
            map[c] = map[c].min(t.when);
            for o in rest.iter_mut().filter(|o| o.at == c) {
                o.when = o.when.min(t.when + 4);
            }
        });
    }
    for c in 0..CELLS {
        if g.flame[c] > 0 {
            map[c] = 0;
        }
        if g.map == maps::ALCAPAO && g.floor[c] == 6 && g.tick % TRAP_CYCLE >= TRAP_WARN - 60 {
            map[c] = map[c].min((TRAP_OPEN - (g.tick % TRAP_CYCLE).min(TRAP_OPEN)) as i32);
        }
    }
    // O trilho à frente do carrinho em movimento.
    if g.cart.on == 1 && g.cart.left > 0 && !g.riding(me) {
        let (mut at, mut d) = (g.cart.cell as usize, g.cart.dir);
        for k in 0..=g.cart.left as i32 {
            map[at] = map[at].min(((k * UNIT - g.cart.off as i32) / 38 - 4).max(0));
            at = next(at, d);
            d = maps::rail_turn(&g.tiles, &g.floor, at, d);
            if d == 0 {
                break;
            }
        }
    }
    if g.limit > 0 && g.tick + 300 > g.limit {
        let wait = g.limit.saturating_sub(g.tick) as i32;
        for k in 0..34 {
            if let Some(c) = spiral(g.fallen as usize + k) {
                map[c] = map[c].min(wait + k as i32 * 10);
            }
        }
    }
    map
}

struct Reach { when: [i32; CELLS], first: [u8; CELLS], order: Vec<usize> }

/// Todas as casas aonde dá para chegar sem se queimar no caminho.
fn reach(g: &Game, me: usize, danger: &[i32; CELLS]) -> Reach {
    let p = &g.players[me];
    let mut speed = 14 + 2 * p.speed.min(6) as i32;
    if p.slow > 0 || (p.mico > 0 && p.mico_kind == 2) {
        speed /= 2;
    }
    let pace = UNIT / speed + 1;
    let start = cell(p.x, p.y);
    let mut r = Reach { when: [NEVER; CELLS], first: [0; CELLS], order: vec![start] };
    r.when[start] = 0;
    let mut k = 0;
    while k < r.order.len() {
        let c = r.order[k];
        k += 1;
        for d in 1..=4u8 {
            let mut to = next(c, d);
            let t = r.when[c] + pace;
            if g.tiles[to] != FREE && !(p.ghost > 60 + t as i16 && (g.tiles[to] == CRATE)) {
                continue;
            }
            // Metade das pegadinhas engana o computador também.
            if g.bomb_at(to).is_some() || g.peels.iter().any(|q| q.on == 1 && q.cell as usize == to && (q.owner as usize == me || (to + me) % 2 == 0)) {
                continue;
            }
            if let Some(other) = maps::partner(&g.floor, to) {
                to = other;
            }
            // Dá para passar antes do fogo ou bem depois dele.
            let safe = t + MARGIN < danger[to] || (danger[to] > 0 && t - pace > danger[to] + 36);
            if r.when[to] != NEVER || !safe {
                continue;
            }
            r.when[to] = t;
            r.first[to] = if c == start { d } else { r.first[c] };
            r.order.push(to);
        }
    }
    r
}

fn shelter(g: &Game, danger: &[i32; CELLS], r: &Reach) -> Option<usize> {
    // No gelo e na esteira não dá para ficar parado.
    r.order.iter().copied().filter(|&c| danger[c] == NEVER && g.tiles[c] == FREE)
        .min_by_key(|&c| r.when[c] + if (1..=5).contains(&g.floor[c]) { 40 } else { 0 })
}

pub fn think(g: &Game, me: usize, level: u8, rng: &mut Rng) -> u8 {
    let p = &g.players[me];
    if p.active == 0 || g.phase != 1 {
        return 0;
    }
    if p.alive == 0 {
        return heckle(g, me, rng);
    }
    let at = cell(p.x, p.y);
    let danger = dangers(g, me, None);
    let r = reach(g, me, &danger);
    let foes: Vec<usize> = (0..PLAYERS).filter(|&j| j != me && g.players[j].alive == 1).collect();
    let spot = |j: usize| cell(g.players[j].x, g.players[j].y);
    let gap = |a: usize, b: usize| ((a % W) as i32 - (b % W) as i32).abs() + ((a / W) as i32 - (b / W) as i32).abs();
    let close = foes.iter().map(|&j| gap(at, spot(j))).min().unwrap_or(99);
    let ready = p.cooldown == 0;
    if g.riding(me) {
        // Pula se houver fogo logo à frente; de vez em quando larga uma bomba pelo caminho.
        let (mut c, mut d) = (at, p.dir);
        for _ in 0..3 {
            if g.flame[c] > 0 || danger[c] < 24 {
                return if level > 0 { SHOW } else { 0 };
            }
            c = next(c, d);
            d = maps::rail_turn(&g.tiles, &g.floor, c, d);
        }
        return if rng.below(70) == 0 && g.cart.left > 12 { BOMB } else { 0 };
    }
    // Tonto, o nível mais alto se corrige sozinho.
    let steer = |d: u8| if level >= 2 && d > 0 && (p.dizzy > 0 || (p.mico > 0 && p.mico_kind == 1)) { back(d) } else { d };

    if danger[at] < NEVER {
        let mut out = match shelter(g, &danger, &r) {
            Some(c) => steer(r.first[c]),
            // Sem saída: corre para onde o fogo demora mais.
            None => r.order.iter().max_by_key(|&&c| danger[c]).map_or(0, |&c| steer(r.first[c])),
        };
        let trapped = shelter(g, &danger, &r).is_none();
        if ready && trapped && danger[at] < 60 && [PASSINHO, AGUDO, PAUSA, VOADORA].contains(&p.star) {
            out |= SHOW;
        }
        // O perdido demora a sumir: pede antecedência, e o robô hesita como gente.
        if ready && trapped && p.star == PERDIDO && rng.below(60) == 0 {
            out |= SHOW;
        }
        return out;
    }

    // Bomba própria com controle: estoura quando está a salvo.
    if g.bombs.iter().any(|b| b.on == 1 && b.remote == 1 && b.owner as usize == me && b.fuse < 850) && rng.below(12) == 0 {
        return DETONATE;
    }
    if ready && rng.below(40) == 0 {
        let ahead = next(at, p.dir.max(1));
        let aligned = foes.iter().any(|&j| {
            let (dx, dy) = DIRS[p.dir as usize];
            let s = spot(j);
            let (x, y) = ((s % W) as i32 - (at % W) as i32, (s / W) as i32 - (at / W) as i32);
            (4..=7).contains(&(x * dx + y * dy)) && x * dy + y * dx == 0
        });
        let go = match p.star {
            VOADORA => g.tiles[ahead] == CRATE || foes.iter().any(|&j| spot(j) == ahead),
            REBOLADO => close <= 4,
            PEGADINHA => close <= 5,
            PAUSA => close <= 3,
            // Com bomba acesa por perto, a jaula prende quem a fez.
            JAULA => close <= 4 && g.placed(me) == 0,
            ARREMESSO => aligned,
            AGUDO => close <= 2,
            PRESENTE => true,
            _ => false,
        };
        if go {
            return SHOW;
        }
    }

    // Quanto rende uma bomba nesta casa.
    let worth = |c: usize| {
        let mut points = 0;
        blast(g, c, p.range, p.disco > 0, p.pierce > 0, |h, crate_| {
            if crate_ {
                points += 10;
            }
            if g.items[h] > 0 && g.items[h] != MICO {
                points -= 6;
            }
            if foes.iter().any(|&j| spot(j) == h) {
                points += 22;
            }
        });
        points
    };
    let can_bomb = g.placed(me) < p.bombs as usize && (g.floor[at] == 0 || g.floor[at] >= 5) && g.floor[at] < 10 && g.bomb_at(at).is_none() && g.tiles[at] == FREE;
    let eager = [18, 7, 3][level.min(2) as usize];
    if can_bomb && worth(at) >= 10 && rng.below(eager) == 0 {
        let mine = Threat { at, range: p.range, disco: p.disco > 0, pierce: p.pierce > 0, when: FUSE as i32 };
        let after = dangers(g, me, Some(mine));
        let r2 = reach(g, me, &after);
        if shelter(g, &after, &r2).is_some_and(|c| r2.when[c] < 110) {
            return BOMB;
        }
    }
    // Distraído de vez em quando.
    if level == 0 && (g.tick / 40 + me as u32) % 4 == 0 {
        return 0;
    }
    let mut best = (0, at);
    for &c in &r.order {
        if danger[c] < NEVER {
            continue;
        }
        let mut score = -(r.when[c] / 6);
        score += match g.items[c] {
            0 => 0,
            MICO => -40,
            _ => 60,
        };
        if g.floor[c] == maps::RAIL {
            score += if g.cart.left == 0 && c == g.cart.cell as usize && g.cart.wait < 60 { 70 } else { -6 };
        }
        score += worth(c).min(50);
        // Persegue um pouco, mais no fim da rodada.
        if let Some(near) = foes.iter().map(|&j| gap(c, spot(j))).min() {
            score += (14 - near) * if level >= 2 { 2 } else { 1 };
        }
        if score > best.0 {
            best = (score, c);
        }
    }
    steer(r.first[best.1])
}

fn heckle(g: &Game, me: usize, rng: &mut Rng) -> u8 {
    let p = &g.players[me];
    let (x, y) = (p.x / UNIT, p.y / UNIT);
    let aim = g.players.iter().any(|q| q.alive == 1 && match p.dir {
        UP | DOWN => q.x / UNIT == x,
        _ => q.y / UNIT == y,
    });
    if aim && p.cooldown == 0 && rng.below(10) == 0 {
        return BOMB;
    }
    // Vai e volta, trocando de lado a cada tanto.
    let t = (g.tick / 80 + me as u32 * 7).wrapping_mul(0x9E37_79B1) >> 30;
    1 + t as u8
}
