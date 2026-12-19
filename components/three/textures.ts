/**
 * Texturas procedurales dibujadas en canvas: no se descarga ninguna imagen.
 * Mármol para las casillas, madera oscura con coordenadas grabadas para el marco,
 * y un halo dorado para las casillas iluminadas.
 */
import * as THREE from "three";

/** Generador pseudoaleatorio determinista (mismo tablero en cada visita). */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function veins(ctx: CanvasRenderingContext2D, size: number, rand: () => number, color: string, count: number, maxWidth: number) {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < count; i++) {
    let x = rand() * size;
    let y = rand() * size;
    let a = rand() * Math.PI * 2;
    const steps = 40 + rand() * 120;
    const w = 0.4 + rand() * maxWidth;
    ctx.globalAlpha = 0.05 + rand() * 0.22;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.55;
      x += Math.cos(a) * size * 0.006;
      y += Math.sin(a) * size * 0.006;
      ctx.lineTo(x, y);
      // Ramificaciones ocasionales.
      if (rand() < 0.015) {
        ctx.stroke();
        ctx.lineWidth = w * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function clipSquares(ctx: CanvasRenderingContext2D, cell: number, light: boolean) {
  ctx.beginPath();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      // a1 (f=0, fila 1 abajo) es oscura.
      const isLight = (f + r) % 2 === 1;
      if (isLight === light) ctx.rect(f * cell, (7 - r) * cell, cell, cell);
    }
  }
  ctx.clip();
}

export function marbleBoardTexture(size: number, maxAnisotropy: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const cell = size / 8;
  const rand = rng(64);

  // Capa de vetas suaves a un cuarto de resolución: al escalarla se difumina sola
  // (mucho más rápido que ctx.filter = "blur()").
  const lo = size / 4;
  const soft = document.createElement("canvas");
  soft.width = soft.height = lo;
  const sctx = soft.getContext("2d")!;

  for (const light of [true, false]) {
    ctx.save();
    clipSquares(ctx, cell, light);
    const g = ctx.createLinearGradient(0, 0, size, size);
    if (light) {
      g.addColorStop(0, "#efe7d6");
      g.addColorStop(0.5, "#e4dac4");
      g.addColorStop(1, "#ece3cf");
    } else {
      g.addColorStop(0, "#1c1b1a");
      g.addColorStop(0.5, "#121212");
      g.addColorStop(1, "#1a1918");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    // Nubes suaves.
    for (let i = 0; i < 60; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = cell * (0.3 + rand() * 1.4);
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tint = light ? "120,105,85" : "160,155,150";
      rg.addColorStop(0, `rgba(${tint},${0.04 + rand() * 0.05})`);
      rg.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    sctx.clearRect(0, 0, lo, lo);
    veins(sctx, lo, rand, light ? "#6f6658" : "#8d8a85", 60, 2.2);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(soft, 0, 0, size, size);
    veins(ctx, size, rand, light ? "#9a8a6c" : "#5d5a56", 36, size / 1400);
    if (light) veins(ctx, size, rand, "#b8955a", 8, size / 1600);
    ctx.restore();
  }

  // Juntas finas entre casillas.
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = Math.max(1, size / 1024);
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, 0);
    ctx.lineTo(i * cell, size);
    ctx.moveTo(0, i * cell);
    ctx.lineTo(size, i * cell);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.generateMipmaps = true;
  return tex;
}

function woodGrain(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, horizontal: boolean) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  // Nogal: castaño cálido, oscurecido por el barniz.
  g.addColorStop(0, "#3a2416");
  g.addColorStop(0.5, "#2c1b10");
  g.addColorStop(1, "#352013");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const lines = 260;
  for (let i = 0; i < lines; i++) {
    const p = rand();
    ctx.strokeStyle = rand() > 0.5 ? "rgba(98,64,38,0.32)" : "rgba(14,8,5,0.42)";
    ctx.lineWidth = 0.5 + rand() * 2.2;
    ctx.beginPath();
    const amp = 2 + rand() * 6;
    const freq = 0.002 + rand() * 0.01;
    const phase = rand() * 10;
    if (horizontal) {
      const y0 = p * h;
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0 + Math.sin(x * freq + phase) * amp);
    } else {
      const x0 = p * w;
      for (let y = 0; y <= h; y += 8) ctx.lineTo(x0 + Math.sin(y * freq + phase) * amp, y);
    }
    ctx.stroke();
  }
}

