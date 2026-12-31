//! As regras. Só inteiros e nenhum relógio: com a mesma semente e os mesmos comandos, a partida é
//! idêntica em qualquer navegador. O estado é um bloco simples de memória, que se copia de uma vez.

use crate::maps;

pub const W: usize = 17;
pub const H: usize = 13;
pub const CELLS: usize = W * H;
/// Uma casa tem 256 unidades de lado; a posição é a do meio do corpo.
pub const UNIT: i32 = 256;
pub const PLAYERS: usize = 5;
pub const BOMBS: usize = 48;
pub const TOMATOES: usize = 8;
pub const PEELS: usize = 8;

pub type Tile = u8;
pub type Floor = u8;
pub const FREE: Tile = 0;
pub const WALL: Tile = 1;
pub const CRATE: Tile = 2;
/// Caixa que já pegou fogo e vai sumir.
pub const BURNING: Tile = 3;
/// Refletor caído na prorrogação: parede definitiva.
pub const FALLEN: Tile = 4;

pub const FUSE: i16 = 150;
const FLAME: u8 = 30;
const BURN: u8 = 30;
pub const COUNTDOWN: u32 = 180;
pub const ENDING: u16 = 210;
const COOLDOWN: i16 = 600;
const FALL_EVERY: u32 = 16;
pub const TRAP_CYCLE: u32 = 600;
pub const TRAP_WARN: u32 = 390;
pub const TRAP_OPEN: u32 = 480;

// Itens.
pub const PAVIO: u8 = 1;
pub const PIMENTA: u8 = 2;
pub const PATINS: u8 = 3;
pub const CHUTEIRA: u8 = 4;
pub const COLETE: u8 = 5;
pub const CONTROLE: u8 = 6;
pub const GLOBO: u8 = 7;
pub const FURADEIRA: u8 = 8;
pub const PURPURINA: u8 = 9;
pub const TROCA: u8 = 10;
pub const FLASH: u8 = 11;
pub const CAFE: u8 = 12;
pub const MICO: u8 = 13;
pub const DOURADO: u8 = 14;
/// Alcance do fogo dourado: atravessa o palco de ponta a ponta.
pub const FULL: u8 = 16;
/// Peso do fogo dourado no sorteio do clássico; nos outros palcos ele não aparece.
const GOLD_ODDS: u32 = 7;

/// O carrinho dá uma volta e descansa.
const LAP: u8 = 48;
const CART_SPEED: i16 = 38;
const CART_REST: i16 = 420;
/// Peso de cada item no sorteio.
const ODDS: [(u8, u32); 13] = [
    (PAVIO, 20), (PIMENTA, 20), (PATINS, 14), (CHUTEIRA, 7), (COLETE, 5), (CONTROLE, 5), (GLOBO, 7),
    (FURADEIRA, 5), (PURPURINA, 5), (TROCA, 4), (FLASH, 4), (CAFE, 5), (MICO, 6),
];

// Astros.
pub const PASSINHO: u8 = 0;
pub const AGUDO: u8 = 1;
pub const VOADORA: u8 = 2;
pub const REBOLADO: u8 = 3;
pub const PEGADINHA: u8 = 4;
pub const PAUSA: u8 = 5;
pub const JAULA: u8 = 6;
pub const ARREMESSO: u8 = 7;
pub const PERDIDO: u8 = 8;
pub const PRESENTE: u8 = 9;
pub const STARS: u8 = 10;

// O que o comando traz: direção nos 3 primeiros bits, botões depois.
pub const UP: u8 = 1;
pub const RIGHT: u8 = 2;
pub const DOWN: u8 = 3;
pub const LEFT: u8 = 4;
pub const BOMB: u8 = 8;
pub const SHOW: u8 = 16;
pub const DETONATE: u8 = 32;
pub const DIRS: [(i32, i32); 5] = [(0, 0), (0, -1), (1, 0), (0, 1), (-1, 0)];
pub const fn back(d: u8) -> u8 {
    [0, 3, 4, 1, 2][d as usize]
}

// O que aconteceu no passo, para o som e o desenho.
pub const EV_BOMB: i32 = 1;
pub const EV_BOOM: i32 = 2;
pub const EV_ITEM: i32 = 3;
pub const EV_OUT: i32 = 4;
pub const EV_SHOW: i32 = 5;
pub const EV_KICK: i32 = 6;
pub const EV_SHIELD: i32 = 7;
pub const EV_PORTAL: i32 = 8;
pub const EV_FALL: i32 = 9;
pub const EV_TOMATO: i32 = 10;
pub const EV_SPLAT: i32 = 11;
pub const EV_END: i32 = 12;
pub const EV_GO: i32 = 13;
pub const EV_SLIP: i32 = 14;
pub const EV_LAST: i32 = 15;
pub const EV_CART: i32 = 16;
pub type Events = Vec<[i32; 4]>;

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Rng(pub u32);
impl Rng {
    pub fn next(&mut self) -> u32 {
        let mut x = self.0 | 1;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.0 = x;
        x.wrapping_mul(0x9E37_79B1) >> 8
    }
    pub fn below(&mut self, n: u32) -> u32 {
        self.next() % n
    }
}

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Player {
    pub x: i32,
    pub y: i32,
    pub cooldown: i16,
    pub invuln: i16,
    pub ghost: i16,
    pub dizzy: i16,
    pub slow: i16,
    pub mico: i16,
    pub coffee: i16,
    pub dash: i16,
    pub stun: i16,
    /// Quanto falta para o perdido sumir de onde está.
    pub lost: i16,
    /// Passos desde que saiu do palco.
    pub gone: i16,
    pub active: u8,
    pub alive: u8,
    pub star: u8,
    pub dir: u8,
    pub walk: u8,
    pub prev: u8,
    pub bombs: u8,
    pub range: u8,
    pub speed: u8,
    pub kick: u8,
    pub shield: u8,
    pub remote: u8,
    pub disco: u8,
    pub pierce: u8,
    pub mico_kind: u8,
    pub dash_dir: u8,
    /// Casa do portal de onde acabou de sair, mais um; só volta a funcionar depois de pisar fora.
    pub portal: u8,
    pub kos: u8,
}
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Bomb {
    pub x: i32,
    pub y: i32,
    pub tx: i32,
    pub ty: i32,
    pub fuse: i16,
    pub on: u8,
    pub owner: u8,
    pub range: u8,
    /// Em que direção desliza; 0 é parada.
    pub slide: u8,
    pub fly: u8,
    pub remote: u8,
    pub disco: u8,
    pub pierce: u8,
    pub fly_dir: u8,
    pub portal: u8,
    /// Presente: não ocupa a conta de bombas de quem deu.
    pub gift: u8,
}
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Tomato {
    pub x: i32,
    pub y: i32,
    pub on: u8,
    pub dir: u8,
    pub owner: u8,
    pub pad: u8,
}
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Peel {
    pub cell: u8,
    pub on: u8,
    pub owner: u8,
    pub arm: u8,
}

