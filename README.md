# Escaque — Club de Ajedrez

Sitio institucional inmersivo: una historia en cinco capítulos contada con piezas 3D
en tiempo real (Three.js + React Three Fiber), sincronizada con el scroll (GSAP ScrollTrigger),
seguida de las secciones informativas del club.

Dirección artística y arquitectura: [DIRECCION.md](DIRECCION.md).

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:4330
npm run build && npm start
```

## Editar el contenido

Todo el texto del club está en [`lib/content.ts`](lib/content.ts): nombre, dirección, horarios,
torneos, clases, membresías, noticias y galería. **Los datos actuales son de ejemplo** y deben
reemplazarse por los reales antes de publicar.

- Galería: hoy muestra láminas renderizadas (ver abajo). Cuando haya fotografías reales del club,
  colócalas en `assets/` e impórtalas en `Gallery.tsx`, con su `alt` y `caption`.
- URL pública: define `NEXT_PUBLIC_SITE_URL` (se usa en metadatos, sitemap y datos estructurados).

## Láminas (Blender)

Las imágenes de fondo de las secciones informativas y de la galería son renders de Blender
hechos con las mismas piezas y la misma partida que la escena 3D. El modelado, la iluminación
y las cámaras están en [`blender/escaque.py`](blender/escaque.py); los textos de cada lámina,
en [`lib/laminas.ts`](lib/laminas.ts).

```bash
# vista previa rápida (640×360) de una o varias escenas
blender -b --factory-startup --python blender/escaque.py -- --escena rey,reloj --calidad preview
# render final (1600×900, Cycles CPU; ~3 min por lámina) y exportación a assets/laminas
blender -b --factory-startup --python blender/escaque.py -- --escena todas --calidad final
python3 blender/exportar.py
```

Escenas: `sala`, `estructura`, `reloj`, `escuela`, `bateria`, `caballo`, `rey`, `comunidad`.
Next.js sirve cada lámina en WebP/AVIF al tamaño de la pantalla, y el fondo solo carga la
lámina visible y sus vecinas.

## Formularios

Inscripción y contacto envían a `POST /api/formulario`, que valida, filtra bots (campo trampa) y
limita envíos por IP. Para recibir las solicitudes, define `FORMS_WEBHOOK_URL` con la URL de un
webhook (Zapier, Make, Formspree, Slack, un servicio de correo…): se le reenvía el JSON validado.
Sin esa variable, las solicitudes solo se registran en el log del servidor.

## Ajustes de la experiencia

| Archivo | Qué controla |
|---|---|
| `lib/timeline.ts` | Duración de cada capítulo, ventanas de texto y cuadros clave de cámara |
| `components/story/StoryDirector.tsx` | Línea de tiempo GSAP (luces, piezas, partida) |
| `lib/chess.ts` | La partida del capítulo III y las trayectorias |
| `lib/pieces-geometry.ts` | Perfiles de las piezas |
| `components/three/Lights.tsx` | Intensidades y colores de luz |

Parámetros de prueba en la URL: `?calidad=alta`, `?calidad=baja`, `?webgl=0` (alternativa estática).

## Rendimiento y accesibilidad

- Carga escalonada: primero el rey (capítulo I), luego tablero y suelo, por último el postproceso.
- Piezas instanciadas (una malla por tipo y color), texturas generadas en canvas (sin descargas).
- Dos niveles de calidad automáticos + `PerformanceMonitor` que baja resolución y efectos si caen los FPS.
- El render 3D se pausa cuando la historia sale de pantalla.
- `prefers-reduced-motion`: sin scroll suave ni parallax; la escena salta entre composiciones fijas.
- Sin WebGL: fondo estático en SVG; todo el contenido sigue disponible.
- Todo el texto se sirve en HTML (un `h1`, jerarquía `h2/h3`), con JSON-LD (SportsClub, SportsEvent, Course),
  Open Graph generado, sitemap y robots.
