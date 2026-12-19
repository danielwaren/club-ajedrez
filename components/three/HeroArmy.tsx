"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneState } from "@/lib/scene-state";
import type { PieceGeometry } from "@/lib/pieces-geometry";
import { clamp01, easeInOut, type PieceType } from "@/lib/chess";
import { withBuild, type BuildUniforms } from "./HeroKing";

/** Altura de la "tierra" del ejército: la misma base que el rey suspendido. */
const GROUND = 1.2;
const EDGE = new THREE.Color("#ffc773");
const BACK: PieceType[] = ["r", "n", "b", "q", "k", "b", "n", "r"];

type Soldier = {
  type: PieceType;
  x: number;
  z: number;
  rotY: number;
  /** Retraso de aparición (0 = centro, primera fila). */
  delay: number;
  uniforms: BuildUniforms;
};

/**
 * El ejército del rey (capítulo I): tras materializarse el rey, las blancas se
 * levantan detrás de él en su formación de salida —peones delante, piezas
 * mayores detrás y la casilla del rey vacía, porque él ya avanzó—, cada una
 * recorrida por la misma línea de luz. Con el primer scroll se deshacen de
 * fuera hacia dentro y dejan paso al tablero.
 */
export function HeroArmy({
  geometries,
  ivory,
  accent,
}: {
  geometries: Record<PieceType, PieceGeometry>;
  ivory: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
}) {
  const heights = useMemo(() => {
    const out = {} as Record<PieceType, number>;
    (Object.keys(geometries) as PieceType[]).forEach((k) => {
      const g = geometries[k].body;
      if (!g.boundingBox) g.computeBoundingBox();
      out[k] = g.boundingBox!.max.y;
    });
    return out;
  }, [geometries]);

  const soldiers = useMemo<Soldier[]>(() => {
    const list: Soldier[] = [];
    const make = (type: PieceType, i: number, row: 0 | 1) => {
      const spacing = row === 0 ? 0.92 : 1.08;
      const x = (i - 3.5) * spacing;
      // Arco leve: los flancos se adelantan y abrazan al rey.
      const z = (row === 0 ? -2.5 : -4.0) + x * x * 0.07;
      let rotY = Math.atan2(-x, 6) * 0.6;
      if (type === "n") rotY += -Math.PI / 2 + (x < 0 ? -0.35 : 0.35);
      if (type === "b") rotY += -Math.PI / 2;
      list.push({
        type,
        x,
        z,
        rotY,
        delay: (row === 0 ? 0 : 0.26) + Math.abs(i - 3.5) * 0.065,
        uniforms: { uBuild: { value: 0 }, uEdge: { value: EDGE.clone() }, uH: { value: heights[type] }, uGlow: { value: 4.5 } },
      });
    };
    for (let i = 0; i < 8; i++) make("p", i, 0);
    // La casilla e1 queda vacía: el rey ya salió al frente.
    BACK.forEach((type, i) => type !== "k" && make(type, i, 1));
    return list;
  }, [heights]);

  const materials = useMemo(
    () =>
      soldiers.map((s) => ({
        body: withBuild(ivory.clone(), s.uniforms),
        accent: geometries[s.type].accent ? withBuild(accent.clone(), s.uniforms) : null,
      })),
    [soldiers, ivory, accent, geometries],
  );
  useEffect(
    () => () =>
      materials.forEach((m) => {
        m.body.dispose();
        m.accent?.dispose();
      }),
    [materials],
  );

  // Casilla de luz bajo cada pieza: las asienta en el vacío.
  // Sombra de contacto bajo cada pieza (antes, un marco dorado: demasiado oro).
  const marks = useMemo(() => {
    const g = new THREE.CircleGeometry(0.5, 32);
    g.rotateX(-Math.PI / 2);
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const alpha = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({
      color: "#000000",
      alphaMap: alpha,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    return { g, m };
  }, []);
  useEffect(
    () => () => {
      marks.g.dispose();
      marks.m.alphaMap?.dispose();
      marks.m.dispose();
    },
    [marks],
  );

  const group = useRef<THREE.Group>(null!);
  const pieces = useRef<(THREE.Group | null)[]>([]);
  const markMesh = useRef<THREE.InstancedMesh>(null!);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);

  useFrame(({ clock, size }) => {
    const s = sceneState;
    const t = clock.elapsedTime;
    const motion = s.reducedMotion ? 0 : 1;
    const army = s.reducedMotion ? 1 : s.army;
    const out = s.heroOut;
    group.current.visible = army > 0.001 && out < 0.999;
    if (!group.current.visible) return;
    // En vertical la formación se cierra para que los flancos no queden cortados.
    const k = 0.6 + 0.4 * clamp01((size.width / size.height - 0.5) / 0.75);

    soldiers.forEach((sd, i) => {
      const inB = clamp01((army - sd.delay) / 0.48);
      // Se deshacen de fuera hacia dentro.
      const outB = clamp01((out * 1.4 - (0.52 - sd.delay)) / 0.5);
      const build = Math.min(easeInOut(inB), 1 - easeInOut(outB));
      sd.uniforms.uBuild.value = build;
      const g = pieces.current[i];
      if (g) {
        g.visible = build > 0.001;
        const sway = Math.sin(t * 0.8 + i * 0.9) * 0.025 * motion;
        g.position.set(sd.x * k, GROUND + (1 - build) * -0.25 + sway, sd.z);
        g.rotation.y = sd.rotY;
      }
      const sc = build > 0.001 ? 0.6 + build * 0.4 : 0;
      tmp.p.set(sd.x * k, GROUND + 0.005, sd.z);
      tmp.s.setScalar(Math.max(0.0001, sc));
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      markMesh.current.setMatrixAt(i, tmp.m);
    });
    markMesh.current.instanceMatrix.needsUpdate = true;
    marks.m.opacity = 0.6 * (1 - easeInOut(clamp01(out * 1.6)));
  });

  return (
    <group ref={group} visible={false}>
      {soldiers.map((sd, i) => (
        <group
          key={i}
          ref={(el) => {
            pieces.current[i] = el;
          }}
        >
          <mesh geometry={geometries[sd.type].body} material={materials[i].body} />
          {materials[i].accent && <mesh geometry={geometries[sd.type].accent!} material={materials[i].accent!} />}
        </group>
      ))}
      <instancedMesh ref={markMesh} args={[marks.g, marks.m, soldiers.length]} frustumCulled={false} />
    </group>
  );
}
