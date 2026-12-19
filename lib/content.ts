/**
 * Contenido del club. Todo el texto institucional vive aquí.
 * ⚠ Datos de ejemplo: nombre, dirección, fechas, precios y contacto deben
 *   reemplazarse por los reales del club antes de publicar.
 */

export const site = {
  name: "Club de Ajedrez",
  fullName: "Club de Ajedrez",
  tagline: "Club de ajedrez",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://club-ajedrez.vercel.app",
  description:
    "Club de ajedrez con sede propia: clases para todas las edades, talleres, torneos con valoración y una comunidad que se reúne alrededor del tablero desde 1978.",
  founded: 1978,
  email: "contacto@clubdeajedrez.cl",
  phone: "+56 9 1234 5678",
  phoneHref: "+56912345678",
  address: {
    street: "Pasaje del Tablero 64",
    city: "Santiago",
    region: "Región Metropolitana",
    country: "CL",
    postalCode: "8320000",
  },
  hours: [
    { days: "Lunes a viernes", time: "17:00 – 22:00" },
    { days: "Sábados", time: "10:00 – 20:00" },
  ],
  social: [
    { label: "Instagram", href: "https://instagram.com/" },
    { label: "Lichess", href: "https://lichess.org/" },
    { label: "Chess.com", href: "https://www.chess.com/" },
  ],
};

export const chapters = [
  { id: "el-origen", numeral: "I", title: "El origen" },
  { id: "el-tablero", numeral: "II", title: "El tablero" },
  { id: "cada-movimiento", numeral: "III", title: "Cada movimiento cuenta" },
  { id: "la-comunidad", numeral: "IV", title: "La comunidad" },
  { id: "tu-movimiento", numeral: "V", title: "Tu próximo movimiento" },
] as const;

export const infoNav = [
  { id: "club", title: "El club" },
  { id: "historia", title: "Historia y misión" },
  { id: "torneos", title: "Torneos" },
  { id: "clases", title: "Clases y talleres" },
  { id: "noticias", title: "Noticias" },
  { id: "galeria", title: "Galería" },
  { id: "inscripcion", title: "Inscripción" },
  { id: "contacto", title: "Contacto" },
] as const;

/** Las seis personalidades del tablero (capítulo II). */
export const personalities = [
  { piece: "Peón", note: "Avanza sin retroceder. Paciencia que se convierte en poder." },
  { piece: "Caballo", note: "Salta en L. La sorpresa que nadie ve venir." },
  { piece: "Alfil", note: "Cruza en diagonal. Visión a larga distancia." },
  { piece: "Torre", note: "Línea recta. Firmeza y estructura." },
  { piece: "Dama", note: "Todas las direcciones. Iniciativa pura." },
  { piece: "Rey", note: "Un paso a la vez. Todo gira a su alrededor." },
];

/** Las cinco jugadas comentadas del capítulo III. */
/** Comentarios de la partida del capítulo III (Siciliana Najdorf). */
export const beats = [
  {
    piece: "El peón",
    title: "Responder sin imitar.",
    text: "1.e4 c5 2.Cf3 d6 — la Siciliana: las negras no copian a las blancas, discuten el centro desde un flanco.",
  },
  {
    piece: "El caballo",
    title: "Toda captura tiene un precio.",
    text: "3.d4 cxd4 4.Cxd4 — el centro se abre. Las negras cambian un peón de flanco por uno central; el caballo blanco ocupa d4.",
  },
  {
    piece: "La Najdorf",
    title: "Una jugada pequeña, una idea enorme.",
    text: "4...Cf6 5.Cc3 a6 — un paso modesto que le quita b5 a las piezas blancas y prepara todo el plan negro.",
  },
  {
    piece: "El alfil",
    title: "Desarrollar antes de atacar.",
    text: "6.Ae2 e5 7.Cb3 Ae7 — las negras ganan espacio en el centro; los alfiles salen discretos a cubrir a su rey.",
  },
  {
    piece: "El rey",
    title: "Primero, ponerlo a salvo.",
    text: "8.O-O O-O — ambos reyes se refugian tras sus peones. Ahora empieza la verdadera partida.",
  },
];

export const pillars = [
  { title: "Historia", text: "Desde 1978, cuatro generaciones de jugadores han pasado por nuestras mesas." },
  { title: "Filosofía", text: "Pensar antes de mover. Respetar al rival. Aprender de cada derrota." },
  { title: "Actividades", text: "Sala abierta todas las tardes, análisis colectivo y partidas amistosas." },
  { title: "Talleres", text: "Aperturas, finales, cálculo y estrategia, con maestros del club." },
  { title: "Encuentros", text: "Simultáneas, noches de blitz y visitas a otros clubes." },
  { title: "Torneos", text: "Calendario anual con valoración FIDE y nacional." },
  { title: "Formación", text: "Escuela infantil y programa de iniciación para adultos." },
];

export const stats = [
  { value: "1978", label: "Año de fundación" },
  { value: "240", label: "Socios activos" },
  { value: "18", label: "Torneos al año" },
  { value: "12", label: "Monitores y maestros" },
];

export const history = [
  { year: "1978", text: "Doce aficionados fundan el club en la trastienda de una librería del centro." },
  { year: "1991", text: "Primer torneo abierto con valoración FIDE organizado por el club." },
  { year: "2004", text: "Nace la Escuela Infantil, hoy con más de cien alumnos cada año." },
  { year: "2016", text: "Tres socios del club representan al país en la Olimpiada de Ajedrez." },
  { year: "2024", text: "Inauguramos la sede actual: 40 mesas, sala de análisis y biblioteca." },
];

