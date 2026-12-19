# Club de Ajedrez
Dirección artística y arquitectura técnica

## 1. Concepto

**"Todo comienza con un movimiento."** El sitio es una exposición en penumbra: una sala negra donde un solo foco revela las piezas. El visitante no navega páginas; recorre cinco capítulos de una misma toma continua, y la cámara es el narrador.

La marca es solo el nombre, «Club de Ajedrez», en Marcellus (sin monograma).

### Principios
- **Una sola luz manda.** Cada capítulo tiene un foco principal; lo demás cae a negro.
- **El movimiento tiene una razón.** Ninguna animación es decorativa: cada desplazamiento corresponde a una jugada, una revelación o un cambio de capítulo.
- **Composición editorial.** Mucho espacio negativo, tipografía grande, columnas estrechas. Sin tarjetas, sin íconos.
- **Ajedrez verdadero.** La partida del capítulo III es legal (Giuoco Piano: 1.e4 e5 2.Cf3 Cc6 3.Ac4 Ac5 4.O-O Cf6 5.Te1 O-O 6.c3 d6 7.Db3), para que un jugador del club la reconozca.

### Paleta — ébano, hueso, latón y lacre
La de un club antiguo: mesas de madera oscura, piezas de hueso, relojes de latón y el lacre rojo con que se sellaban las actas de los torneos.

| Token | Valor | Uso |
|---|---|---|
| `ink` | `#0b0a09` | fondo (ébano) |
| `carbon` | `#15120f` | superficies |
| `graphite` | `#2f2a24` | líneas, separadores |
| `ivory` | `#f0e7d4` | texto principal, botón principal (hueso) |
| `bone` | `#ab9f8b` | texto secundario |
| `gold` | `#c29d5b` | latón: filetes, rótulos, 3D |
| `lacre` | `#a8322a` | acentos puntuales |
| `wood` | `#2a1c13` | marco del tablero |

### Tipografía
- Escala contenida: el titular del inicio llega a ~4,2 rem y los de capítulo a ~3 rem; en pantallas bajas los detalles secundarios del relato se ocultan y en móvil apaisado el texto se compacta.
- **Marcellus** (titulares): capitales de inspiración romana, como letras grabadas en una placa de trofeo. No tiene cursiva: el énfasis va en latón claro, recto.
- **Instrument Sans** (lectura, y en versalitas espaciadas para rótulos, botones y navegación).
- La notación es la voz de los rótulos: Las secciones se numeran con las jugadas de la partida (1.e4, 1…e5, 2.Cf3…).

### Botones y cabecera
- Botones mínimos, como una jugada anotada: un peón de latón en contorno, el rótulo y un filete corto. Al pasar el cursor el peón se rellena y avanza una casilla, el texto rueda y el filete recorre todo el botón. Los enlaces secundarios dibujan el salto en «L» del caballo.
- Texto del relato sobre un único velo fijo de degradados suaves (abajo en móvil; a un lado en escritorio según el capítulo) que cambia con un fundido. Cada bloque de texto se desvanece antes de que su capítulo se suelte, así nunca se ve un borde.
- Cabecera: el nombre «Club de Ajedrez», una fila del tablero (a–h) que un rey recorre según el avance de la página, el capítulo o sección actual, y un menú que se despliega como un tablero de 64 casillas con la lámina de cada sección.

### El rey protagonista
Fondo del capítulo I: un tablero infinito trazado en latón que se pierde en la penumbra (con una onda que parte del rey), un resplandor cálido en el horizonte y un haz de luz cenital con polvo suspendido. Las piezas del ejército se apoyan en sombras de contacto suaves. Todo se apaga cuando el rey baja al tablero; el haz vuelve en el final.

Rey Staunton torneado con detalle (peana con molduras, fuste en cimacio, collarín, copa acampanada y cruz patada), en marfil con veta y barniz satinado, retratado con un relleno cálido y un contraluz. Se materializa de abajo arriba recorrido por una línea de luz, y solo cuando está casi completo entra el texto del capítulo I; lo rodea un halo de ocho casillas (sus ocho direcciones); gira con intención (cuarto de vuelta y pausa), sigue al cursor con un resorte y se eleva si el cursor se acerca; baja a e1 con una media vuelta y, al posarse, una onda recorre el tablero; en el final el halo vuelve a rodearlo.

