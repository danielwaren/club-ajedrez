import type { StaticImageData } from "next/image";
import sala from "@/assets/laminas/sala.jpg";
import estructura from "@/assets/laminas/estructura.jpg";
import reloj from "@/assets/laminas/reloj.jpg";
import escuela from "@/assets/laminas/escuela.jpg";
import idea from "@/assets/laminas/idea.jpg";
import caballo from "@/assets/laminas/caballo.jpg";
import rey from "@/assets/laminas/rey.jpg";
import comunidad from "@/assets/laminas/comunidad.jpg";

/**
 * Láminas renderizadas en Blender (blender/escaque.py). Mismas piezas Staunton y
 * misma partida (la Najdorf) que la escena 3D: la historia continúa en imágenes detrás de las
 * secciones informativas, una lámina por sección.
 */
export type Lamina = {
  key: string;
  img: StaticImageData;
  /** Sección (id) sobre la que se muestra como fondo. */
  section: string;
  numeral: string;
  title: string;
  line: string;
  alt: string;
  /** Encuadre en pantallas verticales (object-position). */
  focus: string;
  /** Deriva del "Ken Burns" (desplazamiento final, en %). */
  drift: [number, number];
};

export const laminas: Lamina[] = [
  {
    key: "sala", img: sala, section: "club", numeral: "I", title: "La sala",
    line: "Antes de la primera ronda, la sala guarda silencio.",
    alt: "Sala de juego en penumbra: filas de mesas con tableros preparados bajo lámparas colgantes",
    focus: "40% 60%", drift: [-2, -1.5],
  },
  {
    key: "estructura", img: estructura, section: "historia", numeral: "II", title: "La estructura",
    line: "Ocho peones en fila: todo lo que vendrá aún está por decidir.",
    alt: "Peones blancos alineados en la segunda fila del tablero, con la torre en primer plano",
    focus: "65% 50%", drift: [2, 0],
  },
  {
    key: "reloj", img: reloj, section: "torneos", numeral: "III", title: "El reloj",
    line: "Cada segundo es una decisión que no vuelve.",
    alt: "Reloj de ajedrez analógico de madera junto al tablero, con una Siciliana Najdorf en curso",
    focus: "30% 60%", drift: [-1.5, 1],
  },
  {
    key: "escuela", img: escuela, section: "clases", numeral: "IV", title: "La escuela",
    line: "Vista desde arriba, una partida se lee como un mapa.",
    alt: "Tablero de mármol visto desde arriba: la Najdorf tras 8.O-O O-O",
    focus: "50% 50%", drift: [1, -2],
  },
  {
    key: "idea", img: idea, section: "noticias", numeral: "V", title: "La idea",
    line: "5…a6: un peón quieto le quita b5 a las blancas. En la Najdorf, la idea llega antes que el ataque.",
    alt: "Posición de la Najdorf tras 5…a6, con las casillas a6 y b5 iluminadas en ámbar",
    focus: "45% 50%", drift: [-2, 1],
  },
  {
    key: "caballo", img: caballo, section: "galeria", numeral: "VI", title: "El caballo",
    line: "La única pieza que salta: ve caminos que las demás no ven.",
    alt: "Caballo blanco Staunton en f3, visto de frente tras 1.e4 c5 2.Cf3",
    focus: "55% 50%", drift: [1.5, -1],
  },
  {
    key: "rey", img: rey, section: "inscripcion", numeral: "VII", title: "El rey",
    line: "Todo el juego existe para protegerlo. Tu primera jugada, también.",
    alt: "Rey y dama blancos sobre el tablero en penumbra, con el bando negro desenfocado al fondo",
    focus: "60% 50%", drift: [0, -2],
  },
  {
    key: "comunidad", img: comunidad, section: "contacto", numeral: "VIII", title: "La comunidad",
    line: "Al final, todas las piezas vuelven a la misma mesa.",
    alt: "Las treinta y dos piezas forman un círculo alrededor del tablero, con el rey blanco en el centro",
    focus: "50% 50%", drift: [0, 1.5],
  },
];

export const lamina = (key: string) => {
  const l = laminas.find((x) => x.key === key);
  if (!l) throw new Error(`Lámina desconocida: ${key}`);
  return l;
};