export const mission =
  "Formar personas que piensen con claridad, decidan con calma y compitan con respeto. Creemos que el ajedrez es una escuela de carácter, abierta a cualquier edad, origen o nivel.";

export type Tournament = {
  slug: string;
  name: string;
  start: string; // ISO
  end?: string; // ISO
  format: string;
  rhythm: string;
  rated: string;
  fee: string;
  status: "abierta" | "pronto" | "cerrada";
  description: string;
};

export const tournaments: Tournament[] = [
  {
    slug: "abierto-verano-2027",
    name: "Abierto de Verano",
    start: "2027-01-16T10:00:00-03:00",
    end: "2027-01-17T20:00:00-03:00",
    format: "Suizo, 6 rondas",
    rhythm: "60 min + 30 s",
    rated: "FIDE estándar",
    fee: "$18.000 · socios $12.000",
    status: "abierta",
    description: "El torneo clásico que abre la temporada. Premios por categoría y tramo de ELO.",
  },
  {
    slug: "blitz-nocturno-enero-2027",
    name: "Blitz nocturno",
    start: "2027-01-29T20:00:00-03:00",
    format: "Suizo, 9 rondas",
    rhythm: "3 min + 2 s",
    rated: "FIDE blitz",
    fee: "$6.000 · socios gratis",
    status: "abierta",
    description: "Un viernes al mes, la sala se vuelve un reloj. Café, música baja y partidas rápidas.",
  },
  {
    slug: "circuito-escolar-2027",
    name: "Circuito Escolar · Fecha 1",
    start: "2027-03-13T09:30:00-03:00",
    format: "Suizo por categorías",
    rhythm: "15 min + 5 s",
    rated: "Sin valoración",
    fee: "Gratuito",
    status: "pronto",
    description: "Primera fecha del circuito para colegios. Categorías sub-8 a sub-18.",
  },
  {
    slug: "rapido-otono-2027",
    name: "Rápido de Otoño",
    start: "2027-04-10T10:00:00-03:00",
    format: "Suizo, 7 rondas",
    rhythm: "15 min + 10 s",
    rated: "FIDE rápido",
    fee: "$12.000 · socios $8.000",
    status: "pronto",
    description: "Una jornada completa de ajedrez rápido con transmisión en vivo de las primeras mesas.",
  },
  {
    slug: "campeonato-club-2027",
    name: "Campeonato del Club",
    start: "2027-05-08T15:00:00-04:00",
    end: "2027-06-26T20:00:00-04:00",
    format: "Round robin por grupos",
    rhythm: "90 min + 30 s",
    rated: "FIDE estándar",
    fee: "Exclusivo socios",
    status: "pronto",
    description: "Ocho sábados para coronar al campeón o campeona del club 2027.",
  },
];

export const classes = [
  {
    name: "Escuela infantil",
    level: "Iniciación · 6 a 12 años",
    schedule: "Martes y jueves, 17:30 – 19:00",
    text: "Reglas, primeras tácticas y valores del juego, con dinámicas pensadas para su edad.",
  },
  {
    name: "Juvenil de competición",
    level: "Intermedio · 12 a 18 años",
    schedule: "Lunes y miércoles, 18:00 – 20:00",
    text: "Preparación de aperturas, cálculo y acompañamiento en torneos.",
  },
  {
    name: "Adultos desde cero",
    level: "Iniciación · adultos",
    schedule: "Miércoles, 19:30 – 21:00",
    text: "Nunca es tarde para el primer movimiento. Grupo pequeño, sin presión.",
  },
  {
    name: "Taller de finales",
    level: "Todos los niveles",
    schedule: "Sábados, 11:00 – 13:00",
    text: "Torre contra peón, oposición, finales de alfiles. Donde se ganan las partidas.",
  },
  {
    name: "Taller de estrategia",
    level: "Avanzado",
    schedule: "Viernes, 19:00 – 21:00",
    text: "Estructuras de peones, planes de medio juego y análisis de partidas clásicas.",
  },
];

export const memberships = [
  { name: "Clase de prueba", price: "Gratis", detail: "Una sesión en el grupo que elijas." },
  { name: "Socio juvenil", price: "$15.000 / mes", detail: "Hasta 18 años. Incluye una clase semanal." },
  { name: "Socio pleno", price: "$25.000 / mes", detail: "Sala libre, talleres y descuentos en torneos." },
];

export const news = [
  {
    date: "2026-12-12",
    title: "Cerramos la temporada con récord de participación",
    excerpt: "Más de 600 partidas jugadas en nuestra sala durante 2026. Gracias a cada socio, monitor y rival.",
  },
  {
    date: "2026-11-28",
    title: "Simultáneas de fin de año: un maestro contra veinte tableros",
    excerpt: "Una noche de partidas en paralelo que terminó con tres victorias de nuestros alumnos juveniles.",
  },
  {
    date: "2026-11-09",
    title: "Abren las inscripciones para el Abierto de Verano 2027",
    excerpt: "Seis rondas, ritmo clásico y valoración FIDE. Cupos limitados a 80 jugadores.",
  },
];

export const gallery = [
  { lamina: "sala", caption: "La sala, minutos antes de la primera ronda" },
  { lamina: "rey", caption: "El rey del juego de exhibición" },
  { lamina: "escuela", caption: "Escuela infantil, clase de los jueves" },
  { lamina: "reloj", caption: "Blitz nocturno" },
  { lamina: "estructura", caption: "La estructura antes del primer movimiento" },
  { lamina: "caballo", caption: "Taller de estrategia" },
];
