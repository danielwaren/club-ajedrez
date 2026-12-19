"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { BATTERY, GAME, QUEEN_REACH, clamp01, knightPath, linePath, sq } from "@/lib/chess";
import { frameSideTexture, frameTopTexture, glowTexture, marbleBoardTexture } from "./textures";

export const BOARD = 8;
export const FRAME = 9.2;
export const FRAME_H = 0.36;
export const FLOOR_Y = -FRAME_H;

const GOLD = new THREE.Color("#c9a25f");
const SQUARES: string[] = [];
for (let r = 1; r <= 8; r++) for (const f of "abcdefgh") SQUARES.push(`${f}${r}`);
const SQUARE_INDEX = new Map(SQUARES.map((s, i) => [s, i]));

function displayFont() {
  if (typeof window === "undefined") return "Georgia, serif";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-marcellus").trim();
  return v ? `${v}, Georgia, serif` : "Georgia, serif";
}

export function Board({ tier }: { tier: Tier }) {
  const gl = useThree((s) => s.gl);
  const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());

  const { marble, frameTop, frameSide, glow } = useMemo(
    () => ({
      marble: marbleBoardTexture(tier === "high" ? 2048 : 1024, aniso),
      frameTop: frameTopTexture(tier === "high" ? 2048 : 1024, BOARD, FRAME, aniso, displayFont()),
      frameSide: frameSideTexture(aniso),
      glow: glowTexture(),
    }),
    [tier, aniso],
  );

  /* Material del mármol con dos uniformes propios:
     uReveal: el tablero emerge desde el centro hacia los bordes.
     uLight: iluminación final del capítulo V. */
  const uniforms = useMemo(() => ({ uReveal: { value: 0 }, uLight: { value: 0 } }), []);
  const boardMaterial = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      map: marble,
      roughness: 0.2,
      metalness: 0,
      clearcoat: tier === "high" ? 1 : 0,
      clearcoatRoughness: 0.12,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uReveal = uniforms.uReveal;
      shader.uniforms.uLight = uniforms.uLight;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vBoardUv;")
        .replace("#include <uv_vertex>", "#include <uv_vertex>\nvBoardUv = uv;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vBoardUv;\nuniform float uReveal;\nuniform float uLight;")
        .replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>
          float d = length(vBoardUv - 0.5) * 1.4142;
          float edge = uReveal * 1.25;
          // Fuera del frente de aparición no se dibuja: se ve el suelo, sin losa negra.
          if (d > edge) discard;
          float vis = 1.0 - smoothstep(edge - 0.22, edge, d);
          vec3 lit = gl_FragColor.rgb + diffuseColor.rgb * uLight * 0.22 * (1.0 - d * 0.6);
          gl_FragColor.rgb = lit * vis;`,
        );
    };
    return m;
  }, [marble, tier, uniforms]);

  const frameMaterials = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ map: frameSide, roughness: 0.55, metalness: 0.05 });
    const top = new THREE.MeshPhysicalMaterial({
      map: frameTop,
      roughness: 0.35,
      clearcoat: tier === "high" ? 0.8 : 0,
      clearcoatRoughness: 0.25,
    });
    return [side, side, top, side, side, side];
  }, [frameSide, frameTop, tier]);

  const gold = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#b8955a", metalness: 1, roughness: 0.3 }),
    [],
  );

  /* Casillas iluminadas: 64 instancias con mezcla aditiva. */
  const glowRef = useRef<THREE.InstancedMesh>(null!);
  const glowMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glow,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [glow],
  );
  const intensities = useMemo(() => new Float32Array(64), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const ready = useRef(false);

  const frameGroup = useRef<THREE.Group>(null!);
  const surface = useRef<THREE.Mesh>(null!);
  const rise = useRef<THREE.Group>(null!);

  useFrame(({ clock }) => {
    const s = sceneState;
    uniforms.uReveal.value = s.reveal;
    uniforms.uLight.value = s.finale;
    frameGroup.current.visible = s.reveal > 0.01;
    // Antes de emerger, la superficie taparía el suelo del capítulo I y
    // dibujaría un borde recto detrás del rey. Luego sube desde debajo del suelo.
    surface.current.visible = s.reveal > 0.01;
    const r = clamp01(s.reveal / 0.6);
    rise.current.position.y = -(1 - r * r * (3 - 2 * r)) * (FRAME_H + 0.08);

    const mesh = glowRef.current;
    if (!ready.current) {
      const m = new THREE.Matrix4();
      SQUARES.forEach((name, i) => {
        const [x, z] = sq(name);
        m.makeRotationX(-Math.PI / 2).setPosition(x, 0.004, z);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      ready.current = true;
    }

    intensities.fill(0);
    const add = (name: string, v: number) => {
      const i = SQUARE_INDEX.get(name);
      if (i !== undefined) intensities[i] = Math.max(intensities[i], v);
    };

    // Ola dorada mientras el tablero emerge.
    if (s.reveal > 0 && s.reveal < 1) {
      const front = s.reveal * 6.2;
      SQUARES.forEach((name, i) => {
        const [x, z] = sq(name);
        const d = Math.hypot(x, z);
        intensities[i] = Math.max(0, 1 - Math.abs(d - front) / 0.9) * 0.55 * (1 - s.reveal * 0.6);
      });
    }

    // Jugada en curso: origen, recorrido y destino.
    const idx = Math.floor(s.moves);
    const f = s.moves - idx;
    if (idx < GAME.length && f > 0.001) {
      const move = GAME[idx];
      const env = Math.sin(Math.PI * clamp01(f));
      const [x0, z0] = sq(move.from);
      const [x1, z1] = sq(move.to);
      const isKnight = Math.abs((x1 - x0) * (z1 - z0)) === 2;
      const path = isKnight ? knightPath(move.from, move.to) : linePath(move.from, move.to);
      add(move.from, 0.75 * (1 - f));
      path.forEach((p) => add(p, 0.55 * env));
      add(move.to, 0.95 * Math.min(1, f * 1.6));
      if (move.also) {
        add(move.also.from, 0.6 * (1 - f));
        add(move.also.to, 0.8 * Math.min(1, f * 1.6));
      }
    }
    if (idx >= 1 && idx <= GAME.length) {
      const prev = GAME[idx - 1];
      add(prev.to, 0.5 * (1 - Math.min(1, f * 2)) * (idx === GAME.length ? 0 : 1));
    }

    // La dama y su batería contra f7.
    if (s.queenGlow > 0) {
      QUEEN_REACH.forEach((n) => add(n, 0.4 * s.queenGlow));
      BATTERY.forEach((n, i) => add(n, s.queenGlow * (0.75 + i * 0.08)));
      add("b3", s.queenGlow);
    }
    if (s.kingFocus > 0) add("g1", s.kingFocus);

    // El rey se posa en e1: una onda de luz se abre desde su casilla.
    const since = clock.elapsedTime - s.kingLandedAt;
    if (since >= 0 && since < 1.8 && !s.reducedMotion) {
      const [ex, ez] = sq("e1");
      const front = since * 6.5;
      const fade = 1 - since / 1.8;
      SQUARES.forEach((name, i) => {
        const [x, z] = sq(name);
        const d = Math.hypot(x - ex, z - ez);
        intensities[i] = Math.max(intensities[i], Math.max(0, 1 - Math.abs(d - front) / 0.8) * 0.7 * fade);
      });
      add("e1", fade);
    }

    // Final: el centro del tablero se enciende.
    if (s.finale > 0) {
      ["d4", "e4", "d5", "e5"].forEach((n) => add(n, s.finale * 0.85));
      SQUARES.forEach((name, i) => {
        const [x, z] = sq(name);
        intensities[i] = Math.max(intensities[i], s.finale * 0.12 * (1 - Math.hypot(x, z) / 6));
      });
    }

    for (let i = 0; i < 64; i++) {
      tmpColor.copy(GOLD).multiplyScalar(intensities[i] * 2.6);
      mesh.setColorAt(i, tmpColor);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const inlay = BOARD + 0.09;

  return (
    <group>
      {/* El tablero completo: sube desde el suelo al aparecer. */}
      <group ref={rise}>
        {/* Superficie de juego */}
        <mesh ref={surface} rotation-x={-Math.PI / 2} position-y={0.002} receiveShadow material={boardMaterial} visible={false}>
          <planeGeometry args={[BOARD, BOARD]} />
        </mesh>

        <group ref={frameGroup}>
          {/* Marco de madera */}
          <mesh position-y={-FRAME_H / 2} receiveShadow castShadow material={frameMaterials}>
            <boxGeometry args={[FRAME, FRAME_H, FRAME]} />
          </mesh>
          {/* Filete de oro alrededor de las casillas */}
          {[0, 1, 2, 3].map((i) => {
            const horizontal = i < 2;
            const sign = i % 2 === 0 ? 1 : -1;
            return (
              <mesh
                key={i}
                material={gold}
                position={horizontal ? [0, 0.006, (sign * inlay) / 2] : [(sign * inlay) / 2, 0.006, 0]}
              >
                <boxGeometry args={horizontal ? [inlay + 0.045, 0.012, 0.045] : [0.045, 0.012, inlay + 0.045]} />
              </mesh>
            );
          })}
        </group>

        {/* Casillas iluminadas */}
        <instancedMesh ref={glowRef} args={[undefined, glowMaterial, 64]} frustumCulled={false} renderOrder={2}>
          <planeGeometry args={[0.98, 0.98]} />
        </instancedMesh>
      </group>

      {/* Suelo: espejo negro difuso en equipos potentes */}
      <mesh rotation-x={-Math.PI / 2} position-y={FLOOR_Y - 0.001} receiveShadow>
        <circleGeometry args={[60, 64]} />
        {tier === "high" ? (
          <MeshReflectorMaterial
            resolution={512}
            blur={[400, 120]}
            mixBlur={1}
            mixStrength={2.2}
            mixContrast={1}
            mirror={0.6}
            depthScale={0}
            color="#070707"
            metalness={0.6}
            roughness={1}
          />
        ) : (
          <meshStandardMaterial color="#090909" roughness={0.92} metalness={0.1} />
        )}
      </mesh>
    </group>
  );
}
