/**
 * Geometría procedural de las piezas (estilo Staunton simplificado).
 * Cuerpos torneados con LatheGeometry, caballo extruido desde una silueta,
 * almenas como sectores anulares. Todo se fusiona en una geometría por tipo
 * para poder dibujar cada tipo y color con una sola InstancedMesh.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PieceType } from "./chess";

type P = [number, number];
export type Detail = "high" | "low";

const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 10): P[] => {
  const pts: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = THREE.MathUtils.degToRad(a0 + ((a1 - a0) * i) / n);
    pts.push([Math.max(0, cx + r * Math.cos(a)), cy + r * Math.sin(a)]);
  }
  return pts;
};

/** Suaviza un tramo con una spline Catmull-Rom. */
const smooth = (pts: P[], n: number): P[] => {
  const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(n).map((v) => [v.x, v.y] as P);
};

/** Peana común: disco biselado + toro de base. `s` escala el radio. */
const base = (r: number): P[] => [
  [0, 0],
  [r, 0],
  [r + 0.015, 0.02],
  [r + 0.015, 0.055],
  [r, 0.072],
  ...arc(r - 0.045, 0.112, 0.048, -50, 90, 8),
];

/** Collarín doble (dos anillos). */
const collar = (y: number, r: number, neck: number): P[] => [
  [r - 0.01, y],
  [r + 0.005, y + 0.015],
  [r + 0.005, y + 0.03],
  [r - 0.012, y + 0.045],
  [neck + 0.02, y + 0.055],
  [r - 0.02, y + 0.065],
  [r - 0.012, y + 0.08],
  [r - 0.03, y + 0.095],
  [neck, y + 0.1],
];

const PROFILES: Record<PieceType, (q: number) => P[]> = {
  p: (q) => [
    ...base(0.3),
    ...smooth([[0.255, 0.16], [0.2, 0.18], [0.145, 0.23], [0.12, 0.3], [0.106, 0.38], [0.1, 0.43]], q),
    [0.16, 0.44],
    [0.178, 0.455],
    [0.178, 0.47],
    [0.16, 0.487],
    [0.09, 0.497],
    ...arc(0, 0.618, 0.135, -60, 90, Math.round(q * 0.8)),
  ],
  r: (q) => [
    ...base(0.33),
    ...smooth([[0.285, 0.16], [0.24, 0.175], [0.212, 0.21], [0.203, 0.3], [0.2, 0.42], [0.206, 0.52], [0.225, 0.58], [0.25, 0.61]], q),
    [0.268, 0.625],
    [0.268, 0.648],
    [0.24, 0.664],
    [0.238, 0.68],
    [0.238, 0.8],
    [0.15, 0.8],
    [0.15, 0.78],
    [0, 0.78],
  ],
  n: () => [
    ...base(0.33),
    [0.25, 0.17],
    [0.222, 0.2],
    [0.216, 0.235],
    [0.232, 0.255],
    [0.232, 0.28],
    [0.2, 0.3],
    [0, 0.3],
  ],
  b: (q) => [
    ...base(0.31),
    ...smooth([[0.265, 0.16], [0.21, 0.18], [0.16, 0.23], [0.13, 0.31], [0.112, 0.41], [0.1, 0.5], [0.098, 0.54]], q),
    ...collar(0.545, 0.185, 0.09),
    ...smooth([[0.09, 0.65], [0.13, 0.7], [0.158, 0.76], [0.163, 0.82], [0.15, 0.88], [0.12, 0.935], [0.075, 0.98], [0.032, 1.005]], q),
    ...arc(0, 1.048, 0.045, -60, 90, 8),
  ],
  q: (q) => [
    ...base(0.345),
    ...smooth([[0.3, 0.165], [0.245, 0.19], [0.19, 0.245], [0.15, 0.34], [0.127, 0.46], [0.117, 0.58], [0.117, 0.66]], q),
    ...collar(0.675, 0.22, 0.12),
    ...smooth([[0.12, 0.78], [0.138, 0.86], [0.172, 0.95], [0.204, 1.02], [0.218, 1.045]], q),
    [0.2, 1.058],
    [0.15, 1.05],
    ...smooth([[0.135, 1.06], [0.11, 1.12], [0.07, 1.16], [0.03, 1.178]], Math.round(q * 0.5)),
    ...arc(0, 1.232, 0.05, -60, 90, 8),
  ],
  /* Rey Staunton: peana con plinto, caveto, toro y junquillo; fuste en
     cimacio; collarín con toro y perla; copa acampanada con labio y cúpula
     rematada en una bola que sostiene la cruz. */
  k: (q) => [
    [0, 0],
    [0.36, 0],
    [0.371, 0.01],
    [0.373, 0.046],
    [0.362, 0.06],
    ...smooth([[0.352, 0.066], [0.335, 0.075], [0.326, 0.088]], 4),
    ...arc(0.3, 0.115, 0.034, -60, 90, 10),
    [0.287, 0.152],
    ...arc(0.272, 0.168, 0.017, -90, 90, 8),
    [0.25, 0.188],
    ...smooth([[0.238, 0.196], [0.21, 0.218], [0.186, 0.25], [0.168, 0.3], [0.152, 0.38], [0.14, 0.47], [0.132, 0.56], [0.129, 0.64], [0.132, 0.7]], q * 2),
    [0.16, 0.712],
    ...arc(0.212, 0.742, 0.024, -90, 90, 10),
    [0.188, 0.768],
    ...arc(0.196, 0.786, 0.014, -90, 90, 8),
    [0.15, 0.8],
    ...smooth([[0.137, 0.815], [0.137, 0.86], [0.146, 0.92], [0.165, 0.98], [0.19, 1.035], [0.213, 1.078], [0.228, 1.098]], q * 2),
    [0.238, 1.104],
    [0.24, 1.124],
    [0.226, 1.134],
    [0.196, 1.138],
    ...smooth([[0.176, 1.146], [0.152, 1.165], [0.12, 1.188], [0.08, 1.204], [0.042, 1.212]], q),
    [0.034, 1.222],
    ...arc(0, 1.254, 0.04, -40, 90, 10),
  ],
};

