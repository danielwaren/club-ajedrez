/**
 * Materiales y geometría del tablero de colección:
 *  - mármol Carrara y Nero Marquina calculados en GLSL y horneados una vez en
 *    la GPU (vetas con ruido fBm deformado; cada casilla es una losa distinta);
 *  - marco de nogal con moldura perfilada (bisel, filete, gola y junquillo),
 *    barrido a lo largo de los cuatro lados con esquinas a inglete.
 */
import * as THREE from "three";

/* ───────────────────────── mármol ───────────────────────── */

const NOISE = /* glsl */ `
float mHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float mNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), u.x), mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float mFbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) { v += a * mNoise(p); p = r * p * 2.03 + 11.7; a *= 0.5; }
  return v;
}
// Vetas: líneas finas donde el campo deformado cruza un nivel.
float mVein(vec2 p, float warp, float width) {
  vec2 q = vec2(mFbm(p * 0.9), mFbm(p * 0.9 + 5.2));
  float f = p.x * 0.55 + p.y * 0.25 + warp * mFbm(p * 0.7 + q * 2.3);
  float s = abs(sin(f * 3.14159));
  return 1.0 - smoothstep(0.0, width, s);
}
`;

const MARBLE_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uMode; // 0: color (lineal), 1: rugosidad en todos los canales
  ${NOISE}
  void main() {
    vec2 uv = vUv;
    vec2 cell = floor(uv * 8.0);
    vec2 local = fract(uv * 8.0);
    // a1 (esquina inferior izquierda) es oscura.
    bool light = mod(cell.x + cell.y, 2.0) > 0.5;
    // Cada casilla es una losa: su propio desplazamiento y giro de la veta.
    float h = mHash(cell + 3.1);
    float ang = (h - 0.5) * 1.2 + (light ? 0.0 : 0.6);
    mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
    vec2 p = rot * (local * 1.6) + vec2(h * 37.0, mHash(cell + 9.7) * 41.0);
    float cloud = mFbm(p * 1.4);
    float veinA = mVein(p, 2.6, 0.06);
    float veinB = mVein(p * 2.3 + 7.0, 1.8, 0.035);
    float fine = mVein(p * 5.1 + 3.0, 1.2, 0.02);
    vec3 col;
    float rough;
    if (light) {
      // Carrara: blanco cálido con nubes grises y vetas gris azulado.
      col = mix(vec3(0.58, 0.55, 0.49), vec3(0.72, 0.69, 0.63), cloud);
      col = mix(col, vec3(0.3, 0.3, 0.3), veinA * 0.5);
      col = mix(col, vec3(0.24, 0.245, 0.25), veinB * 0.35);
      col = mix(col, vec3(0.45, 0.44, 0.43), fine * 0.25);
      rough = 0.17 + veinA * 0.05 + cloud * 0.04;
    } else {
      // Nero Marquina: negro profundo con vetas blancas finas.
      col = mix(vec3(0.006, 0.0058, 0.0055), vec3(0.017, 0.016, 0.015), cloud);
      col = mix(col, vec3(0.45, 0.43, 0.39), veinB * 0.5);
      col = mix(col, vec3(0.16, 0.155, 0.145), fine * 0.35);
      col = mix(col, vec3(0.04, 0.038, 0.035), veinA * 0.3);
      rough = 0.13 + veinB * 0.06 + cloud * 0.03;
    }
    // Microimperfecciones: poros y rayas apenas visibles en el brillo.
    rough += (mNoise(uv * 1400.0) - 0.5) * 0.06 + (mNoise(vec2(uv.x * 40.0, uv.y * 900.0) + h) - 0.5) * 0.03;
    // Junta entre losas: una línea fina y algo más mate.
    vec2 e = min(local, 1.0 - local);
    float joint = 1.0 - smoothstep(0.0, 0.005, min(e.x, e.y));
    col *= 1.0 - joint * 0.5;
    rough += joint * 0.3;
    gl_FragColor = uMode < 0.5 ? vec4(col, 1.0) : vec4(vec3(clamp(rough, 0.06, 1.0)), 1.0);
  }
