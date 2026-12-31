//! Os palcos. Cada um tem um desenho e uma função própria no chão.

use crate::game::{Floor, Rng, Tile, CELLS, H, W};

pub const MAPS: usize = 6;
/// Onde cada um dos cinco começa: quatro cantos e o centro.
pub const SPAWNS: [(i32, i32); 5] = [(1, 1), (15, 11), (15, 1), (1, 11), (8, 6)];

pub const ANFITEATRO: u8 = 0;
pub const ESTEIRA: u8 = 1;
pub const DISCO: u8 = 2;
pub const GELO: u8 = 3;
pub const ALCAPAO: u8 = 4;
pub const INFINITO: u8 = 5;

/// `#` parede, `.` chão sem caixa, espaço é chão que pode ter caixa, `<>^v` esteira, `*` gelo,
/// `A` a `D` portais aos pares, `O` alçapão.
const LAYOUT: [[&str; H]; MAPS] = [
    // Anfiteatro: as paredes fazem arcos de arquibancada em volta do centro.
    [
        "#################",
        "#               #",
        "# ## # # # # ## #",
        "#  #   # #   #  #",
        "## # ##   ## # ##",
        "#  #         #  #",
        "#  #  #   #  #  #",
        "#  #         #  #",
        "## # ##   ## # ##",
        "#  #   # #   #  #",
        "# ## # # # # ## #",
        "#               #",
        "#################",
    ],
    // Passarela: um circuito de esteira que carrega gente e bomba.
    [
        "#################",
        "#               #",
        "# # ## # # ## # #",
        "#  >>>>>>>>>>v  #",
        "# #^ # # # # v# #",
        "#  ^ #     # v  #",
        "#  ^         v  #",
        "#  ^ #     # v  #",
        "# #^ # # # # v# #",
        "#  ^<<<<<<<<<<  #",
        "# # ## # # ## # #",
        "#               #",
        "#################",
    ],
    // Pista de dança: portais aos pares, e o fogo também passa por eles.
    [
        "#################",
        "#    #     #    #",
        "# ##   # #   ## #",
        "#   A #   # B   #",
        "# # #   #   # # #",
        "#   # #   # #   #",
        "## # C     D # ##",
        "#   # #   # #   #",
        "# # #   #   # # #",
        "#   B #   # A   #",
        "# ##   # #   ## #",
        "#    #     #    #",
        "#################",
    ],
    // Rinque: no gelo ninguém para onde quer.
    [
        "#################",
        "#               #",
        "#  #  #   #  #  #",
        "# #  *******  # #",
        "#   **#***#**   #",
        "# #***** *****# #",
        "#  **#*   *#**  #",
        "# #***** *****# #",
        "#   **#***#**   #",
        "# #  *******  # #",
        "#  #  #   #  #  #",
        "#               #",
        "#################",
    ],
    // Alçapão: o chão do palco abre de tempos em tempos.
    [
        "#################",
        "#               #",
        "# # ### # ### # #",
        "#   O       O   #",
        "### # # O # # ###",
        "#  O  #   #  O  #",
        "#  # O     O #  #",
        "#  O  #   #  O  #",
        "### # # O # # ###",
        "#   O       O   #",
        "# # ### # ### # #",
        "#               #",
        "#################",
    ],
    // Turnê sem fim: as bordas têm saídas que dão do outro lado.
    [
        "#### ####### ####",
        "#      # #      #",
        "# ##  #   #  ## #",
        "   # #     # #   ",
        "# #    # #    # #",
        "#   ##     ##   #",
        "# #   #   #   # #",
        "#   ##     ##   #",
        "# #    # #    # #",
        "   # #     # #   ",
        "# ##  #   #  ## #",
        "#      # #      #",
        "#### ####### ####",
    ],
];

/// Monta as paredes, o chão e as caixas do palco. Os arredores de quem começa ficam livres.
pub fn build(map: u8, rng: &mut Rng, tiles: &mut [Tile; CELLS], floor: &mut [Floor; CELLS]) {
    let rows = &LAYOUT[map as usize % MAPS];
    for y in 0..H {
        let row = rows[y].as_bytes();
        for x in 0..W {
            let i = y * W + x;
            let edge = x == 0 || y == 0 || x == W - 1 || y == H - 1;
            let c = row[x];
            tiles[i] = if c == b'#' { crate::game::WALL } else { crate::game::FREE };
            floor[i] = match c {
                b'^' => 1,
                b'>' => 2,
                b'v' => 3,
                b'<' => 4,
                b'*' => 5,
                b'O' => 6,
                b'A'..=b'D' => 10 + c - b'A',
                _ => 0,
            };
            let near = SPAWNS.iter().any(|&(sx, sy)| (sx - x as i32).abs() + (sy - y as i32).abs() <= 2);
            if c != b'#' && !edge && !near && floor[i] < 6 {
                let odds = if floor[i] == 5 { 45 } else if floor[i] > 0 { 35 } else { 78 };
                if rng.below(100) < odds {
                    tiles[i] = crate::game::CRATE;
                }
            }
        }
    }
}

/// O portal irmão: o outro com a mesma letra ou, nos que só aparecem uma vez, `C` com `D`.
pub fn partner(floor: &[Floor; CELLS], at: usize) -> Option<usize> {
    let f = floor[at];
    if f < 10 {
        return None;
    }
    (0..CELLS)
        .find(|&i| i != at && floor[i] == f)
        .or_else(|| (0..CELLS).find(|&i| i != at && f >= 12 && floor[i] == 12 + 13 - f))
}