/** Altura total de cada tipo, útil para cámaras y luces. */
export const PIECE_HEIGHT: Record<PieceType, number> = {
  p: 0.753,
  r: 0.9,
  n: 0.98,
  b: 1.093,
  q: 1.282,
  k: 1.47,
};

const clean = (g: THREE.BufferGeometry) => {
  const ng = g.index ? g.toNonIndexed() : g;
  for (const key of Object.keys(ng.attributes)) {
    if (!["position", "normal", "uv"].includes(key)) ng.deleteAttribute(key);
  }
  if (!ng.attributes.normal) ng.computeVertexNormals();
  return ng;
};

const lathe = (pts: P[], segments: number) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    segments,
  );

const ring = (y: number, r: number, tube: number, seg: number) => {
  const t = new THREE.TorusGeometry(r, tube, 8, seg);
  t.rotateX(Math.PI / 2);
  t.translate(0, y, 0);
  return t;
};

/** Almenas de la torre: sectores anulares extruidos. */
const merlons = (detail: Detail) => {
  const list: THREE.BufferGeometry[] = [];
  const n = 6;
  const rIn = 0.15;
  const rOut = 0.238;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2) / n - 0.36;
    const s = new THREE.Shape();
    s.absarc(0, 0, rOut, a0, a1, false);
    s.absarc(0, 0, rIn, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.085,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: detail === "high" ? 2 : 1,
      curveSegments: detail === "high" ? 8 : 4,
    });
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.8, 0);
    list.push(g);
  }
  return list;
};

/** Cabeza del caballo: silueta extruida con bisel. Mira hacia +X. */
const knightHead = (detail: Detail) => {
  const s = new THREE.Shape();
  s.moveTo(-0.19, 0.28);
  s.lineTo(0.17, 0.28);
  s.quadraticCurveTo(0.215, 0.37, 0.13, 0.45);
  s.quadraticCurveTo(0.1, 0.49, 0.14, 0.51);
  s.bezierCurveTo(0.2, 0.52, 0.255, 0.53, 0.285, 0.57);
  s.quadraticCurveTo(0.315, 0.61, 0.28, 0.655);
  s.bezierCurveTo(0.21, 0.72, 0.13, 0.8, 0.075, 0.86);
  s.lineTo(0.06, 0.965);
  s.lineTo(0.0, 0.9);
  s.lineTo(-0.035, 0.955);
  s.lineTo(-0.07, 0.875);
  s.bezierCurveTo(-0.14, 0.84, -0.2, 0.76, -0.21, 0.63);
  s.bezierCurveTo(-0.225, 0.5, -0.255, 0.38, -0.19, 0.28);
  const depth = 0.15;
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.032,
    bevelSegments: detail === "high" ? 4 : 2,
    curveSegments: detail === "high" ? 18 : 8,
  });
  g.translate(0, 0, -depth / 2);
  return g;
};