### Modelos y materiales 3D
- **Piezas Staunton modeladas en Blender** (`blender/piezas.py`): seis modelos torneados con peana Staunton, collarines y detalles reales (cruz patada, corona con perlas, mitra con corte, almenas). El caballo es una cabeza anatómica esculpida con metabolas y remallado: hocico, ollares, boca, ojos, orejas con hueco, cuello y crin con mechones tallados. Base en y=0, misma escala que el tablero (casilla = 1). Exportados a `public/models/chess/*.glb` con compresión Draco, en dos niveles: completo (≈12–37 mil triángulos) y `-lite` (≈4–9 mil). Cada GLB trae el cuerpo y un fieltro verde en la base. Si los GLB no cargan, la escena usa las piezas procedurales de `lib/pieces-geometry.ts`.
- Marfil envejecido: cálido, veta y microimperfecciones (mapa de rugosidad y relieve), barniz satinado (clearcoat 0,42) y un leve terciopelo.
- Ébano: casi negro con veta, laca pulida (clearcoat 0,85).
- **Tablero**: mármol Carrara y Nero Marquina calculado en GLSL y horneado una sola vez en la GPU (`boardMaterials.ts`): vetas con ruido fBm deformado, cada casilla es una losa distinta, rugosidad variable y juntas. Marco de nogal barnizado con moldura perfilada (bisel, filete, gola y junquillo) e ingletes en las esquinas; coordenadas grabadas en la franja plana.
- **Ambiente** (`blender/ambiente.py`, `ClubRoom.tsx`): reloj de ajedrez de nogal y latón, dos lámparas de biblioteca que se encienden en el capítulo IV y una biblioteca al fondo (lomos de cuero instanciados), desenfocada por niebla y profundidad de campo. Todo aparece cuando el tablero emerge: el capítulo I sigue en penumbra.
- Suelo/mesa: espejo oscuro y cálido (solo en equipos potentes).
- **Iluminación por escenas** (`Lights.tsx`): I misterio (foco estrecho, relleno mínimo, contraluz); II cenital amplio que descubre el tablero; III más contraste con luz lateral rasante y contraluz; IV las lámparas cálidas; V retrato de producto (key suave, contraluz limpio, softboxes). Entorno con *Lightformers*, sin HDR externos.
- **Postproceso** sobrio: bloom 0,32 solo sobre brillos reales, profundidad de campo, viñeta suave, grano casi invisible (0,05) y tonemapping AgX.

## 2. Narrativa (scroll)

El relato avanza por escenas: cada gesto (rueda, trackpad, toque o tecla) lleva a la parada siguiente (`STOPS` en `lib/timeline.ts`) con una transición de 1,1–2,7 s, de modo que el texto se lee y la animación se ve entera. Cada parada cae donde su texto está visible y su animación ya terminó. Fuera del relato el scroll es libre; al volver hacia arriba se frena en la salida del relato.

| Capítulo | Escena | Texto |
|---|---|---|
| I · El origen | Composición centrada: el rey se materializa en el hueco entre la cabecera y el texto (CameraRig lo encuadra midiendo el DOM), luego entra el texto y, mientras tanto, el ejército blanco se levanta detrás en su formación de salida, con la casilla del rey vacía. Al primer scroll el ejército se deshace y el tablero sube desde el suelo. | "Todo comienza con un movimiento." |
| II · El tablero | El rey desciende a e1; las 31 piezas restantes bajan desde la penumbra y se posan en sus casillas en ola, sin giros ni rebotes. | "64 casillas. 32 piezas. Infinitas posibilidades." |
| III · Cada movimiento cuenta | Siciliana Najdorf real, jugada a jugada con el scroll: 1.e4 c5 2.Cf3 d6 3.d4 cxd4 4.Cxd4 Cf6 5.Cc3 a6 6.Ae2 e5 7.Cb3 Ae7 8.O-O O-O. Las piezas recorren físicamente sus casillas (el caballo dibuja la L); en cada captura la pieza tomada se eleva con calma y se posa junto al tablero antes de que llegue la atacante. Tras 5...a6 se ilumina b5, la casilla que el peón controla. Cada media jugada tiene su tramo de scroll y el relato se detiene tras cada jugada completa (y tras la recaptura 4.Cxd4), con la posición quieta y la notación al día (`MOVE_PAUSES` en `lib/timeline.ts`). Legalidad comprobada con `npm run validar:partida`. A la izquierda del capítulo I, la ficha del club (año, socios, torneos, maestros) equilibra el riel de capítulos. | "No se trata solamente de mover piezas…" |
| IV · La comunidad | Las piezas abandonan el combate y forman un círculo alrededor del tablero, blancas y negras alternadas. Luz cálida. | "Un tablero nos reúne. Una pasión nos conecta." |
| V · Tu próximo movimiento | El rey queda solo en el centro; la cámara se acerca y el tablero se ilumina. | "Tu próxima jugada comienza aquí." |