/// O carrinho da mina. Quem sobe dá uma volta no trilho e atropela quem estiver nele.
#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Cart {
    /// Quanto já andou da casa em que está para a próxima.
    pub off: i16,
    /// Espera até aceitar alguém de novo.
    pub wait: i16,
    pub cell: u8,
    pub dir: u8,
    /// Casas que faltam nesta corrida; 0 é parado.
    pub left: u8,
    /// Quem dirige, mais um.
    pub rider: u8,
    /// Quem deu a partida, para a conta de eliminações.
    pub by: u8,
    pub speed: u8,
    pub on: u8,
    pub pad: u8,
}
impl Cart {
    pub fn place(&self) -> (i32, i32) {
        let ((x, y), (dx, dy)) = (mid(self.cell as usize), DIRS[self.dir as usize]);
        (x + dx * self.off as i32, y + dy * self.off as i32)
    }
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Game {
    pub tick: u32,
    pub rng: Rng,
    /// Passo em que a prorrogação começa; 0 é nunca.
    pub limit: u32,
    pub fallen: u32,
    pub ending: u16,
    /// 0 contagem, 1 valendo, 2 acabou.
    pub phase: u8,
    pub winner: u8,
    pub map: u8,
    pub audience: u8,
    pub time_stop: i16,
    pub stop_x: i32,
    pub stop_y: i32,
    pub players: [Player; PLAYERS],
    pub bombs: [Bomb; BOMBS],
    pub tomatoes: [Tomato; TOMATOES],
    pub peels: [Peel; PEELS],
    pub cart: Cart,
    pub tiles: [Tile; CELLS],
    pub floor: [Floor; CELLS],
    pub items: [u8; CELLS],
    pub flame: [u8; CELLS],
    /// Para onde o fogo continua: bits cima, direita, baixo, esquerda; 16 é diagonal; 32 é dourado.
    pub flame_dirs: [u8; CELLS],
    pub flame_by: [u8; CELLS],
    pub burn: [u8; CELLS],
    pub pad: [u8; 1],
}

pub fn wrap(x: i32, y: i32) -> usize {
    (y.rem_euclid(H as i32) * W as i32 + x.rem_euclid(W as i32)) as usize
}
pub fn cell(x: i32, y: i32) -> usize {
    wrap(x.div_euclid(UNIT), y.div_euclid(UNIT))
}
pub fn next(at: usize, d: u8) -> usize {
    let (dx, dy) = DIRS[d as usize];
    wrap((at % W) as i32 + dx, (at / W) as i32 + dy)
}
pub fn mid(at: usize) -> (i32, i32) {
    ((at % W) as i32 * UNIT + UNIT / 2, (at / W) as i32 * UNIT + UNIT / 2)
}
fn is_edge(at: usize) -> bool {
    at % W == 0 || at % W == W - 1 || at / W == 0 || at / W == H - 1
}

/// Ordem em que os refletores caem: primeiro a borda, depois em espiral até o centro.
pub fn spiral(n: usize) -> Option<usize> {
    let mut n = n;
    for ring in 0..=H / 2 {
        let (x0, y0, x1, y1) = (ring, ring, W - 1 - ring, H - 1 - ring);
        let (w, h) = (x1 - x0, y1 - y0);
        let len = 2 * (w + h);
        if n < len {
            return Some(match n {
                n if n < w => y0 * W + x0 + n,
                n if n < w + h => (y0 + n - w) * W + x1,
                n if n < 2 * w + h => y1 * W + x1 - (n - w - h),
                n => (y1 - (n - 2 * w - h)) * W + x0,
            });
        }
        n -= len;
    }
    None
}

impl Game {
    pub fn new(seed: u32, map: u8, stars: &[u8], limit: u32, audience: bool) -> Game {
        let mut rng = Rng(seed ^ 0x5bd1_e995);
        rng.next();
        let mut g = Game {
            tick: 0, rng, limit, fallen: 0, ending: 0, phase: 0, winner: 255, map, audience: audience as u8,
            time_stop: 0, stop_x: 0, stop_y: 0,
            players: Default::default(), bombs: [Default::default(); BOMBS], tomatoes: Default::default(),
            peels: Default::default(), cart: Default::default(), tiles: [0; CELLS], floor: [0; CELLS], items: [0; CELLS], flame: [0; CELLS],
            flame_dirs: [0; CELLS], flame_by: [0; CELLS], burn: [0; CELLS], pad: [0],
        };
        maps::build(map, &mut rng, &mut g.tiles, &mut g.floor);
        // O carrinho começa num ponto qualquer do trilho e espera todos saírem do canto.
        let rails: Vec<usize> = (0..CELLS).filter(|&c| g.floor[c] == maps::RAIL).collect();
        if !rails.is_empty() {
            let at = rails[rng.below(rails.len() as u32) as usize];
            let dir = (1..=4).find(|&d| g.floor[next(at, d)] == maps::RAIL).unwrap_or(0);
            g.cart = Cart { cell: at as u8, dir, wait: 240, on: 1, ..Default::default() };
        }
        // Os lugares são sorteados: ninguém fica sempre no centro.
        let mut spots = [0usize, 1, 2, 3, 4];
        let used = stars.len().min(PLAYERS);
        let pool = if used < PLAYERS { 4 } else { 5 };
        for i in (1..pool).rev() {
            spots.swap(i, rng.below(i as u32 + 1) as usize);
        }
        g.rng = rng;
        for (i, &star) in stars.iter().take(PLAYERS).enumerate() {
            let (x, y) = maps::spawn(map, spots[i]);
            g.players[i] = Player {
                x: x * UNIT + UNIT / 2, y: y * UNIT + UNIT / 2,
                active: 1, alive: 1, star: star % STARS, dir: DOWN, bombs: 1, range: 2,
                cooldown: COOLDOWN / 2, ..Default::default()
            };
        }
        g
    }