/** Crestería de la dama: pequeñas esferas en el borde de la corona. */
const queenCrown = (detail: Detail) => {
  const list: THREE.BufferGeometry[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const g = new THREE.SphereGeometry(0.032, detail === "high" ? 12 : 6, detail === "high" ? 8 : 4);
    g.translate(Math.cos(a) * 0.2, 1.07, Math.sin(a) * 0.2);
    list.push(g);
  }
  return list;
};

/** Cruz patada (brazos que se ensanchan hacia los extremos), biselada. */
const kingCross = (detail: Detail) => {
  const n = 0.016;
  const c = new THREE.Shape();
  c.moveTo(0.034, -0.12);
  c.quadraticCurveTo(n, -0.05, n, -n);
  c.quadraticCurveTo(0.05, -n, 0.08, -0.034);
  c.lineTo(0.08, 0.034);
  c.quadraticCurveTo(0.05, n, n, n);
  c.quadraticCurveTo(n, 0.045, 0.03, 0.07);
  c.lineTo(-0.03, 0.07);
  c.quadraticCurveTo(-n, 0.045, -n, n);
  c.quadraticCurveTo(-0.05, n, -0.08, 0.034);
  c.lineTo(-0.08, -0.034);
  c.quadraticCurveTo(-0.05, -n, -n, -n);
  c.quadraticCurveTo(-n, -0.05, -0.034, -0.12);
  c.closePath();
  const depth = 0.044;
  const g = new THREE.ExtrudeGeometry(c, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.008,
    bevelSegments: detail === "high" ? 4 : 2,
    curveSegments: detail === "high" ? 12 : 5,
  });
  g.translate(0, 1.4, -depth / 2);
  return g;
};

export type PieceGeometry = { body: THREE.BufferGeometry; accent: THREE.BufferGeometry | null };

export function buildPieceGeometries(detail: Detail): Record<PieceType, PieceGeometry> {
  const seg = detail === "high" ? 64 : 28;
  const q = detail === "high" ? 14 : 6;
  const ringSeg = detail === "high" ? 48 : 20;
  const merge = (list: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(list.map(clean), false);
    if (!g) throw new Error("No se pudo fusionar la geometría");
    g.computeBoundingSphere();
    return g;
  };

  return {
    p: { body: merge([lathe(PROFILES.p(q), seg)]), accent: null },
    r: {
      body: merge([lathe(PROFILES.r(q), seg), ...merlons(detail)]),
      accent: merge([ring(0.637, 0.268, 0.011, ringSeg)]),
    },
    n: {
      body: merge([lathe(PROFILES.n(q), seg), knightHead(detail)]),
      accent: merge([ring(0.267, 0.233, 0.011, ringSeg)]),
    },
    b: {
      body: merge([lathe(PROFILES.b(q), seg)]),
      accent: merge([ring(0.567, 0.19, 0.01, ringSeg), new THREE.SphereGeometry(0.02, 10, 8).translate(0, 1.1, 0)]),
    },
    q: {
      body: merge([lathe(PROFILES.q(q), seg), ...queenCrown(detail)]),
      accent: merge([ring(0.697, 0.225, 0.011, ringSeg), ring(1.045, 0.214, 0.012, ringSeg)]),
    },
    k: {
      // El rey lleva el doble de segmentos: es el protagonista y se ve de cerca.
      body: merge([lathe(PROFILES.k(q), seg * 2), kingCross(detail)]),
      accent: merge([ring(0.786, 0.207, 0.007, ringSeg * 2), ring(1.114, 0.241, 0.0075, ringSeg * 2)]),
    },
  };
}
