/**
 * Comprueba que la partida de lib/chess.ts sea legal, jugada a jugada:
 * geometría de cada pieza, camino libre, capturas solo de piezas rivales,
 * reglas del peón, condiciones del enroque (rey y torre sin mover, casillas
 * libres, sin pasar por jaque) y que nadie deje a su rey en jaque.
 * También verifica que la notación `san` corresponda a la jugada.
 *
 *   node scripts/validar-partida.mts
 */
import { GAME, PIECES, type PieceType, type Side } from "../lib/chess.ts";

type Cell = { type: PieceType; side: Side; moved: boolean } | null;
const FILES = "abcdefgh";
const idx = (s: string) => [FILES.indexOf(s[0]), Number(s[1]) - 1] as const;
const name = (f: number, r: number) => `${FILES[f]}${r + 1}`;

const board: Cell[][] = Array.from({ length: 8 }, () => Array<Cell>(8).fill(null));
for (const p of PIECES) {
  const [f, r] = idx(p.home);
  board[f][r] = { type: p.type, side: p.side, moved: false };
}
const at = (f: number, r: number) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? board[f][r] : null);

function pathClear(f0: number, r0: number, f1: number, r1: number) {
  const df = Math.sign(f1 - f0);
  const dr = Math.sign(r1 - r0);
  let f = f0 + df;
  let r = r0 + dr;
  while (f !== f1 || r !== r1) {
    if (at(f, r)) return false;
    f += df;
    r += dr;
  }
  return true;
}

/** ¿La pieza en (f0,r0) ataca (f1,r1)? (geometría + camino, sin legalidad del rey). */
function attacks(f0: number, r0: number, f1: number, r1: number): boolean {
  const p = at(f0, r0);
  if (!p) return false;
  const df = f1 - f0;
  const dr = r1 - r0;
  const adf = Math.abs(df);
  const adr = Math.abs(dr);
  switch (p.type) {
    case "p":
      return adf === 1 && dr === (p.side === "w" ? 1 : -1);
    case "n":
      return (adf === 1 && adr === 2) || (adf === 2 && adr === 1);
    case "b":
      return adf === adr && adf > 0 && pathClear(f0, r0, f1, r1);
    case "r":
      return (df === 0) !== (dr === 0) && pathClear(f0, r0, f1, r1);
    case "q":
      return ((adf === adr && adf > 0) || ((df === 0) !== (dr === 0))) && pathClear(f0, r0, f1, r1);
    case "k":
      return Math.max(adf, adr) === 1;
  }
}

function attacked(f: number, r: number, by: Side) {
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if (at(a, b)?.side === by && attacks(a, b, f, r)) return true;
  return false;
}

function kingSquare(side: Side) {
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) if (at(f, r)?.type === "k" && at(f, r)?.side === side) return [f, r] as const;
  throw new Error(`Sin rey ${side}`);
}

const LETTER: Record<PieceType, string> = { k: "R", q: "D", r: "T", b: "A", n: "C", p: "" };
let errors = 0;
const fail = (i: number, msg: string) => {
  errors++;
  console.error(`✗ ${i % 2 === 0 ? `${i / 2 + 1}.` : `${Math.floor(i / 2) + 1}...`}${GAME[i].san}: ${msg}`);
};

GAME.forEach((m, i) => {
  const side: Side = i % 2 === 0 ? "w" : "b";
  const enemy: Side = side === "w" ? "b" : "w";
  const [f0, r0] = idx(m.from);
  const [f1, r1] = idx(m.to);
  const p = at(f0, r0);
  if (!p) return fail(i, `no hay pieza en ${m.from}`);
  if (p.side !== side) return fail(i, `mueve una pieza del rival (${m.from})`);
  const target = at(f1, r1);
  if (target?.side === side) return fail(i, `captura una pieza propia en ${m.to}`);

  let castle = false;
  if (p.type === "p") {
    const dir = side === "w" ? 1 : -1;
    const df = f1 - f0;
    const dr = r1 - r0;
    const ok =
      (df === 0 && dr === dir && !target) ||
      (df === 0 && dr === 2 * dir && !target && !at(f0, r0 + dir) && r0 === (side === "w" ? 1 : 6)) ||
      (Math.abs(df) === 1 && dr === dir && !!target);
    if (!ok) return fail(i, "movimiento de peón ilegal");
  } else if (p.type === "k" && Math.abs(f1 - f0) === 2) {
    castle = true;
    const rookFrom = f1 > f0 ? 7 : 0;
    const rook = at(rookFrom, r0);
    if (p.moved || !rook || rook.type !== "r" || rook.moved) return fail(i, "enroque sin derecho");
    if (!pathClear(f0, r0, rookFrom, r0)) return fail(i, "enroque con casillas ocupadas");
    const step = Math.sign(f1 - f0);
    for (const f of [f0, f0 + step, f1]) if (attacked(f, r0, enemy)) return fail(i, `enroque por casilla atacada (${name(f, r0)})`);
    const rookTo = f0 + step;
    if (!m.also || m.also.from !== name(rookFrom, r0) || m.also.to !== name(rookTo, r0)) return fail(i, "la torre del enroque no se mueve bien");
    if (m.san !== (f1 > f0 ? "O-O" : "O-O-O")) fail(i, "notación del enroque incorrecta");
  } else if (!attacks(f0, r0, f1, r1)) {
    return fail(i, `la pieza (${p.type}) no puede ir de ${m.from} a ${m.to}`);
  }
  if (!castle && m.also) return fail(i, "movimiento doble que no es enroque");

  // Notación: letra de pieza, "x" en capturas y casilla de destino.
  if (!castle) {
    const expected = p.type === "p" ? (target ? `${m.from[0]}x${m.to}` : m.to) : `${LETTER[p.type]}${target ? "x" : ""}${m.to}`;
    if (m.san.replace(/[+#]/g, "") !== expected) fail(i, `notación esperada ${expected}`);
  }

  // Aplica la jugada y comprueba que el propio rey no quede en jaque.
  board[f1][r1] = { ...p, moved: true };
  board[f0][r0] = null;
  if (castle && m.also) {
    const [rf0, rr0] = idx(m.also.from);
    const [rf1, rr1] = idx(m.also.to);
    board[rf1][rr1] = { ...board[rf0][rr0]!, moved: true };
    board[rf0][rr0] = null;
  }
  const [kf, kr] = kingSquare(side);
  if (attacked(kf, kr, enemy)) fail(i, "deja a su rey en jaque");
  const [ef, er] = kingSquare(enemy);
  const check = attacked(ef, er, side);
  if (check !== m.san.endsWith("+") && !m.san.endsWith("#")) fail(i, check ? "da jaque y falta '+'" : "marca '+' sin jaque");
});

if (errors) {
  console.error(`\n${errors} error(es): la partida no es legal.`);
  process.exit(1);
}
console.log(`✓ ${GAME.length} jugadas legales: ${GAME.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m.san}` : m.san)).join(" ")}`);
