/**
 * Modelo de ajedrez mínimo para la coreografía: casillas, posición inicial,
 * una partida legal (Giuoco Piano) y el cálculo de la pose de cada pieza.
 */

export type PieceType = "p" | "r" | "n" | "b" | "q" | "k";
export type Side = "w" | "b";

export type Piece = { id: string; type: PieceType; side: Side; home: string };

export const FILES = "abcdefgh";

/** a1 → x = -3.5, z = 3.5 (blancas cerca de la cámara inicial). */
export function sq(square: string): [number, number] {
  const f = FILES.indexOf(square[0]);
  const r = Number(square[1]) - 1;
  return [f - 3.5, 3.5 - r];
}

const BACK: PieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];

export const PIECES: Piece[] = (() => {
  const list: Piece[] = [];
  for (let i = 0; i < 8; i++) {
    const f = FILES[i];
    list.push({ id: `w${BACK[i]}${f}`, type: BACK[i], side: "w", home: `${f}1` });
    list.push({ id: `wp${f}`, type: "p", side: "w", home: `${f}2` });
    list.push({ id: `bp${f}`, type: "p", side: "b", home: `${f}7` });
    list.push({ id: `b${BACK[i]}${f}`, type: BACK[i], side: "b", home: `${f}8` });
  }
  return list;
})();

export const HERO_ID = "wke";

/** Partida: 1.e4 e5 2.Cf3 Cc6 3.Ac4 Ac5 4.O-O Cf6 5.Te1 O-O 6.c3 d6 7.Db3 */
type Move = { from: string; to: string; also?: { from: string; to: string } };
export const GAME: Move[] = [
  { from: "e2", to: "e4" },
  { from: "e7", to: "e5" },
  { from: "g1", to: "f3" },
  { from: "b8", to: "c6" },
  { from: "f1", to: "c4" },
  { from: "f8", to: "c5" },
  { from: "e1", to: "g1", also: { from: "h1", to: "f1" } },
  { from: "g8", to: "f6" },
  { from: "f1", to: "e1" },
  { from: "e8", to: "g8", also: { from: "h8", to: "f8" } },
  { from: "c2", to: "c3" },
  { from: "d7", to: "d6" },
  { from: "d1", to: "b3" },
];

export type Segment = { index: number; from: string; to: string; kind: "slide" | "knight" | "hop" | "spin" };

/** Para cada pieza, la lista de tramos que recorre durante la partida. */
export const SEGMENTS: Record<string, Segment[]> = (() => {
  const where = new Map<string, string>(); // casilla → id
  PIECES.forEach((p) => where.set(p.home, p.id));
  const out: Record<string, Segment[]> = {};
  PIECES.forEach((p) => (out[p.id] = []));
  const apply = (index: number, from: string, to: string, rookInCastle = false) => {
    const id = where.get(from);
    if (!id) throw new Error(`No hay pieza en ${from}`);
    const piece = PIECES.find((p) => p.id === id)!;
    const kind: Segment["kind"] =
      piece.type === "n" ? "knight" : rookInCastle ? "hop" : piece.type === "q" ? "spin" : "slide";
    out[id].push({ index, from, to, kind });
    where.delete(from);
    where.set(to, id);
  };
  GAME.forEach((m, i) => {
    apply(i, m.from, m.to);
    if (m.also) apply(i, m.also.from, m.also.to, true);
  });
  return out;
})();

/** Casilla final de cada pieza al terminar la partida. */
export const FINAL_SQUARE: Record<string, string> = Object.fromEntries(
  PIECES.map((p) => {
    const segs = SEGMENTS[p.id];
    return [p.id, segs.length ? segs[segs.length - 1].to : p.home];
  }),
);

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

export type Pose = { x: number; y: number; z: number; rotY: number };

/** Pose de una pieza sobre el tablero para un avance de partida `m`. */
export function gamePose(id: string, home: string, m: number, out: Pose): Pose {
  let [x, z] = sq(home);
  let y = 0;
  let rotY = 0;
  for (const s of SEGMENTS[id]) {
    if (m >= s.index + 1) {
      [x, z] = sq(s.to);
      if (s.kind === "spin") rotY += Math.PI * 2;
      continue;
    }
    if (m > s.index) {
      const t = easeInOut(clamp01((m - s.index) / 0.92));
      const [x0, z0] = sq(s.from);
      const [x1, z1] = sq(s.to);
      if (s.kind === "knight") {
        // Recorre literalmente la L: primero el tramo largo, luego el corto.
        const longX = Math.abs(x1 - x0) === 2;
        const mx = longX ? x1 : x0;
        const mz = longX ? z0 : z1;
        const k = 2 / 3;
        if (t < k) {
          const u = t / k;
          x = x0 + (mx - x0) * u;
          z = z0 + (mz - z0) * u;
        } else {
          const u = (t - k) / (1 - k);
          x = mx + (x1 - mx) * u;
          z = mz + (z1 - mz) * u;
        }
        y = Math.sin(Math.PI * t) * 0.7;
      } else {
        x = x0 + (x1 - x0) * t;
        z = z0 + (z1 - z0) * t;
        const dist = Math.hypot(x1 - x0, z1 - z0);
        y = Math.sin(Math.PI * t) * (s.kind === "hop" ? 0.65 : 0.05 + dist * 0.03);
        if (s.kind === "spin") rotY += Math.PI * 2 * t;
      }
    }
    break;
  }
  out.x = x;
  out.y = y;
  out.z = z;
  out.rotY = rotY;
  return out;
}

/** Casillas que se iluminan durante cada jugada. */
export function knightPath(from: string, to: string): string[] {
  const f0 = FILES.indexOf(from[0]);
  const r0 = Number(from[1]);
  const f1 = FILES.indexOf(to[0]);
  const r1 = Number(to[1]);
  const path: string[] = [];
  if (Math.abs(f1 - f0) === 2) {
    const s = Math.sign(f1 - f0);
    path.push(`${FILES[f0 + s]}${r0}`, `${FILES[f1]}${r0}`);
  } else {
    const s = Math.sign(r1 - r0);
    path.push(`${from[0]}${r0 + s}`, `${from[0]}${r1}`);
  }
  return path;
}

export function linePath(from: string, to: string): string[] {
  const f0 = FILES.indexOf(from[0]);
  const r0 = Number(from[1]);
  const f1 = FILES.indexOf(to[0]);
  const r1 = Number(to[1]);
  const sf = Math.sign(f1 - f0);
  const sr = Math.sign(r1 - r0);
  const path: string[] = [];
  let f = f0 + sf;
  let r = r0 + sr;
  while (f !== f1 || r !== r1) {
    path.push(`${FILES[f]}${r}`);
    f += sf;
    r += sr;
  }
  return path;
}

/** Alcance real de la dama en b3 tras 7.Db3 y la batería hacia f7. */
export const QUEEN_REACH = ["a4", "a3", "c2", "d1", "b4", "b5", "b6", "b7"];
export const BATTERY = ["c4", "d5", "e6", "f7"];

/** Orden del círculo de la comunidad: blancas y negras alternadas. */
export const RING_ORDER: string[] = (() => {
  const w = PIECES.filter((p) => p.side === "w" && p.id !== HERO_ID).map((p) => p.id);
  const b = PIECES.filter((p) => p.side === "b").map((p) => p.id);
  const out: string[] = [];
  for (let i = 0; i < Math.max(w.length, b.length); i++) {
    if (b[i]) out.push(b[i]);
    if (w[i]) out.push(w[i]);
  }
  return out;
})();