    pub fn step(&mut self, input: &[u8; PLAYERS], ev: &mut Events) {
        self.tick += 1;
        if self.phase == 0 {
            if self.tick >= COUNTDOWN {
                self.phase = 1;
                ev.push([EV_GO, 0, 0, 0]);
            }
            // Só vira para o lado; botão apertado aqui não vale depois.
            for (p, &i) in self.players.iter_mut().zip(input) {
                if i & 7 > 0 && i & 7 < 5 {
                    p.dir = i & 7;
                }
                p.prev = i;
            }
            return;
        }
        for i in 0..CELLS {
            self.flame[i] = self.flame[i].saturating_sub(1);
            if self.flame[i] == 0 {
                self.flame_dirs[i] = 0;
            }
            if self.burn[i] > 0 {
                self.burn[i] -= 1;
                if self.burn[i] == 0 && self.tiles[i] == BURNING {
                    self.tiles[i] = FREE;
                    self.drop_item(i);
                }
            }
        }
        self.time_stop = (self.time_stop - 1).max(0);
        for i in 0..PLAYERS {
            if self.players[i].active == 0 {
                continue;
            }
            let raw = if input[i] & 7 > 4 { input[i] & !7 } else { input[i] };
            let press = raw & !self.players[i].prev;
            self.players[i].prev = raw;
            if self.players[i].alive == 1 {
                self.act(i, raw & 7, press, ev);
            } else {
                self.heckle(i, raw & 7, press, ev);
            }
        }
        self.move_cart(ev);
        self.contagion();
        self.move_bombs(ev);
        self.fuses(ev);
        self.move_tomatoes(ev);
        self.sudden_death(ev);
        self.traps(ev);
        self.burn_players(ev);
        self.judge(ev);
    }

    // ---- quem está vivo ----

    fn act(&mut self, i: usize, dir: u8, press: u8, ev: &mut Events) {
        // A purpurina não acaba com alguém dentro de uma caixa.
        let inside = self.solid(cell(self.players[i].x, self.players[i].y));
        let p = &mut self.players[i];
        if inside && p.ghost == 1 {
            p.ghost = 2;
        }
        for t in [&mut p.cooldown, &mut p.invuln, &mut p.ghost, &mut p.dizzy, &mut p.slow, &mut p.mico, &mut p.coffee, &mut p.stun] {
            *t = (*t - 1).max(0);
        }
        p.walk = 0;
        if self.riding(i) {
            return self.drive(i, dir, press, ev);
        }
        let p = &mut self.players[i];
        if p.dash > 0 {
            p.dash -= 1;
            let d = p.dash_dir;
            self.advance(i, d, 40, true, ev);
            self.arrive(i, ev);
            return;
        }
        if p.lost > 0 {
            p.lost -= 1;
            if p.lost == 0 {
                self.wander(i, ev);
                return;
            }
        }
        let p = &mut self.players[i];
        if p.stun > 0 {
            self.belt(i, ev);
            self.arrive(i, ev);
            return;
        }
        let mico = if p.mico > 0 { p.mico_kind } else { 0 };
        let mut d = dir;
        if d > 0 && (p.dizzy > 0 || mico == 1) {
            d = back(d);
        }
        let mut speed = 14 + 2 * p.speed.min(6) as i32;
        if p.coffee > 0 {
            speed += 10;
        }
        if p.slow > 0 || mico == 2 {
            speed = speed / 2;
        }
        let at = cell(p.x, p.y);
        let ice = self.floor[at] == 5;
        if d > 0 {
            p.dir = d;
            p.walk = 1;
        } else if ice {
            d = p.dir;
        }
        if d > 0 {
            self.advance(i, d, if ice { speed + 4 } else { speed }, false, ev);
        }
        self.belt(i, ev);
        self.arrive(i, ev);
        // Mico da bomba solta: larga bomba sem querer.
        if press & BOMB > 0 || (mico == 3 && self.tick % 45 == 0) {
            self.place(i, ev);
        }
        if press & SHOW > 0 {
            self.show(i, ev);
        }
        if press & DETONATE > 0 {
            self.detonate(i);
        }
    }

    // ---- o carrinho da mina ----

    pub fn riding(&self, i: usize) -> bool {
        self.cart.rider as usize == i + 1
    }

    /// Em cima do carrinho: a bomba fica no trilho para trás, e o botão do número pula fora.
    fn drive(&mut self, i: usize, dir: u8, press: u8, ev: &mut Events) {
        let p = &mut self.players[i];
        (p.dash, p.stun, p.lost) = (0, 0, 0);
        if press & BOMB > 0 {
            self.place(i, ev);
        }
        if press & DETONATE > 0 {
            self.detonate(i);
        }
        if press & SHOW > 0 {
            let at = cell(self.players[i].x, self.players[i].y);
            let clear = |g: &Game, d: u8| !g.blocks(i, next(at, d)) && g.floor[next(at, d)] != maps::RAIL;
            let way = if dir > 0 && clear(self, dir) { Some(dir) } else { (1..=4).find(|&d| clear(self, d)) };
            self.cart.rider = 0;
            let p = &mut self.players[i];
            p.invuln = p.invuln.max(50);
            if let Some(d) = way {
                p.dir = d;
                p.dash = 7;
                p.dash_dir = d;
            }
        }
    }