`;

type Marble = { map: THREE.Texture; roughMap: THREE.Texture };
/* Caché por renderer y tamaño: los render targets no se liberan al desmontar
   (el modo estricto de React desmonta y vuelve a montar, y un render target
   liberado no se puede volver a subir como una textura normal). */
const marbleCache = new WeakMap<THREE.WebGLRenderer, Map<number, Marble>>();

/**
 * Hornea el mármol en la GPU una sola vez: color (sRGB) y rugosidad.
 * Cuesta un par de pasadas al cargar y nada por fotograma.
 */
export function bakeMarble(gl: THREE.WebGLRenderer, size: number): Marble {
  let bySize = marbleCache.get(gl);
  if (!bySize) marbleCache.set(gl, (bySize = new Map()));
  const hit = bySize.get(size);
  if (hit) return hit;
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMode: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: MARBLE_FRAG,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  scene.add(quad);
  const make = (colorSpace: THREE.ColorSpace) =>
    new THREE.WebGLRenderTarget(size, size, {
      colorSpace,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });
  const color = make(THREE.SRGBColorSpace);
  const rough = make(THREE.NoColorSpace);
  const prev = gl.getRenderTarget();
  for (const [rt, mode] of [
    [color, 0],
    [rough, 1],
  ] as const) {
    mat.uniforms.uMode.value = mode;
    gl.setRenderTarget(rt);
    gl.render(scene, cam);
  }
  gl.setRenderTarget(prev);
  quad.geometry.dispose();
  mat.dispose();
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  color.texture.anisotropy = rough.texture.anisotropy = aniso;
  const out = { map: color.texture, roughMap: rough.texture };
  bySize.set(size, out);
  return out;
}

/* ───────────────────────── marco de nogal ───────────────────────── */

/** Perfil de la moldura: [distancia hacia fuera desde el borde interior, altura]. */
const MOLDING: Array<[number, number]> = [
  [0.0, 0.0],
  [0.0, 0.014],
  [0.012, 0.022],
  [0.04, 0.022],
  [0.055, 0.008],
  [0.07, 0.004],
  [0.4, 0.004],
  // gola (cimacio) y filete
  [0.415, 0.0],
  [0.43, -0.012],
  [0.45, -0.03],
  [0.475, -0.045],
  [0.505, -0.052],
  [0.52, -0.058],
  // junquillo
  [0.535, -0.068],
  [0.548, -0.084],
  [0.552, -0.1],
  [0.548, -0.116],
  [0.538, -0.128],
  // cuerpo
  [0.545, -0.14],
  [0.56, -0.15],
  [0.56, -0.31],
  [0.55, -0.34],
  [0.535, -0.36],
  [0.0, -0.36],
];

/**
 * Marco barrido: cuatro lados con la misma moldura e ingletes en las esquinas.
 * UV: u a lo largo del lado (la veta corre longitudinal), v a lo largo del perfil.
 */
export function frameGeometry(innerHalf: number) {
  // Normales del perfil: suaves en las curvas, vivas en los quiebres.
  const segs = MOLDING.length - 1;
  const segN: Array<[number, number]> = [];
  for (let i = 0; i < segs; i++) {
    const [d0, y0] = MOLDING[i];
    const [d1, y1] = MOLDING[i + 1];
    const dx = d1 - d0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy) || 1;
    // Perfil recorrido de dentro hacia fuera y de arriba abajo: normal hacia fuera/arriba.
    segN.push([dy / l, -dx / l].map((v) => -v) as [number, number]);
  }
  const arc: number[] = [0];
  for (let i = 0; i < segs; i++) {
    const [d0, y0] = MOLDING[i];
    const [d1, y1] = MOLDING[i + 1];
    arc.push(arc[i] + Math.hypot(d1 - d0, y1 - y0));
  }

  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  // Cuatro lados: dirección a lo largo (t) y normal hacia fuera (o) en XZ.
  const sides: Array<{ t: [number, number]; o: [number, number] }> = [
    { t: [1, 0], o: [0, 1] },
    { t: [0, -1], o: [1, 0] },
    { t: [-1, 0], o: [0, -1] },
    { t: [0, 1], o: [-1, 0] },
  ];
  const smoothLimit = Math.cos(THREE.MathUtils.degToRad(35));

  sides.forEach(({ t, o }, sideIdx) => {
    for (let i = 0; i < segs; i++) {
      const [d0, y0] = MOLDING[i];
      const [d1, y1] = MOLDING[i + 1];
      // Normal de cada extremo: promedio con el tramo vecino si el quiebre es suave.
      const nAt = (k: number, end: 0 | 1): [number, number] => {
        const own = segN[k];
        const nb = end === 0 ? segN[k - 1] : segN[k + 1];
        if (!nb) return own;
        const dot = own[0] * nb[0] + own[1] * nb[1];
        if (dot < smoothLimit) return own;
        const x = own[0] + nb[0];
        const y = own[1] + nb[1];
        const l = Math.hypot(x, y);
        return [x / l, y / l];
      };
      const ends: Array<[number, number, [number, number], number]> = [
        [d0, y0, nAt(i, 0), arc[i]],
        [d1, y1, nAt(i, 1), arc[i + 1]],
      ];
      const base = pos.length / 3;
      for (const [d, y, n, a] of ends) {
        const r = innerHalf + d;
        for (const s of [-1, 1]) {
          // Extremo del lado sobre la diagonal (inglete).
          const x = o[0] * r + t[0] * r * s;
          const z = o[1] * r + t[1] * r * s;
          pos.push(x, y, z);
          nor.push(o[0] * n[0], n[1], o[1] * n[0]);
          uv.push((s * r + sideIdx * 9.3) / 9.2, a * 2.2);
        }
      }
      // (b, b+1) = extremo 0; (b+2, b+3) = extremo 1.
      idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Ancho total del marco (desde el borde interior al exterior). */
export const FRAME_WIDTH = MOLDING.reduce((m, [d]) => Math.max(m, d), 0);
/** Distancia del borde interior a la franja plana donde van las coordenadas. */
export const COORD_BAND: [number, number] = [0.07, 0.4];
