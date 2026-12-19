/**
 * Estado mutable compartido entre GSAP (que escribe, sincronizado con el scroll)
 * y React Three Fiber (que lee en cada fotograma). Evita re-renders de React.
 */

export const sceneState = {
  /** Fundido de entrada al cargar (0 → 1, por tiempo, no por scroll). */
  intro: 0,
  /** El rey se materializa de abajo arriba al cargar (0 → 1, por tiempo). */
  kingBuild: 0,
  /** Momento (reloj de la escena) en que el rey se posó en e1: onda en el tablero. */
  kingLandedAt: -10,
  cam: { x: 0, y: 2.2, z: 4.8 },
  target: { x: 0, y: 2.0, z: 0 },
  /** Aparición del tablero desde la oscuridad. */
  reveal: 0,
  /** Las piezas caen a sus casillas. */
  assemble: 0,
  /** El rey baja de su suspensión a e1. */
  kingDescend: 0,
  /** Avance de la partida, en medias jugadas (0 → 13). */
  moves: 0,
  /** Brillo de la idea de la Najdorf (a6 controla b5). */
  ideaGlow: 0,
  /** Foco narrativo sobre el rey (capítulo III). */
  kingFocus: 0,
  /** Las piezas forman el círculo alrededor del tablero. */
  gather: 0,
  /** Luz cálida de la comunidad. */
  warm: 0,
  /** Final: tablero iluminado y cámara junto al rey. */
  finale: 0,
  /** Desplazamiento de lente horizontal (fracción del ancho): deja aire al texto. */
  shift: 0,
  /** El ejército aparece tras el rey al cargar (0 → 1, por tiempo). */
  army: 0,
  /** Salida del cuadro inicial con el scroll (0 → 1 en los primeros ~90 vh). */
  heroOut: 0,
  /** Hueco libre para el rey en el capítulo I, en fracciones del alto: entre el
      encabezado (top) y el bloque de texto (bottom). Lo mide StoryDirector. */
  heroFrame: { top: 0.12, bottom: 0.55 },
  /** Puntero normalizado (-1 a 1). */
  pointer: { x: 0, y: 0 },
  /** Preferencia de movimiento reducido. */
  reducedMotion: false,
};

export type SceneState = typeof sceneState;

type Listener = (visible: boolean) => void;
const listeners = new Set<Listener>();
let visible = true;

/** Avisa al canvas si la historia está en pantalla, para pausar el render. */
export function setStoryVisible(v: boolean) {
  if (v === visible) return;
  visible = v;
  listeners.forEach((l) => l(v));
}
export function onStoryVisible(l: Listener) {
  listeners.add(l);
  l(visible);
  return () => listeners.delete(l);
}

if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __scene: SceneState }).__scene = sceneState;
}