    fn move_cart(&mut self, ev: &mut Events) {
        if self.cart.on == 0 {
            return;
        }
        if self.tiles[self.cart.cell as usize] != FREE {
            self.cart = Cart::default();
            return;
        }
        if self.cart.rider > 0 && self.players[self.cart.rider as usize - 1].alive == 0 {
            self.cart.rider = 0;
        }
        if self.cart.left == 0 {
            return self.board_cart(ev);
        }
        let c = &mut self.cart;
        c.speed = (c.speed + 1).min(CART_SPEED as u8);
        let (x, y) = c.place();
        let slow = self.frozen(x, y);
        let c = &mut self.cart;
        c.off += if slow { c.speed as i16 / 3 } else { c.speed as i16 };
        // Bomba na frente é arremessada para o lado.
        let ahead = next(c.cell as usize, c.dir);
        let side = c.dir % 4 + 1;
        if c.off > 110 {
            if let Some(b) = self.bomb_at(ahead) {
                self.lob(b, side, 2);
                ev.push([EV_KICK, ahead as i32, 255, 0]);
            }
        }
        if self.cart.off >= UNIT as i16 {
            self.cart.off -= UNIT as i16;
            self.cart.cell = ahead as u8;
            self.cart.left -= 1;
            let turn = maps::rail_turn(&self.tiles, &self.floor, ahead, self.cart.dir);
            if turn > 0 {
                self.cart.dir = turn;
            }
            if self.cart.left == 0 || turn == 0 {
                let rider = self.cart.rider;
                self.cart = Cart { off: 0, left: 0, speed: 0, rider: 0, wait: CART_REST, ..self.cart };
                if rider > 0 {
                    let p = &mut self.players[rider as usize - 1];
                    (p.x, p.y) = mid(ahead);
                    p.invuln = p.invuln.max(30);
                }
                return;
            }
        }
        let (x, y) = self.cart.place();
        if self.cart.rider > 0 {
            let i = self.cart.rider as usize - 1;
            let p = &mut self.players[i];
            (p.x, p.y, p.dir) = (x, y, self.cart.dir);
            let at = cell(x, y);
            let item = self.items[at];
            if item > 0 && self.tiles[at] == FREE {
                self.items[at] = 0;
                self.take(i, item, at, ev);
            }
        }
        if self.phase != 1 {
            return;
        }
        for j in 0..PLAYERS {
            let q = self.players[j];
            if q.alive == 1 && !self.riding(j) && self.floor[cell(q.x, q.y)] == maps::RAIL && (q.x - x).abs().max((q.y - y).abs()) < 150 {
                self.hurt(j, self.cart.by, false, ev);
            }
        }
    }

    /// Parado: quem pisar bem em cima dá a partida, para o lado em que estiver olhando.
    fn board_cart(&mut self, ev: &mut Events) {
        if self.cart.wait > 0 {
            self.cart.wait -= 1;
            return;
        }
        let at = self.cart.cell as usize;
        let (x, y) = mid(at);
        let who = (0..PLAYERS).find(|&i| {
            let p = self.players[i];
            p.alive == 1 && p.dash == 0 && p.stun == 0 && (p.x - x).abs().max((p.y - y).abs()) < 60
        });
        let Some(i) = who else { return };
        let open = |d: u8| self.floor[next(at, d)] == maps::RAIL && self.tiles[next(at, d)] == FREE;
        let face = self.players[i].dir.max(1);
        let Some(dir) = [face, self.cart.dir.max(1), 1, 2, 3, 4].into_iter().find(|&d| open(d)) else { return };
        self.cart = Cart { dir, left: LAP, rider: i as u8 + 1, by: i as u8, speed: 0, off: 0, ..self.cart };
        (self.players[i].x, self.players[i].y) = (x, y);
        ev.push([EV_CART, at as i32, i as i32, 0]);
    }

    fn detonate(&mut self, i: usize) {
        for b in self.bombs.iter_mut() {
            if b.on == 1 && b.remote == 1 && b.owner as usize == i && b.fly == 0 {
                b.fuse = 1;
            }
        }
    }

    pub fn bomb_at(&self, at: usize) -> Option<usize> {
        self.bombs.iter().position(|b| b.on == 1 && b.fly == 0 && cell(b.x, b.y) == at)
    }
    pub fn solid(&self, at: usize) -> bool {
        self.tiles[at] != FREE
    }
    fn blocks(&self, i: usize, at: usize) -> bool {
        let ghost = self.players[i].ghost > 0;
        match self.tiles[at] {
            FREE => !ghost && self.bomb_at(at).is_some(),
            CRATE | BURNING => !ghost,
            _ => true,
        }
    }

    /// Anda na direção pedida, encaixando no corredor. Encostado numa quina, contorna sozinho.
    fn advance(&mut self, i: usize, d: u8, speed: i32, dash: bool, ev: &mut Events) {
        let (dx, dy) = DIRS[d as usize];
        let (mut x, mut y) = (self.players[i].x, self.players[i].y);
        let at = cell(x, y);
        let (cx, cy) = (x.div_euclid(UNIT) * UNIT + UNIT / 2, y.div_euclid(UNIT) * UNIT + UNIT / 2);
        let side = if dx != 0 { y - cy } else { x - cx };
        let ahead = next(at, d);
        let blocked = if dash { self.solid(ahead) } else { self.blocks(i, ahead) };
        // Quanto já passou do meio da casa, na direção em que vai.
        let past = if dx != 0 { (x - cx) * dx } else { (y - cy) * dy };
        if blocked && past >= 0 {
            if self.players[i].kick == 1 && side.abs() < 90 && !dash {
                self.kick(i, ahead, d, ev);
            }
            // A quina só se contorna se o corpo já estiver para aquele lado.
            if side.abs() > 30 {
                let turn = match (dx != 0, side > 0) {
                    (true, true) => DOWN,
                    (true, false) => UP,
                    (false, true) => RIGHT,
                    (false, false) => LEFT,
                };
                let beside = next(at, turn);
                if !self.blocks(i, beside) && !self.blocks(i, next(beside, d)) {
                    let step = side.signum() * speed;
                    if dx != 0 { y += step } else { x += step }
                }
            } else {
                // Sem quina, só termina de se alinhar.
                if dx != 0 { y -= side.clamp(-speed, speed) } else { x -= side.clamp(-speed, speed) }
            }
        } else {
            let fix = side.clamp(-speed, speed);
            if dx != 0 { y -= fix } else { x -= fix }
            let mut go = speed - fix.abs();
            if blocked {
                go = go.min(-past);
            }
            x += dx * go;
            y += dy * go;
        }
        self.players[i].x = x.rem_euclid(W as i32 * UNIT);
        self.players[i].y = y.rem_euclid(H as i32 * UNIT);
    }

    /// Some e aparece em qualquer canto livre, até perto de bomba. Só não cai dentro do fogo.
    fn wander(&mut self, i: usize, ev: &mut Events) {
        let at = cell(self.players[i].x, self.players[i].y);
        let spots: Vec<usize> = (0..CELLS)
            .filter(|&c| c != at && self.free_for_bomb(c) && self.flame[c] == 0 && self.floor[c] < 6 && !is_edge(c))
            .collect();
        if spots.is_empty() {
            return;
        }
        let to = spots[self.rng.below(spots.len() as u32) as usize];
        let p = &mut self.players[i];
        (p.x, p.y) = mid(to);
        p.portal = 0;
        p.dizzy = 60;
        ev.push([EV_PORTAL, to as i32, i as i32, at as i32]);
    }

    fn belt(&mut self, i: usize, ev: &mut Events) {
        let f = self.floor[cell(self.players[i].x, self.players[i].y)];
        if (1..=4).contains(&f) {
            let kick = std::mem::take(&mut self.players[i].kick);
            self.advance(i, f, 6, false, ev);
            self.players[i].kick = kick;
        }
    }

