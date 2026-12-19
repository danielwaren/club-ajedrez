"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { buildPieceGeometries, type PieceGeometry } from "@/lib/pieces-geometry";
import { usePieceModels } from "./pieceModels";
import { grainTextures } from "./textures";
import {
  HERO_ID,
  PIECES,
  RING_ORDER,
  clamp01,
  easeInOut,
  easeOut,
  gamePose,
  sq,
  type Piece,
  type PieceType,
  type Pose,
  type Side,
} from "@/lib/chess";
import { FLOOR_Y } from "./Board";
import { HeroKing } from "./HeroKing";
import { HeroArmy } from "./HeroArmy";

const TYPES: PieceType[] = ["p", "r", "n", "b", "q", "k"];
const SIDES: Side[] = ["w", "b"];
const RING_RADIUS = 7.1;

export { heroPosition } from "./HeroKing";

type Slot = { piece: Piece; mesh: number; index: number; accentIndex: number; delay: number; seed: number; ring: number };

const shortestAngle = (a: number, b: number, t: number) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

/** Piezas con los modelos Staunton de Blender (GLB). Suspende mientras cargan. */
export function ModelPieces({ tier }: { tier: Tier }) {
  const geometries = usePieceModels(tier);
  return <Pieces tier={tier} geometries={geometries} />;
}

/** Respaldo: geometría procedural, si los modelos no se pueden descargar. */
export function ProceduralPieces({ tier }: { tier: Tier }) {
  const geometries = useMemo(() => buildPieceGeometries(tier), [tier]);
  useEffect(
    () => () => {
      Object.values(geometries).forEach((g) => {
        g.body.dispose();
        g.accent?.dispose();
      });
    },
    [geometries],
  );
  return <Pieces tier={tier} geometries={geometries} />;
}