/** Cara superior del marco: madera + coordenadas a–h / 1–8 en oro. */
export function frameTopTexture(size: number, boardSize: number, frameSize: number, maxAnisotropy: number, fontFamily: string) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = rng(8);
  woodGrain(ctx, size, size, rand, true);

  const unit = size / frameSize; // píxeles por unidad de mundo
  const margin = ((frameSize - boardSize) / 2) * unit;
  ctx.fillStyle = "#b8955a";
  ctx.globalAlpha = 0.9;
  ctx.font = `italic ${Math.round(unit * 0.3)}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const files = "abcdefgh";
  for (let i = 0; i < 8; i++) {
    const p = margin + (i + 0.5) * unit;
    // Letras abajo (lado blancas) y arriba (rotadas para negras).
    ctx.fillText(files[i], p, size - margin / 2);
    ctx.save();
    ctx.translate(p, margin / 2);
    ctx.rotate(Math.PI);
    ctx.fillText(files[i], 0, 0);
    ctx.restore();
    // Números a la izquierda y derecha.
    const yRank = size - margin - (i + 0.5) * unit;
    ctx.fillText(String(i + 1), margin / 2, yRank);
    ctx.save();
    ctx.translate(size - margin / 2, yRank);
    ctx.rotate(Math.PI);
    ctx.fillText(String(i + 1), 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function frameSideTexture(maxAnisotropy: number) {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  woodGrain(ctx, 2048, 256, rng(3), true);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Coordenadas a–h / 1–8 grabadas en la franja plana del marco: solo el texto,
 * con un borde oscuro desplazado que simula el surco del grabado.
 * `span` es el lado del cuadrado que cubre la textura (unidades de mundo) y
 * `center` la distancia del centro del texto al borde de las casillas.
 */
export function coordTexture(size: number, boardSize: number, span: number, center: number, maxAnisotropy: number, fontFamily: string) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const unit = size / span;
  const inner = ((span - boardSize) / 2) * unit;
  const off = inner - center * unit;
  ctx.font = `italic ${Math.round(unit * 0.21)}px ${fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const files = "abcdefgh";
  const put = (t: string, x: number, y: number, rot: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    // Surco: sombra interior arriba a la izquierda, filo de luz abajo.
    ctx.fillStyle = "rgba(0,0,0,0.85)";
    ctx.fillText(t, -unit * 0.006, -unit * 0.006);
    ctx.fillStyle = "rgba(196,160,104,0.92)";
    ctx.fillText(t, 0, 0);
    ctx.restore();
  };
  for (let i = 0; i < 8; i++) {
    const p = inner + (i + 0.5) * unit;
    put(files[i], p, size - off, 0);
    put(files[i], p, off, Math.PI);
    const yRank = size - inner - (i + 0.5) * unit;
    put(String(i + 1), off, yRank, 0);
    put(String(i + 1), size - off, yRank, Math.PI);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Halo de una casilla iluminada: borde dorado brillante y relleno tenue. */
export function glowTexture() {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = Math.abs(x / (s - 1) - 0.5) * 2;
      const dy = Math.abs(y / (s - 1) - 0.5) * 2;
      const edge = Math.max(dx, dy);
      const rim = Math.exp(-Math.pow((1 - edge) * 9, 2));
      const fill = 0.22 * (1 - edge * 0.6);
      const v = Math.min(1, rim * 0.9 + fill);
      const i = (y * s + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(v * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Veta de las piezas torneadas (marfil o ébano). En la LatheGeometry la U da la
 * vuelta a la pieza, así que la veta corre en vertical; es continua en el borde
 * horizontal para que no se note la costura. Devuelve el color y un mapa de
 * rugosidad/relieve en escala de grises.
 */
export function grainTextures(kind: "ivory" | "ebony", maxAnisotropy: number) {
  const W = 1024;
  const H = 512;
  const rand = rng(kind === "ivory" ? 1978 : 64);
  const make = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return [c, c.getContext("2d")!] as const;
  };
  const [cc, color] = make();
  const [rc, rough] = make();

  const ivory = kind === "ivory";
  color.fillStyle = ivory ? "#eedcba" : "#1a1715";
  color.fillRect(0, 0, W, H);
  rough.fillStyle = "#c8c8c8";
  rough.fillRect(0, 0, W, H);

  // Bandas anchas y suaves (el tono cambia alrededor de la pieza).
  for (let i = 0; i < 9; i++) {
    const x = rand() * W;
    const w = 60 + rand() * 180;
    const g = color.createLinearGradient(x - w, 0, x + w, 0);
    const tint = ivory ? (rand() < 0.5 ? "214,193,152" : "252,246,232") : rand() < 0.5 ? "58,40,30" : "8,7,7";
    g.addColorStop(0, `rgba(${tint},0)`);
    g.addColorStop(0.5, `rgba(${tint},${0.18 + rand() * 0.2})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    for (const dx of [-W, 0, W]) {
      color.save();
      color.translate(dx, 0);
      color.fillStyle = g;
      color.fillRect(x - w, 0, w * 2, H);
      color.restore();
    }
  }

  // Vetas finas, levemente onduladas.
  const lines = ivory ? 220 : 260;
  for (let i = 0; i < lines; i++) {
    const x0 = rand() * W;
    const amp = 2 + rand() * 7;
    const freq = 0.004 + rand() * 0.01;
    const ph = rand() * 6.28;
    const lw = 0.6 + rand() * (ivory ? 2.2 : 2.8);
    const dark = rand() < 0.62;
    const a = (ivory ? 0.04 : 0.06) + rand() * (ivory ? 0.1 : 0.16);
    const col = ivory ? (dark ? "176,150,108" : "255,250,238") : dark ? "0,0,0" : "92,66,48";
    for (const dx of [-W, 0, W]) {
      for (const [ctx, c, alpha] of [
        [color, col, a],
        [rough, dark ? "150,150,150" : "235,235,235", a * 1.6],
      ] as const) {
        ctx.strokeStyle = `rgba(${c},${alpha})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let y = 0; y <= H; y += 8) {
          const x = x0 + dx + Math.sin(y * freq + ph) * amp;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  // Grano muy fino.
  const img = rough.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 26;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, img.data[i] + n));
  }
  rough.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(cc);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughMap = new THREE.CanvasTexture(rc);
  for (const t of [map, roughMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = maxAnisotropy;
  }
  return { map, roughMap };
}
