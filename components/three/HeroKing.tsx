"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneState } from "@/lib/scene-state";
import type { PieceGeometry } from "@/lib/pieces-geometry";
import { HERO_ID, PIECES, clamp01, easeInOut, gamePose, type Pose } from "@/lib/chess";

/** Posición del rey protagonista, compartida con luces y desenfoque. */
export const heroPosition = new THREE.Vector3(0, 1.25, 0);

const HOVER = new THREE.Vector3(0, 1.25, 0);
const KING_H = 1.5;
const EDGE = new THREE.Color("#ffc773");
const HERO = PIECES.find((p) => p.id === HERO_ID)!;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const shortestAngle = (a: number, b: number, t: number) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

export type BuildUniforms = {
  uBuild: { value: number };
  uEdge: { value: THREE.Color };
  /** Alto de la pieza (la línea de corte la recorre entera). */
  uH: { value: number };
  /** Intensidad del filete dorado. */
  uGlow: { value: number };
};
type Uniforms = BuildUniforms;

/**
 * Materializa la pieza de abajo arriba: descarta lo que está sobre la línea
 * de corte (con una ondulación leve) y enciende un filete dorado en el borde.
 */
export function withBuild<T extends THREE.MeshStandardMaterial>(material: T, uniforms: Uniforms): T {
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBuild = uniforms.uBuild;
    shader.uniforms.uEdge = uniforms.uEdge;
    shader.uniforms.uH = uniforms.uH;
    shader.uniforms.uGlow = uniforms.uGlow;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;\nuniform float uBuild;\nuniform vec3 uEdge;\nuniform float uH;\nuniform float uGlow;")
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        float cutH = uBuild * (uH + 0.16) - 0.08;
        float ang = atan(vLocal.z, vLocal.x);
        float wav = sin(ang * 7.0 + uBuild * 24.0) * 0.012 + sin(vLocal.x * 41.0 + vLocal.z * 29.0) * 0.006;
        float dCut = cutH + wav - vLocal.y;
        if (dCut < 0.0) discard;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float edge = (1.0 - smoothstep(0.0, 0.055, dCut)) * (1.0 - step(0.999, uBuild));
        totalEmissiveRadiance += uEdge * edge * uGlow;
        if (!gl_FrontFacing) totalEmissiveRadiance += uEdge * 0.35 * (1.0 - smoothstep(0.0, 0.4, dCut)) * (1.0 - step(0.999, uBuild));`,
      );
  };
  material.customProgramCacheKey = () => "piece-build";
  return material;
}

/**
 * El rey protagonista, fuera de las mallas instanciadas para tener su propia
 * coreografía:
 *  - se materializa al cargar, recorrido por una línea de luz;
 *  - lo rodea un halo de ocho casillas (sus ocho direcciones posibles);
 *  - gira con intención (un cuarto de vuelta, una pausa), sigue al cursor
 *    con un resorte y se eleva si el cursor se le acerca;
 *  - baja a e1 con un giro y, al posarse, una onda recorre el tablero;
 *  - en el final, el halo vuelve a rodearlo en el centro del tablero.
 */
export function HeroKing({
  geometry,
  ivory,
  felt,
}: {
  geometry: PieceGeometry;
  ivory: THREE.MeshStandardMaterial;
  felt: THREE.MeshStandardMaterial;
}) {
  const uniforms = useMemo<Uniforms>(
    () => ({ uBuild: { value: 0 }, uEdge: { value: EDGE.clone() }, uH: { value: KING_H }, uGlow: { value: 7 } }),
    [],
  );
  const mats = useMemo(
    () => ({ body: withBuild(ivory.clone(), uniforms), accent: withBuild(felt.clone(), uniforms) }),
    [ivory, felt, uniforms],
  );
  useEffect(
    () => () => {
      mats.body.dispose();
      mats.accent.dispose();
    },
    [mats],
  );

  const halo = useMemo(() => {
    const g = new THREE.RingGeometry(0.17, 0.188, 4, 1);
    g.rotateZ(Math.PI / 4);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({
      // Latón apagado: el halo acompaña, no compite con la pieza.
      color: "#c9ad7e",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    return { g, m };
  }, []);
  useEffect(
    () => () => {
      halo.g.dispose();
      halo.m.dispose();
    },
    [halo],
  );

  const group = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Mesh>(null!);
  const accent = useRef<THREE.Mesh>(null!);
  const haloMesh = useRef<THREE.InstancedMesh>(null!);
  const buildLight = useRef<THREE.PointLight>(null!);

  const st = useMemo(
    () => ({
      pose: { x: 0, y: 0, z: 0, rotY: 0 } as Pose,
      e: new THREE.Euler(0, 0, 0, "YXZ"),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(),
      proj: new THREE.Vector3(),
      // Resortes: inclinación X/Z, mirada (giro) y elevación por cercanía.
      tilt: { x: 0, z: 0, vx: 0, vz: 0 },
      look: { v: 0, vel: 0 },
      near: 0,
      prevKd: 0,
      landedAt: -10,
    }),
    [],
  );

  useFrame(({ clock, camera }, delta) => {
    const s = sceneState;
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 1 / 30);
    const motion = s.reducedMotion ? 0 : 1;
    const build = s.reducedMotion ? 1 : s.kingBuild;
    uniforms.uBuild.value = build;

    const kd = easeInOut(clamp01(s.kingDescend));
    const free = 1 - kd; // cuánto está "suspendido" (capítulo I)

    // ── Giro deliberado: un cuarto de vuelta cada 5,5 s, con pausa. ──
    const SEG = 5.5;
    const k = Math.floor(t / SEG);
    const f = (t % SEG) / SEG;
    const turn = easeInOut(smooth(0.5, 1, f));
    const idle = ((k + turn) * Math.PI) / 2 * motion + Math.sin(t * 0.6) * 0.04 * motion;

    // ── Cursor: cercanía en pantalla y resortes de inclinación y mirada. ──
    st.proj.copy(heroPosition).project(camera);
    const dist = Math.hypot(st.proj.x - s.pointer.x, (st.proj.y - s.pointer.y) * 0.8);
    const nearTarget = motion * free * smooth(0.5, 0.12, dist);
    st.near += (nearTarget - st.near) * Math.min(1, dt * 4);

    const K = 38;
    const C = 7.5; // subamortiguado: un leve vaivén al soltar
    const tx = s.pointer.y * -0.16 * free * motion;
    const tz = s.pointer.x * -0.16 * free * motion;
    st.tilt.vx += ((tx - st.tilt.x) * K - st.tilt.vx * C) * dt;
    st.tilt.vz += ((tz - st.tilt.z) * K - st.tilt.vz * C) * dt;
    st.tilt.x += st.tilt.vx * dt;
    st.tilt.z += st.tilt.vz * dt;
    const lookTarget = s.pointer.x * 0.45 * free * motion;
    st.look.vel += ((lookTarget - st.look.v) * 22 - st.look.vel * 6) * dt;
    st.look.v += st.look.vel * dt;

    // ── Pose ──
    const pose = gamePose(HERO.id, HERO.home, s.moves, st.pose);
    const breath = Math.sin(t * 0.9) * 0.05 * motion;
    // Mientras se construye, sube desde un poco más abajo.
    const rise = (1 - easeInOut(build)) * -0.35;
    const hy = HOVER.y + breath + rise + st.near * 0.16;
    let x = HOVER.x + (pose.x - HOVER.x) * kd;
    let z = HOVER.z + (pose.z - HOVER.z) * kd;
    let y = hy + (pose.y - hy) * kd + Math.sin(Math.PI * kd) * 0.55;
    // Media vuelta de floritura durante el descenso.
    let rotY = shortestAngle(idle + st.look.v, pose.rotY, kd) + Math.sin(Math.PI * kd) * Math.PI * 0.6 * motion;

    // Aterrizaje en e1: rebote mínimo y onda en el tablero.
    if (st.prevKd < 0.985 && kd >= 0.985) {
      st.landedAt = t;
      s.kingLandedAt = t;
    }
    st.prevKd = kd;
    const since = t - st.landedAt;
    if (since < 1.2 && kd > 0.98 && motion) y += Math.exp(-since * 7) * Math.sin(since * 26) * 0.035;

    // Capítulos IV–V: al centro del tablero.
    const g = easeInOut(clamp01(s.gather * 1.4));
    if (g > 0) {
      x *= 1 - g;
      z *= 1 - g;
      y = y * (1 - g) + Math.sin(Math.PI * g) * 0.9 + s.finale * 0.08;
      rotY = shortestAngle(rotY, 0, g) + ((t * 0.12 * motion) % (Math.PI * 2)) * s.finale;
    }

    st.e.set(st.tilt.x, rotY, st.tilt.z);
    group.current.position.set(x, y, z);
    group.current.rotation.copy(st.e);
    heroPosition.set(x, y + 0.75, z);
    const shadows = build > 0.98;
    body.current.castShadow = shadows;
    if (accent.current) accent.current.castShadow = shadows;

    // Luz que acompaña la línea de construcción.
    const building = build > 0.001 && build < 0.999 ? 1 : 0;
    buildLight.current.intensity = building * 3.2 * Math.sin(Math.PI * build) + st.near * 0.8;
    buildLight.current.position.set(x, y + build * (KING_H + 0.1) - 0.05, z);

    // ── Halo de ocho casillas ──
    const hm = haloMesh.current;
    const idleHalo = free * smooth(0.55, 1, build) * (1 - g);
    const finHalo = s.finale;
    halo.m.opacity = Math.max(idleHalo * (0.2 + st.near * 0.25), finHalo * 0.4);
    hm.visible = halo.m.opacity > 0.005;
    if (hm.visible) {
      const spin = t * (0.18 + st.near * 0.5) * motion;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + spin;
        let hx: number, hy2: number, hz: number, sc: number, rot: number;
        if (finHalo > idleHalo) {
          // En el tablero, alrededor del rey.
          const r = 1.25;
          hx = x + Math.cos(a) * r;
          hz = z + Math.sin(a) * r;
          hy2 = 0.012;
          sc = 2.1 + Math.sin(t * 1.4 + i) * 0.08 * motion;
          rot = -a;
        } else {
          // Suspendidas alrededor de la base; se abren al descender.
          const r = 0.82 + kd * 2.5 + st.near * 0.12;
          hx = x + Math.cos(a) * r;
          hz = z + Math.sin(a) * r;
          hy2 = y + 0.06 + Math.sin(t * 1.3 + i * 0.8) * 0.06 * motion - kd * 1.2;
          sc = 1 - kd * 0.6;
          rot = -a + t * 0.7 * motion;
        }
        st.q.setFromEuler(st.e.set(0, rot, 0));
        st.p.set(hx, hy2, hz);
        st.s.setScalar(Math.max(0.0001, sc));
        st.m.compose(st.p, st.q, st.s);
        hm.setMatrixAt(i, st.m);
      }
      hm.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={group}>
        <mesh ref={body} geometry={geometry.body} material={mats.body} receiveShadow />
        {geometry.accent && <mesh ref={accent} geometry={geometry.accent} material={mats.accent} />}
      </group>
      <instancedMesh ref={haloMesh} args={[halo.g, halo.m, 8]} frustumCulled={false} />
      <pointLight ref={buildLight} color="#ffbf6a" distance={3.2} decay={2} intensity={0} />
    </>
  );
}