export function Pieces({ tier, geometries }: { tier: Tier; geometries: Record<PieceType, PieceGeometry> }) {

  const gl = useThree((st) => st.gl);
  const materials = useMemo(() => {
    const physical = tier === "high";
    const aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    const iv = grainTextures("ivory", aniso);
    const eb = grainTextures("ebony", aniso);
    // Marfil envejecido: veta cálida, barniz satinado (no espejo) y un leve terciopelo.
    const ivory = physical
      ? new THREE.MeshPhysicalMaterial({
          color: "#f6ead2",
          map: iv.map,
          roughness: 0.4,
          roughnessMap: iv.roughMap,
          bumpMap: iv.roughMap,
          bumpScale: 0.28,
          clearcoat: 0.42,
          clearcoatRoughness: 0.3,
          sheen: 0.22,
          sheenRoughness: 0.7,
          sheenColor: new THREE.Color("#f3dfbd"),
          specularIntensity: 0.5,
        })
      : new THREE.MeshStandardMaterial({ color: "#f6ead2", map: iv.map, roughness: 0.42, roughnessMap: iv.roughMap });
    const ebony = physical
      ? new THREE.MeshPhysicalMaterial({
          color: "#ffffff",
          map: eb.map,
          roughness: 0.36,
          roughnessMap: eb.roughMap,
          bumpMap: eb.roughMap,
          bumpScale: 0.3,
          clearcoat: 0.85,
          clearcoatRoughness: 0.16,
          specularIntensity: 0.55,
        })
      : new THREE.MeshStandardMaterial({ color: "#ffffff", map: eb.map, roughness: 0.3, roughnessMap: eb.roughMap, metalness: 0.05 });
    // Fieltro verde de billar bajo la peana: un filo apenas visible, como en los juegos de club.
    const felt = physical
      ? new THREE.MeshPhysicalMaterial({ color: "#16271d", roughness: 1, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color("#3d5c47") })
      : new THREE.MeshStandardMaterial({ color: "#16271d", roughness: 1 });
    return { w: ivory, b: ebony, felt, textures: [iv.map, iv.roughMap, eb.map, eb.roughMap] };
  }, [tier, gl]);
  useEffect(
    () => () => {
      [materials.w, materials.b, materials.felt].forEach((m) => m.dispose());
      materials.textures.forEach((t) => t.dispose());
    },
    [materials],
  );

  /* Agrupa las piezas: una malla instanciada por tipo y color,
     y una malla de fieltro por tipo. */
  const { groups, accentCounts, slots } = useMemo(() => {
    const groups: { type: PieceType; side: Side; count: number }[] = [];
    const accentCounts: Record<PieceType, number> = { p: 0, r: 0, n: 0, b: 0, q: 0, k: 0 };
    const slots: Slot[] = [];
    TYPES.forEach((type) =>
      SIDES.forEach((side) => {
        const list = PIECES.filter((p) => p.type === type && p.side === side);
        const mesh = groups.length;
        groups.push({ type, side, count: list.length });
        list.forEach((piece, index) => {
          const [x, z] = sq(piece.home);
          // Ola de aparición: del centro hacia fuera, con leve azar.
          const seed = ((x * 7.13 + z * 3.71) % 1 + 1) % 1;
          const delay = (Math.hypot(x, z * 1.3) / 6.4) * 0.55 + seed * 0.08;
          slots.push({
            piece,
            mesh,
            index,
            accentIndex: accentCounts[type]++,
            delay,
            seed,
            ring: RING_ORDER.indexOf(piece.id),
          });
        });
      }),
    );
    return { groups, accentCounts, slots };
  }, []);

  const bodyRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const accentRefs = useRef<Partial<Record<PieceType, THREE.InstancedMesh | null>>>({});

  const tmp = useMemo(
    () => ({
      pose: { x: 0, y: 0, z: 0, rotY: 0 } as Pose,
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(0, 0, 0, "YXZ"),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(1, 1, 1),
      pointer: new THREE.Vector3(),
      ray: new THREE.Raycaster(),
      plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
      ndc: new THREE.Vector2(),
      pointerOn: 0,
      hover: new Float32Array(32),
    }),
    [],
  );

  useFrame(({ clock, camera }, delta) => {
    const s = sceneState;
    const t = clock.elapsedTime;
    const motion = s.reducedMotion ? 0 : 1;

    // Punto del tablero bajo el cursor (las piezas cercanas reaccionan).
    tmp.ndc.set(s.pointer.x, s.pointer.y);
    tmp.ray.setFromCamera(tmp.ndc, camera);
    const hit = tmp.ray.ray.intersectPlane(tmp.plane, tmp.pointer);
    tmp.pointerOn = hit && motion ? 1 : 0;

    slots.forEach((slot, i) => {
      const { piece } = slot;
      const pose = gamePose(piece.id, piece.home, s.moves, tmp.pose);
      let { x, y, z, rotY } = pose;
      // Caballos y alfiles (hocico y corte de la mitra, hacia +X en el modelo) miran al rival.
      let baseRot = piece.type === "n" || piece.type === "b" ? (piece.side === "w" ? Math.PI / 2 : -Math.PI / 2) : 0;
      if (piece.type === "n") baseRot += piece.side === "w" ? -0.35 : 0.35;
      rotY += baseRot;
      let tiltX = 0;
      let tiltZ = 0;
      let scale = 1;

      if (piece.id === HERO_ID) {
        // El rey protagonista lo dibuja HeroKing; aquí su instancia queda oculta.
        scale = 0;
      } else {
        // Capítulo II: cada pieza baja desde la penumbra y se posa con peso,
        // sin giros ni rebotes (una mano que coloca el juego).
        const a = clamp01((s.assemble - slot.delay) / 0.4);
        const ea = easeOut(a);
        scale = a > 0.0005 ? 1 : 0;
        y += (1 - ea) * (1.6 + slot.seed * 0.9);
        rotY += (1 - ea) * (slot.seed - 0.5) * 0.4;

        // Capítulo IV: forman el círculo de la comunidad.
        if (s.gather > 0) {
          const g = easeInOut(clamp01((s.gather - (slot.ring / RING_ORDER.length) * 0.35) / 0.65));
          if (g > 0) {
            const angle = (slot.ring / RING_ORDER.length) * Math.PI * 2 + Math.PI / 2;
            const rx = Math.cos(angle) * RING_RADIUS;
            const rz = Math.sin(angle) * RING_RADIUS;
            // Parten de donde terminó la partida (las capturadas, desde la mesa).
            x += (rx - x) * g;
            z += (rz - z) * g;
            y += (FLOOR_Y - y) * g + Math.sin(Math.PI * g) * 1.6;
            // La parte "frontal" (+X local) mira al centro.
            const face = Math.atan2(rz, -rx);
            rotY = shortestAngle(rotY, face, g);
          }
        }

        // Reacción sutil al cursor: se elevan y se inclinan apenas.
        if (tmp.pointerOn && s.assemble > 0.95 && s.gather < 0.02) {
          const d = Math.hypot(x - tmp.pointer.x, z - tmp.pointer.z);
          const target = Math.max(0, 1 - d / 1.3);
          tmp.hover[i] += (target - tmp.hover[i]) * Math.min(1, delta * 6);
        } else {
          tmp.hover[i] += (0 - tmp.hover[i]) * Math.min(1, delta * 4);
        }
        const h = tmp.hover[i];
        if (h > 0.001) {
          y += h * 0.07;
          tiltX = (z - tmp.pointer.z) * h * 0.06;
          tiltZ = -(x - tmp.pointer.x) * h * 0.06;
        }
      }

      tmp.e.set(tiltX, rotY, tiltZ);
      tmp.q.setFromEuler(tmp.e);
      tmp.p.set(x, y, z);
      tmp.s.setScalar(scale);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);

      bodyRefs.current[slot.mesh]?.setMatrixAt(slot.index, tmp.m);
      accentRefs.current[piece.type]?.setMatrixAt(slot.accentIndex, tmp.m);
    });

    bodyRefs.current.forEach((m) => {
      if (m) m.instanceMatrix.needsUpdate = true;
    });
    Object.values(accentRefs.current).forEach((m) => {
      if (m) m.instanceMatrix.needsUpdate = true;
    });
  });

  return (
    <group>
      <HeroKing geometry={geometries.k} ivory={materials.w} felt={materials.felt} />
      <HeroArmy geometries={geometries} ivory={materials.w} accent={materials.felt} />
      {groups.map((g, i) => (
        <instancedMesh
          key={`${g.type}${g.side}`}
          ref={(el) => {
            bodyRefs.current[i] = el;
          }}
          args={[geometries[g.type].body, materials[g.side], g.count]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
      ))}
      {TYPES.map((type) =>
        geometries[type].accent ? (
          <instancedMesh
            key={`accent-${type}`}
            ref={(el) => {
              accentRefs.current[type] = el;
            }}
            args={[geometries[type].accent!, materials.felt, accentCounts[type]]}
            castShadow
            frustumCulled={false}
          />
        ) : null,
      )}
    </group>
  );
}