Luego, las secciones informativas (Club, Historia, Torneos, Clases, Noticias, Galería, Inscripción, Contacto) se leen sobre un fondo vivo: la escena 3D se pausa y la historia continúa en ocho láminas renderizadas en Blender (I La sala … VIII La comunidad), una por sección, con las mismas piezas Staunton y la misma Najdorf de la escena 3D (V «La idea» muestra 5…a6 con a6 y b5 iluminadas), que se funden entre sí, derivan lentamente, hacen parallax con el scroll y llevan polvo dorado en suspensión.

## 3. Arquitectura técnica

```
app/
  layout.tsx            fuentes, metadatos SEO/OG, script "js" anti-parpadeo
  page.tsx              compone historia + secciones; JSON-LD (SportsClub + eventos)
  api/formulario/       POST de inscripción y contacto (reenvío opcional a webhook)
  opengraph-image.tsx   imagen OG generada
  sitemap.ts, robots.ts
components/
  layout/               Header + menú a pantalla completa, riel de capítulos, scroll suave (Lenis), pie
  story/                Story (HTML semántico de los 5 capítulos, renderizado en servidor)
                        StoryDirector (GSAP + ScrollTrigger: línea de tiempo maestra)
  sections/             Club, Torneos, Clases, Noticias, Galería, Inscripción, Contacto
  three/                ExperienceLoader (detección WebGL, calidad, carga diferida)
                        Experience (Canvas), Board, Pieces (instanciadas), Lights, CameraRig, Effects
lib/
  content.ts            todo el contenido del club (editar aquí)
  chess.ts              casillas, posición inicial, partida (con capturas), rutas de movimiento
scripts/
  validar-partida.mts   comprueba la legalidad de la partida (npm run validar:partida)
blender/
  piezas.py             piezas Staunton → public/models/chess/*.glb (Draco)
  ambiente.py           reloj y lámpara → public/models/env/*.glb
  escaque.py            las ocho láminas de las secciones
  pieces-geometry.ts    perfiles torneados + caballo extruido, fusionados por tipo
  scene-state.ts        estado mutable compartido: GSAP escribe, Three lee
  timeline.ts           duración de cada capítulo (en vh) — fuente única para CSS y GSAP
  quality.ts            nivel de calidad por dispositivo
```

### Flujo de datos
`ScrollTrigger (scrub) → timeline GSAP → sceneState (objeto mutable) → useFrame (Three)`.
El HTML no depende del 3D: si WebGL falla, el sitio entero sigue funcionando sobre un fondo estático.

### Rendimiento
- Canvas cargado de forma diferida (`next/dynamic`, sin SSR) después del primer pintado.
- **Instancias**: una `InstancedMesh` por tipo y color (16 peones = 1 llamada de dibujo; 32 piezas ≈ 18 llamadas).
- Sin texturas descargadas: el mármol se hornea en la GPU y la madera se dibuja en canvas (1024 px en el nivel optimizado, 2048 en el cinematográfico). Modelos GLB con Draco (decodificador servido desde `/draco`), precargados y bajo `Suspense`.
- Dos niveles de calidad (referencia del optimizado: Intel Iris Plus): el cinematográfico usa los GLB completos, materiales físicos con clearcoat, sombras de 2048, espejo y postproceso; el optimizado usa los GLB `-lite`, materiales estándar, sombras de 1024, menos estantes y sin espejo ni postproceso. `PerformanceMonitor` baja la resolución y, si no basta, el nivel. Se puede forzar con `?calidad=alta|baja`.
- El render se detiene cuando la historia sale de pantalla o la pestaña se oculta.
- `prefers-reduced-motion`: sin scroll suave, sin parallax ni giros; la escena salta entre composiciones fijas por capítulo.

### SEO y accesibilidad
Todo el texto está en HTML servido por el servidor, con un solo `h1` y jerarquía `h2/h3`. El canvas es `aria-hidden`. Enlace "saltar al contenido", menú con `aria-expanded` y cierre con Escape, foco visible, formularios con etiquetas y mensajes `aria-live`.
