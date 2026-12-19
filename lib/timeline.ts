/**
 * Fuente única de verdad para la duración de la historia.
 * Todas las unidades están en "vh de scroll" medidos desde el inicio de la historia.
 * La altura de cada <section> y la línea de tiempo GSAP se derivan de aquí,
 * de modo que el texto y la escena 3D siempre quedan sincronizados.
 */

export type ChapterKey = "origen" | "tablero" | "movimiento" | "comunidad" | "final";

export const CHAPTERS: Record<ChapterKey, { start: number; len: number }> = {
  origen: { start: 0, len: 200 },
  tablero: { start: 200, len: 220 },
  movimiento: { start: 420, len: 620 },
  comunidad: { start: 1040, len: 300 },
  final: { start: 1340, len: 200 },
};

export const CHAPTER_ORDER: ChapterKey[] = ["origen", "tablero", "movimiento", "comunidad", "final"];

/** Longitud total de la historia (vh) y recorrido real de scroll (vh). */
export const STORY_LEN = 1540;
export const SCROLL_LEN = STORY_LEN - 100;

/** Ventanas en las que cada bloque de texto está visible. */
/* Cada ventana termina antes de que su bloque fijo se suelte
   (inicio + duración − 100 vh): el texto se desvanece en su sitio en vez de
   subir pegado a la escena. */
export const TEXT_WINDOWS = {
  origen: [-Infinity, 55],
  tablero: [205, 312],
  movimientoIntro: [425, 485],
  comunidad: [1060, 1232],
  final: [1335, 1438],
} as const;

/**
 * Capítulo III, pensado para una escuela: cada media jugada tiene su propio
 * tramo de scroll y el relato se detiene tras cada jugada completa (y tras la
 * recaptura 4.Cxd4), con la posición quieta y la notación al día.
 */
export const MOVE_START = 480;
export const MOVE_STEP = 27;
export const MOVE_LEN = 22;
/** Tramo [inicio, fin] (vh) de la media jugada `k` (0 = 1.e4). */
export const moveSpan = (k: number): [number, number] => [MOVE_START + MOVE_STEP * k, MOVE_START + MOVE_STEP * k + MOVE_LEN];
/** Pausas: número de medias jugadas ya hechas al detenerse. */
export const MOVE_PAUSES = [2, 4, 6, 7, 8, 10, 12, 14, 16];
const pauseAt = (done: number) => moveSpan(done - 1)[1] + 2;

/** Comentarios del capítulo III: rango de medias jugadas y ventana de texto. */
const BEAT_MOVES: Array<[number, number]> = [
  [0, 4],
  [4, 7],
  [7, 10],
  [10, 14],
  [14, 16],
];
export const BEATS = BEAT_MOVES.map(([m0, m1], i) => ({
  moves: [m0, m1] as const,
  // Visible desde que empieza su primera jugada hasta justo antes del comentario siguiente.
  text: [i === 0 ? 486 : moveSpan(m0)[0] - 1, i === BEAT_MOVES.length - 1 ? 932 : moveSpan(m1)[0] - 1] as const,
}));

/** Cuadros clave de la cámara: [posición vh, posición cámara, objetivo]. */
export const CAMERA_KEYS: Array<[number, [number, number, number], [number, number, number]]> = [
  [0, [0, 2.2, 4.8], [0, 2.0, 0]],
  [190, [0, 6.2, 12.5], [0, 0.8, 0]],
  [360, [7.6, 5.4, 10.8], [0, 0.1, 0.4]],
  [470, [6.8, 5.4, 10.4], [0.4, 0, 0.6]],
  [580, [6.2, 4.4, 8.8], [1.2, 0, 1]],
  [680, [-6.4, 4.8, 8.6], [-1, 0, 0]],
  [790, [8, 4.2, 7.8], [1.8, 0.1, 2]],
  [870, [-6.8, 8.8, 9], [-0.4, 0, -0.2]],
  [935, [5.8, 2.5, 8.4], [2.4, 0.5, 3.2]],
  [1060, [0, 8.2, 14], [0, 0, 0]],
  [1240, [-10, 6.2, 10], [0, 0.3, 0]],
  [1300, [-2, 5, 11], [0, 0.5, 0]],
  [1430, [0, 2.1, 5.6], [0, 0.55, 0]],
];

/**
 * Paradas del scroll: cada gesto (rueda, toque, tecla) lleva a la siguiente.
 * Cada una cae donde su texto está visible y su animación ya terminó, así la
 * transición se ve entera y el texto se puede leer con calma.
 */
export const STOPS = [0, 300, 455, ...MOVE_PAUSES.map(pauseAt), 1226, 1432];
export const CHAPTER_STOP: Record<ChapterKey, number> = {
  origen: 0,
  tablero: 300,
  movimiento: 455,
  comunidad: 1226,
  final: 1432,
};

/** Posiciones en las que el modo de movimiento reducido "se detiene" (composiciones fijas). */
export const STILLS = [0, 290, 470, ...MOVE_PAUSES.map(pauseAt), 1200, 1420];

export const vhToPx = (vh: number) => (vh * (typeof window === "undefined" ? 900 : window.innerHeight)) / 100;