    /// O que acontece na casa em que o corpo está: portal, casca, item.
    fn arrive(&mut self, i: usize, ev: &mut Events) {
        let (x, y) = (self.players[i].x, self.players[i].y);
        let at = cell(x, y);
        if self.players[i].portal != at as u8 + 1 {
            self.players[i].portal = 0;
        }
        let (mx, my) = mid(at);
        let centered = (x - mx).abs() + (y - my).abs() < 48;
        if centered && self.floor[at] >= 10 && self.players[i].portal == 0 {
            if let Some(to) = maps::partner(&self.floor, at) {
                if !self.solid(to) && self.bomb_at(to).is_none() {
                    let p = &mut self.players[i];
                    (p.x, p.y) = mid(to);
                    p.portal = to as u8 + 1;
                    ev.push([EV_PORTAL, to as i32, i as i32, at as i32]);
                }
            }
        }
        let at = cell(self.players[i].x, self.players[i].y);
        for k in 0..PEELS {
            let peel = self.peels[k];
            if peel.on == 1 && peel.cell as usize == at && (peel.owner as usize != i || peel.arm == 0) && self.players[i].dash == 0 {
                self.peels[k].on = 0;
                let p = &mut self.players[i];
                if p.ghost == 0 {
                    p.dash = 14;
                    p.dash_dir = p.dir.max(1);
                    p.stun = 40;
                    ev.push([EV_SLIP, at as i32, i as i32, 0]);
                }
            } else if peel.on == 1 && peel.owner as usize == i && peel.cell as usize != at {
                self.peels[k].arm = 0;
            }
        }
        let item = self.items[at];
        if item > 0 && self.tiles[at] == FREE {
            self.items[at] = 0;
            self.take(i, item, at, ev);
        }
    }

    fn take(&mut self, i: usize, item: u8, at: usize, ev: &mut Events) {
        ev.push([EV_ITEM, at as i32, i as i32, item as i32]);
        let p = &mut self.players[i];
        match item {
            PAVIO => p.bombs = (p.bombs + 1).min(8),
            PIMENTA => p.range = p.range.max((p.range + 1).min(9)),
            DOURADO => p.range = FULL,
            PATINS => p.speed = (p.speed + 1).min(6),
            CHUTEIRA => p.kick = 1,
            COLETE => p.shield = 1,
            CONTROLE => p.remote = (p.remote + 4).min(12),
            GLOBO => p.disco = (p.disco + 3).min(9),
            FURADEIRA => p.pierce = (p.pierce + 3).min(9),
            PURPURINA => p.ghost = 480,
            CAFE => {
                p.coffee = 480;
                p.cooldown = 0;
            }
            MICO => {
                p.mico = 540;
                p.mico_kind = 1 + self.rng.below(3) as u8;
            }
            TROCA => {
                let n = self.others(i).count() as u32;
                if n > 0 {
                    let pick = self.rng.below(n) as usize;
                    let j = self.others(i).nth(pick).unwrap();
                    let (a, b) = (self.players[i], self.players[j]);
                    for (k, from) in [(i, b), (j, a)] {
                        let q = &mut self.players[k];
                        (q.x, q.y) = (from.x, from.y);
                        q.portal = from.portal;
                        q.dash = 0;
                        q.invuln = q.invuln.max(40);
                    }
                    // Quem dirigia desce, e o outro assume o carrinho.
                    if self.riding(i) {
                        self.cart.rider = j as u8 + 1;
                    } else if self.riding(j) {
                        self.cart.rider = i as u8 + 1;
                    }
                    ev.push([EV_PORTAL, cell(b.x, b.y) as i32, i as i32, cell(a.x, a.y) as i32]);
                }
            }
            FLASH => {
                for j in 0..PLAYERS {
                    if j != i {
                        self.players[j].dizzy = 210;
                    }
                }
            }
            _ => {}
        }
    }

    fn others(&self, i: usize) -> impl Iterator<Item = usize> + '_ {
        (0..PLAYERS).filter(move |&j| j != i && self.players[j].alive == 1)
    }

    /// O mico passa para quem encostar.
    fn contagion(&mut self) {
        for i in 0..PLAYERS {
            let p = self.players[i];
            if p.alive == 0 || p.mico == 0 || p.mico > 480 {
                continue;
            }
            let near = self.others(i).find(|&j| {
                let q = self.players[j];
                q.mico == 0 && (q.x - p.x).abs() + (q.y - p.y).abs() < 170
            });
            if let Some(j) = near {
                self.players[j].mico = 540;
                self.players[j].mico_kind = p.mico_kind;
                self.players[i].mico = 0;
            }
        }
    }

    // ---- bombas ----

    pub fn placed(&self, i: usize) -> usize {
        self.bombs.iter().filter(|b| b.on == 1 && b.gift == 0 && b.owner as usize == i).count()
    }

    fn place(&mut self, i: usize, ev: &mut Events) -> bool {
        let p = self.players[i];
        let at = cell(p.x, p.y);
        if self.placed(i) >= p.bombs as usize || self.solid(at) || self.bomb_at(at).is_some() || self.floor[at] >= 10 || is_edge(at) {
            return false;
        }
        let Some(b) = self.bombs.iter_mut().find(|b| b.on == 0) else { return false };
        let (x, y) = mid(at);
        *b = Bomb {
            x, y, on: 1, owner: i as u8, range: p.range, fuse: if p.remote > 0 { 900 } else { FUSE },
            remote: (p.remote > 0) as u8, disco: (p.disco > 0) as u8, pierce: (p.pierce > 0) as u8, ..Default::default()
        };
        let p = &mut self.players[i];
        p.remote = p.remote.saturating_sub(1);
        p.disco = p.disco.saturating_sub(1);
        p.pierce = p.pierce.saturating_sub(1);
        ev.push([EV_BOMB, at as i32, i as i32, 0]);
        true
    }

    fn free_for_bomb(&self, at: usize) -> bool {
        !self.solid(at) && self.bomb_at(at).is_none() && !self.players.iter().any(|p| p.alive == 1 && p.ghost == 0 && cell(p.x, p.y) == at)
    }

    fn kick(&mut self, i: usize, at: usize, d: u8, ev: &mut Events) {
        if let Some(b) = self.bomb_at(at) {
            if self.bombs[b].slide == 0 && self.free_for_bomb(next(at, d)) {
                self.bombs[b].slide = d;
                ev.push([EV_KICK, at as i32, i as i32, 0]);
            }
        }
    }

