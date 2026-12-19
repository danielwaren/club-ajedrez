/**
 * Modelo de ajedrez mínimo para la coreografía: casillas, posición inicial,
 * una partida legal (Siciliana, variante Najdorf) y el cálculo de la pose de
 * cada pieza, capturas incluidas. La legalidad se comprueba con
 * `node scripts/validar-partida.mts`.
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

/**
 * Partida: Siciliana Najdorf, línea clásica con 6.Ae2.
 * 1.e4 c5 2.Cf3 d6 3.d4 cxd4 4.Cxd4 Cf6 5.Cc3 a6 6.Ae2 e5 7.Cb3 Ae7 8.O-O O-O
 * `san` usa la notación española (C caballo, A alfil, T torre, D dama, R rey).
 */
export type Move = { from: string; to: string; san: string; also?: { from: string; to: string } };
export const GAME: Move[] = [
  { from: "e2", to: "e4", san: "e4" },
  { from: "c7", to: "c5", san: "c5" },
  { from: "g1", to: "f3", san: "Cf3" },
  { from: "d7", to: "d6", san: "d6" },
  { from: "d2", to: "d4", san: "d4" },
  { from: "c5", to: "d4", san: "cxd4" },
  { from: "f3", to: "d4", san: "Cxd4" },
  { from: "g8", to: "f6", san: "Cf6" },
  { from: "b1", to: "c3", san: "Cc3" },
  { from: "a7", to: "a6", san: "a6" },
  { from: "f1", to: "e2", san: "Ae2" },
  { from: "e7", to: "e5", san: "e5" },
  { from: "d4", to: "b3", san: "Cb3" },
  { from: "f8", to: "e7", san: "Ae7" },
  { from: "e1", to: "g1", san: "O-O", also: { from: "h1", to: "f1" } },
  { from: "e8", to: "g8", san: "O-O", also: { from: "h8", to: "f8" } },
];

/** Notación completa, para lectores de pantalla y textos. */
export const GAME_TEXT = GAME.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m.san}` : m.san)).join(" ");

export type Segment = {
  index: number;
  from: string;
  to: string;
  kind: "slide" | "knight" | "hop" | "captured";
  /** Solo en capturas: destino fuera del tablero [x, z]. */
  out?: [number, number];
};

/** Altura de la mesa (base del marco) donde se dejan las piezas capturadas. */
export const TABLE_Y = -0.36;

/**
 * Las capturadas se alinean junto al tablero, del lado de quien las capturó y
 * empezando a la altura del centro: el camino de salida es corto.
 */
function captureSpot(side: Side, n: number): [number, number] {
  // Negras capturadas por las blancas: a la derecha de las blancas, en su mitad.
  return side === "b" ? [5.3, 0.9 + n * 0.78] : [-5.3, -0.9 - n * 0.78];
}

/** Para cada pieza, la lista de tramos que recorre durante la partida. */
export const SEGMENTS: Record<string, Segment[]> = (() => {
  const where = new Map<string, string>(); // casilla → id
  PIECES.forEach((p) => where.set(p.home, p.id));
  const out: Record<string, Segment[]> = {};
  PIECES.forEach((p) => (out[p.id] = []));
  const taken = { w: 0, b: 0 };
  const apply = (index: number, from: string, to: string, rookInCastle = false) => {
    const id = where.get(from);
    if (!id) throw new Error(`No hay pieza en ${from}`);
    const piece = PIECES.find((p) => p.id === id)!;
    const victim = where.get(to);
    if (victim) {
      const v = PIECES.find((p) => p.id === victim)!;
      if (v.side === piece.side) throw new Error(`${from}-${to}: captura propia`);
      out[victim].push({ index, from: to, to: "", kind: "captured", out: captureSpot(v.side, taken[v.side]++) });
    }
    const kind: Segment["kind"] = piece.type === "n" ? "knight" : rookInCastle ? "hop" : "slide";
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

/** Ids de las piezas capturadas durante la partida. */
export const CAPTURED = new Set(Object.keys(SEGMENTS).filter((id) => SEGMENTS[id].some((s) => s.kind === "captured")));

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
    if (s.kind === "captured") {
      // Se aparta antes de que llegue el atacante: se eleva con calma y se
      // posa junto al tablero, sobre la mesa.
      const u = easeInOut(clamp01((m - s.index - 0.04) / 0.56));
      if (u <= 0) break;
      const [x0, z0] = sq(s.from);
      const [x1, z1] = s.out!;
      // Primero sube en vertical por encima de las demás piezas; luego viaja y
      // desciende hasta la mesa. Así nunca atraviesa otra pieza.
      const LIFT = 1.15;
      const rise = easeInOut(clamp01(u / 0.3));
      const travel = easeInOut(clamp01((u - 0.3) / 0.7));
      x = x0 + (x1 - x0) * travel;
      z = z0 + (z1 - z0) * travel;
      y = LIFT * rise * (1 - travel) + TABLE_Y * travel + Math.sin(Math.PI * travel) * 0.3;
      break;
    }
    if (m >= s.index + 1) {
      [x, z] = sq(s.to);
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

/** La idea de la Najdorf: 5...a6 quita la casilla b5 a caballos y alfiles blancos. */
export const IDEA_PAWN = "a6";
export const IDEA_SQUARES = ["b5"];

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
