"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { TABLE_Y } from "@/lib/chess";
import { DRACO_PATH } from "./pieceModels";

/**
 * El club alrededor del tablero, discreto y en penumbra:
 *  - reloj de ajedrez de nogal y latón (Blender: blender/ambiente.py);
 *  - dos lámparas de biblioteca, que se encienden en el capítulo IV;
 *  - una biblioteca al fondo, desenfocada por la niebla y la profundidad de campo.
 * Nada compite con las piezas: son objetos oscuros que solo captan algún brillo.
 */
const CLOCK_URL = "/models/env/reloj.glb";
const LAMP_URL = "/models/env/lampara.glb";

export const LAMPS: Array<{ pos: [number, number, number]; scale: number }> = [
  { pos: [-8.4, TABLE_Y, -1.8], scale: 1.15 },
  { pos: [7.6, TABLE_Y, -6.2], scale: 1.15 },
];
/** Altura de la bombilla sobre la base de la lámpara (modelo). */
export const BULB_Y = 2.5;

type Loaded = { scene: THREE.Object3D };

/** Materiales físicos de la web según el nombre del material de Blender. */
function useEnvMaterials(tier: Tier) {
  const mats = useMemo(() => {
    const phys = tier === "high";
    const walnut = phys
      ? new THREE.MeshPhysicalMaterial({ color: "#3a2214", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 })
      : new THREE.MeshStandardMaterial({ color: "#3a2214", roughness: 0.42 });
    return {
      nogal: walnut,
      laton: new THREE.MeshStandardMaterial({ color: "#9c7a45", metalness: 1, roughness: 0.34 }),
      esfera: new THREE.MeshStandardMaterial({ color: "#e4d8bd", roughness: 0.5 }),
      negro: new THREE.MeshStandardMaterial({ color: "#0b0b0b", roughness: 0.4 }),
      rojo: new THREE.MeshStandardMaterial({ color: "#6b1410", roughness: 0.5 }),
      tela: new THREE.MeshStandardMaterial({ color: "#6e5233", roughness: 0.95, side: THREE.DoubleSide, emissive: "#ffb36b", emissiveIntensity: 0 }),
      bombilla: new THREE.MeshBasicMaterial({ color: "#ffd9a6", toneMapped: true }),
    };
  }, [tier]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

function dress(scene: THREE.Object3D, mats: Record<string, THREE.Material>) {
  const root = scene.clone(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material) => mats[m.name] ?? m;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return root;
}

export function ClubRoom({ tier }: { tier: Tier }) {
  const [clock, lamp] = useGLTF([CLOCK_URL, LAMP_URL], DRACO_PATH) as unknown as Loaded[];
  const mats = useEnvMaterials(tier);
  const clockObj = useMemo(() => dress(clock.scene, mats), [clock, mats]);
  const lampObjs = useMemo(() => LAMPS.map(() => dress(lamp.scene, mats)), [lamp, mats]);

  const room = useRef<THREE.Group>(null!);
  useFrame(() => {
    const s = sceneState;
    // Capítulo I es misterio: el club aparece cuando el tablero emerge.
    room.current.visible = s.reveal > 0.02;
    // Las lámparas "se encienden" con la escena cálida (IV) y quedan tenues en V.
    const on = Math.max(s.warm, s.finale * 0.5) * s.reveal;
    (mats.tela as THREE.MeshStandardMaterial).emissiveIntensity = 0.06 + on * 0.5;
    (mats.bombilla as THREE.MeshBasicMaterial).color.setScalar(0.15 + on * 0.85).multiply(BULB);
  });

  return (
    <group ref={room} visible={false}>
      {/* Reloj junto al tablero, del lado de las blancas, mirando a la cámara. */}
      <primitive object={clockObj} position={[6.3, TABLE_Y, -1.9]} rotation-y={-0.5} />
      {LAMPS.map((l, i) => (
        <primitive key={i} object={lampObjs[i]} position={l.pos} scale={l.scale} />
      ))}
      <Library tier={tier} />
    </group>
  );
}
const BULB = new THREE.Color("#ffd9a6");

/** Biblioteca de fondo: estanterías de nogal y lomos de cuero (una malla instanciada). */
function Library({ tier }: { tier: Tier }) {
  const books = useRef<THREE.InstancedMesh>(null!);
  const shelves = useRef<THREE.InstancedMesh>(null!);
  const layout = useMemo(() => {
    const rows = tier === "high" ? 7 : 5;
    const width = 30;
    const items: Array<{ x: number; y: number; w: number; h: number; d: number; c: THREE.Color; lean: number }> = [];
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const leather = ["#3b1d14", "#2a2418", "#1d2a22", "#4a3220", "#2b1a1a", "#3d3526", "#1f1e24", "#54402a"].map((c) => new THREE.Color(c));
    for (let r = 0; r < rows; r++) {
      const base = TABLE_Y + 0.4 + r * 1.35;
      let x = -width / 2;
      while (x < width / 2) {
        // Huecos ocasionales y grupos de libros de alturas parecidas.
        if (rand() < 0.04) {
          x += 0.5 + rand() * 0.8;
          continue;
        }
        const w = 0.07 + rand() * 0.1;
        const h = 0.8 + rand() * 0.35;
        const c = leather[Math.floor(rand() * leather.length)].clone().multiplyScalar(0.7 + rand() * 0.5);
        const lean = rand() < 0.03 ? 0.2 : 0;
        items.push({ x: x + w / 2, y: base + h / 2, w, h, d: 0.55 + rand() * 0.15, c, lean });
        x += w + 0.004;
      }
    }
    return { items, rows, width };
  }, [tier]);

  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    layout.items.forEach((b, i) => {
      e.set(0, 0, b.lean);
      q.setFromEuler(e);
      p.set(b.x, b.y, 0);
      sc.set(b.w, b.h, b.d);
      books.current.setMatrixAt(i, m.compose(p, q, sc));
      books.current.setColorAt(i, b.c);
    });
    books.current.instanceMatrix.needsUpdate = true;
    if (books.current.instanceColor) books.current.instanceColor.needsUpdate = true;
    for (let r = 0; r <= layout.rows; r++) {
      p.set(0, TABLE_Y + 0.38 + r * 1.35 - 0.04, 0);
      sc.set(layout.width + 0.6, 0.08, 0.8);
      shelves.current.setMatrixAt(r, m.compose(p, q.identity(), sc));
    }
    shelves.current.instanceMatrix.needsUpdate = true;
  }, [layout]);

  const geo = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const bookMat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.75 }), []);
  const shelfMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#21140c", roughness: 0.6 }), []);
  const SHELF = useMemo(() => new THREE.Color("#21140c"), []);
  // Sale de la penumbra con el tablero (II) y gana algo de presencia con la luz cálida (IV).
  useFrame(() => {
    const k = THREE.MathUtils.smoothstep(sceneState.reveal, 0.3, 1) * (0.75 + 0.25 * sceneState.warm);
    bookMat.color.setScalar(k);
    shelfMat.color.copy(SHELF).multiplyScalar(k);
  });
  useEffect(() => () => [geo, bookMat, shelfMat].forEach((x) => x.dispose()), [geo, bookMat, shelfMat]);

  return (
    // Muy al fondo: la niebla y el desenfoque la dejan en una sugerencia.
    <group position={[0, 0, -15]}>
      <instancedMesh ref={books} args={[geo, bookMat, layout.items.length]} frustumCulled={false} />
      <instancedMesh ref={shelves} args={[geo, shelfMat, layout.rows + 1]} frustumCulled={false} />
    </group>
  );
}

export function preloadClubRoom() {
  useGLTF.preload([CLOCK_URL, LAMP_URL], DRACO_PATH);
}