    /// Arremessa a bomba por cima de tudo; se o pouso estiver ocupado, ela quica até achar lugar.
    fn lob(&mut self, b: usize, d: u8, far: i32) {
        let (dx, dy) = DIRS[d as usize];
        let b = &mut self.bombs[b];
        let (x, y) = mid(cell(b.x, b.y));
        (b.x, b.y) = (x, y);
        b.tx = x + dx * far * UNIT;
        b.ty = y + dy * far * UNIT;
        b.fly = 8 * far as u8;
        b.fly_dir = d;
        b.slide = 0;
    }

    fn move_bombs(&mut self, ev: &mut Events) {
        for k in 0..BOMBS {
            let b = self.bombs[k];
            if b.on == 0 {
                continue;
            }
            if b.fly > 0 {
                let left = b.fly as i32;
                let b = &mut self.bombs[k];
                b.x += (b.tx - b.x) / left;
                b.y += (b.ty - b.y) / left;
                b.fly -= 1;
                if b.fly == 0 {
                    let at = cell(b.tx, b.ty);
                    (b.x, b.y) = mid(at);
                    let taken = self.solid(at) || is_edge(at)
                        || self.bombs.iter().enumerate().any(|(j, o)| j != k && o.on == 1 && o.fly == 0 && cell(o.x, o.y) == at);
                    if taken {
                        let d = self.bombs[k].fly_dir;
                        self.lob(k, d, 1);
                    }
                }
                continue;
            }
            if self.frozen(b.x, b.y) {
                continue;
            }
            let at = cell(b.x, b.y);
            let f = self.floor[at];
            let belt = (1..=4).contains(&f);
            let (d, speed) = if b.slide > 0 { (b.slide, 32) } else if belt { (f, 8) } else { continue };
            let (mx, my) = mid(at);
            let (dx, dy) = DIRS[d as usize];
            // Numa curva da esteira, primeiro volta ao meio da casa.
            let off = if dx != 0 { b.y - my } else { b.x - mx };
            if off != 0 {
                let b = &mut self.bombs[k];
                if dx != 0 { b.y -= off.clamp(-speed, speed) } else { b.x -= off.clamp(-speed, speed) }
                continue;
            }
            let past = (b.x - mx) * dx + (b.y - my) * dy;
            if past == 0 && b.slide > 0 && f >= 10 && b.portal != at as u8 + 1 {
                if let Some(to) = maps::partner(&self.floor, at) {
                    if self.free_for_bomb(to) {
                        let b = &mut self.bombs[k];
                        (b.x, b.y) = mid(to);
                        b.portal = to as u8 + 1;
                        ev.push([EV_PORTAL, to as i32, 255, at as i32]);
                        continue;
                    }
                }
            }
            let ahead = next(at, d);
            if past >= 0 && !(self.free_for_bomb(ahead) && !is_edge(ahead)) {
                let b = &mut self.bombs[k];
                (b.x, b.y) = (mx, my);
                b.slide = 0;
                continue;
            }
            let b = &mut self.bombs[k];
            let go = if past < 0 { speed.min(-past) } else { speed };
            b.x += dx * go;
            b.y += dy * go;
            if b.portal != 0 && b.portal != cell(b.x, b.y) as u8 + 1 {
                b.portal = 0;
            }
        }
    }

    /// Dentro da bolha da pausa o pavio não queima e ninguém corre.
    fn frozen(&self, x: i32, y: i32) -> bool {
        self.time_stop > 0 && (x - self.stop_x).abs().max((y - self.stop_y).abs()) <= 3 * UNIT + UNIT / 2
    }

    fn fuses(&mut self, ev: &mut Events) {
        for k in 0..BOMBS {
            let b = self.bombs[k];
            if b.on == 1 && b.fly == 0 && !(self.frozen(b.x, b.y) && b.fuse > 1) {
                self.bombs[k].fuse -= 1;
                if self.bombs[k].fuse <= 0 {
                    self.explode(k, ev);
                }
            }
        }
        // Quem estiver no fogo de outra explode também, um instante depois.
        for k in 0..BOMBS {
            let b = self.bombs[k];
            if b.on == 1 && b.fly == 0 && b.fuse > 4 && self.flame[cell(b.x, b.y)] > 0 {
                self.bombs[k].fuse = 4;
            }
        }
    }

    fn explode(&mut self, k: usize, ev: &mut Events) {
        let b = self.bombs[k];
        self.bombs[k].on = 0;
        let at = cell(b.x, b.y);
        ev.push([EV_BOOM, at as i32, b.owner as i32, b.range as i32]);
        let gold = if b.range >= FULL { 32 } else { 0 };
        self.ignite(at, 15 | gold, b.owner);
        for d in 1..=4u8 {
            self.ray(at, d, None, &b);
        }
        if b.disco == 1 {
            for (d, e) in [(UP, RIGHT), (RIGHT, DOWN), (DOWN, LEFT), (LEFT, UP)] {
                self.ray(at, d, Some(e), &b);
            }
        }
    }

    fn ray(&mut self, from: usize, d: u8, diagonal: Option<u8>, b: &Bomb) {
        let mut at = from;
        // Na diagonal o alcance é menor, para o globo não limpar o palco sozinho.
        let range = if diagonal.is_some() { (b.range as i32 + 1) / 2 } else { b.range as i32 };
        for n in 1..=range {
            at = next(at, d);
            if let Some(e) = diagonal {
                at = next(at, e);
            }
            match self.tiles[at] {
                WALL | FALLEN | BURNING => return,
                CRATE => {
                    self.tiles[at] = BURNING;
                    self.burn[at] = BURN;
                    if b.pierce == 0 {
                        return;
                    }
                    continue;
                }
                _ => {}
            }
            self.items[at] = 0;
            let mut bits = 1 << (back(d) - 1);
            if n < range {
                bits |= 1 << (d - 1);
            }
            let gold = if b.range >= FULL { 32 } else { 0 };
            self.ignite(at, gold | if diagonal.is_some() { 16 } else { bits }, b.owner);
            if let Some(to) = maps::partner(&self.floor, at) {
                if !self.solid(to) {
                    self.ignite(to, 0, b.owner);
                }
            }
        }
    }

    fn ignite(&mut self, at: usize, bits: u8, owner: u8) {
        self.flame[at] = FLAME;
        self.flame_dirs[at] |= bits;
        self.flame_by[at] = owner;
    }

    fn drop_item(&mut self, at: usize) {
        if self.rng.below(100) >= 42 {
            return;
        }
        let gold = if self.map == maps::CLASSICO { GOLD_ODDS } else { 0 };
        let total: u32 = gold + ODDS.iter().map(|o| o.1).sum::<u32>();
        let mut n = self.rng.below(total);
        for (item, odds) in ODDS.into_iter().chain([(DOURADO, gold)]) {
            if n < odds {
                self.items[at] = item;
                return;
            }
            n -= odds;
        }
    }

    // ---- o número de cada astro ----

    fn show(&mut self, i: usize, ev: &mut Events) {
        let p = self.players[i];
        if p.cooldown > 0 {
            return;
        }
        let at = cell(p.x, p.y);
        let d = p.dir.max(1);
        let ahead = next(at, d);
        let used = match p.star {
            // Desliza de costas, passando por cima de bombas.
            PASSINHO => {
                self.players[i].dash = 20;
                self.players[i].dash_dir = back(d);
                self.players[i].invuln = 20;
                true
            }
            // A nota empurra para longe toda bomba por perto.
            AGUDO => {
                for k in 0..BOMBS {
                    let b = self.bombs[k];
                    if b.on == 0 || b.fly > 0 {
                        continue;
                    }
                    let (dx, dy) = (b.x - p.x, b.y - p.y);
                    if dx.abs().max(dy.abs()) > 4 * UNIT {
                        continue;
                    }
                    let d = if dx.abs() + dy.abs() < UNIT / 2 { d }
                        else if dx.abs() >= dy.abs() { if dx > 0 { RIGHT } else { LEFT } }
                        else if dy > 0 { DOWN } else { UP };
                    self.bombs[k].slide = d;
                }
                for j in 0..PLAYERS {
                    let q = self.players[j];
                    if j != i && q.alive == 1 && (q.x - p.x).abs().max((q.y - p.y).abs()) < 2 * UNIT {
                        self.players[j].stun = 36;
                    }
                }
                true
            }
            // Quebra a caixa, arremessa a bomba ou deixa tonto quem estiver na frente.
            VOADORA => {
                if self.tiles[ahead] == CRATE {
                    self.tiles[ahead] = BURNING;
                    self.burn[ahead] = 12;
                } else if let Some(b) = self.bomb_at(ahead) {
                    self.lob(b, d, 4);
                }
                for j in 0..PLAYERS {
                    let q = self.players[j];
                    if j != i && q.alive == 1 && q.invuln == 0 && cell(q.x, q.y) == ahead {
                        self.players[j].stun = 80;
                        self.players[j].dash = 13;
                        self.players[j].dash_dir = d;
                    }
                }
                true
            }
            // Todo mundo por perto perde o rumo.
            REBOLADO => {
                for j in 0..PLAYERS {
                    let q = self.players[j];
                    if j != i && (q.x - p.x).abs().max((q.y - p.y).abs()) < 5 * UNIT {
                        self.players[j].dizzy = 180;
                    }
                }
                true
            }
            PEGADINHA => {
                let slot = self.peels.iter().position(|q| q.on == 0).unwrap_or(0);
                self.peels[slot] = Peel { cell: at as u8, on: 1, owner: i as u8, arm: 1 };
                true
            }
            PAUSA => {
                self.time_stop = 210;
                (self.stop_x, self.stop_y) = mid(at);
                for j in 0..PLAYERS {
                    let q = self.players[j];
                    if j != i && self.frozen(q.x, q.y) {
                        self.players[j].slow = 210;
                    }
                }
                true
            }
            // Tranca a passagem com uma caixa atrás de si.
            JAULA => {
                let behind = next(at, back(d));
                let spot = [behind, ahead].into_iter().find(|&t| self.free_for_bomb(t) && self.items[t] == 0 && self.floor[t] < 6 && !is_edge(t));
                match spot {
                    Some(t) => self.tiles[t] = CRATE,
                    None => return,
                }
                true
            }
            // Fica parado olhando para os lados; quem o pegar nessa hora, pegou.
            PERDIDO => {
                self.players[i].stun = 70;
                self.players[i].lost = 70;
                true
            }
            // Uma bomba de presente no pé de cada um dos outros.
            PRESENTE => {
                let mut gave = false;
                for j in 0..PLAYERS {
                    let q = self.players[j];
                    let c = cell(q.x, q.y);
                    if j == i || q.alive == 0 || self.solid(c) || self.bomb_at(c).is_some() || self.floor[c] >= 10 || is_edge(c) {
                        continue;
                    }
                    let Some(b) = self.bombs.iter_mut().find(|b| b.on == 0) else { break };
                    let (x, y) = mid(c);
                    *b = Bomb { x, y, on: 1, owner: i as u8, range: 2, fuse: FUSE, gift: 1, ..Default::default() };
                    ev.push([EV_BOMB, c as i32, i as i32, 0]);
                    gave = true;
                }
                if !gave {
                    return;
                }
                true
            }
            // Arremessa uma bomba nova por cima de tudo.
            _ => {
                if !self.place(i, ev) {
                    return;
                }
                let b = self.bomb_at(at).unwrap();
                self.lob(b, d, 5);
                true
            }
        };
        if used {
            // Números mais fracos sozinhos voltam mais cedo.
            let wait = match p.star {
                PEGADINHA | JAULA => 270,
                ARREMESSO => 450,
                PERDIDO => 660,
                PRESENTE => 840,
                _ => COOLDOWN,
            };
            self.players[i].cooldown = if p.coffee > 0 { wait / 2 } else { wait };
            ev.push([EV_SHOW, at as i32, i as i32, p.star as i32]);
        }
    }

    // ---- a plateia ----

    /// Quem saiu passeia pela borda e atira tomate em quem ficou.
    fn heckle(&mut self, i: usize, dir: u8, press: u8, ev: &mut Events) {
        let p = &mut self.players[i];
        p.gone = p.gone.saturating_add(1);
        p.cooldown = (p.cooldown - 1).max(0);
        p.walk = 0;
        if self.audience == 0 || p.gone < 60 {
            return;
        }
        let (right, bottom) = ((W as i32 - 1) * UNIT + UNIT / 2, (H as i32 - 1) * UNIT + UNIT / 2);
        if p.gone == 60 {
            // Vai para a beirada mais próxima.
            let gaps = [p.y, right - p.x, bottom - p.y, p.x];
            let side = (0..4).min_by_key(|&k| gaps[k]).unwrap();
            p.x = p.x.clamp(UNIT / 2, right);
            p.y = p.y.clamp(UNIT / 2, bottom);
            match side {
                0 => p.y = UNIT / 2,
                1 => p.x = right,
                2 => p.y = bottom,
                _ => p.x = UNIT / 2,
            }
            p.cooldown = 120;
        }
        let (on_row, on_col) = (p.y == UNIT / 2 || p.y == bottom, p.x == UNIT / 2 || p.x == right);
        let (dx, dy) = DIRS[dir as usize];
        if (dx != 0 && on_row) || (dy != 0 && on_col) {
            p.x = (p.x + dx * 26).clamp(UNIT / 2, right);
            p.y = (p.y + dy * 26).clamp(UNIT / 2, bottom);
            p.walk = 1;
        }
        // Sempre de frente para o palco.
        p.dir = if p.y == UNIT / 2 { DOWN } else if p.y == bottom { UP } else if p.x == UNIT / 2 { RIGHT } else { LEFT };
        if press & BOMB > 0 && p.cooldown == 0 && self.phase == 1 {
            let (x, y) = mid(cell(p.x, p.y));
            let d = p.dir;
            if let Some(t) = self.tomatoes.iter_mut().find(|t| t.on == 0) {
                *t = Tomato { x, y, on: 1, dir: d, owner: i as u8, pad: 0 };
                self.players[i].cooldown = 300;
                ev.push([EV_TOMATO, cell(x, y) as i32, i as i32, 0]);
            }
        }
    }

    fn move_tomatoes(&mut self, ev: &mut Events) {
        for k in 0..TOMATOES {
            if self.tomatoes[k].on == 0 {
                continue;
            }
            let t = &mut self.tomatoes[k];
            let (dx, dy) = DIRS[t.dir as usize];
            t.x += dx * 44;
            t.y += dy * 44;
            let t = *t;
            if t.x < 0 || t.y < 0 || t.x >= W as i32 * UNIT || t.y >= H as i32 * UNIT {
                self.tomatoes[k].on = 0;
                continue;
            }
            let hit = (0..PLAYERS).find(|&j| {
                let q = self.players[j];
                q.alive == 1 && q.invuln == 0 && (q.x - t.x).abs().max((q.y - t.y).abs()) < 130
            });
            if let Some(j) = hit {
                self.tomatoes[k].on = 0;
                self.players[j].slow = 100;
                self.players[j].dizzy = 60;
                ev.push([EV_SPLAT, cell(t.x, t.y) as i32, j as i32, t.owner as i32]);
            }
        }
    }

    // ---- perigos do palco e fim ----

    fn hurt(&mut self, i: usize, by: u8, fatal: bool, ev: &mut Events) {
        let p = &mut self.players[i];
        if p.alive == 0 || (p.invuln > 0 && !fatal) {
            return;
        }
        let at = cell(p.x, p.y) as i32;
        if p.shield > 0 && !fatal {
            p.shield = 0;
            p.invuln = 120;
            ev.push([EV_SHIELD, at, i as i32, 0]);
            return;
        }
        p.alive = 0;
        p.gone = 0;
        p.dash = 0;
        if (by as usize) < PLAYERS && by as usize != i {
            self.players[by as usize].kos += 1;
        }
        ev.push([EV_OUT, at, i as i32, by as i32]);
    }

    fn burn_players(&mut self, ev: &mut Events) {
        for i in 0..PLAYERS {
            let at = cell(self.players[i].x, self.players[i].y);
            if self.players[i].alive == 1 && self.flame[at] > 0 {
                self.hurt(i, self.flame_by[at], false, ev);
            }
        }
    }

    pub fn trap_open(&self) -> bool {
        self.map == maps::ALCAPAO && self.tick % TRAP_CYCLE >= TRAP_OPEN
    }

    fn traps(&mut self, ev: &mut Events) {
        if !self.trap_open() {
            return;
        }
        for i in 0..PLAYERS {
            let p = self.players[i];
            let at = cell(p.x, p.y);
            let (mx, my) = mid(at);
            // Quem só pisou na beirada ainda escapa.
            if p.alive == 1 && self.floor[at] == 6 && self.tiles[at] == FREE && p.ghost == 0 && (p.x - mx).abs().max((p.y - my).abs()) < 80 {
                self.hurt(i, 255, false, ev);
            }
        }
        for b in self.bombs.iter_mut() {
            let at = cell(b.x, b.y);
            if b.on == 1 && b.fly == 0 && self.floor[at] == 6 && self.tiles[at] == FREE {
                b.on = 0;
            }
        }
    }

    fn sudden_death(&mut self, ev: &mut Events) {
        if self.limit == 0 || self.tick < self.limit || self.phase != 1 {
            return;
        }
        if self.tick == self.limit {
            ev.push([EV_LAST, 0, 0, 0]);
        }
        if (self.tick - self.limit) % FALL_EVERY != 0 {
            return;
        }
        while let Some(at) = spiral(self.fallen as usize) {
            self.fallen += 1;
            if self.tiles[at] == WALL || self.tiles[at] == FALLEN {
                continue;
            }
            self.tiles[at] = FALLEN;
            self.burn[at] = 0;
            self.items[at] = 0;
            self.flame[at] = 0;
            ev.push([EV_FALL, at as i32, 0, 0]);
            for b in self.bombs.iter_mut() {
                if b.on == 1 && b.fly == 0 && cell(b.x, b.y) == at {
                    b.on = 0;
                }
            }
            for i in 0..PLAYERS {
                if self.players[i].alive == 1 && cell(self.players[i].x, self.players[i].y) == at {
                    self.hurt(i, 255, true, ev);
                }
            }
            return;
        }
    }

    fn judge(&mut self, ev: &mut Events) {
        if self.phase == 2 {
            self.ending = self.ending.saturating_add(1);
            return;
        }
        let alive = self.players.iter().filter(|p| p.alive == 1).count();
        if alive > 1 {
            self.ending = 0;
            return;
        }
        // Um instante de espera: se o último cair no mesmo fogo, é empate.
        self.ending += 1;
        if self.ending > 45 || alive == 0 {
            self.phase = 2;
            self.ending = 0;
            self.winner = self.players.iter().position(|p| p.alive == 1).map_or(254, |i| i as u8);
            if (self.winner as usize) < PLAYERS {
                self.players[self.winner as usize].invuln = i16::MAX;
            }
            ev.push([EV_END, 0, self.winner as i32, 0]);
        }
    }
}
