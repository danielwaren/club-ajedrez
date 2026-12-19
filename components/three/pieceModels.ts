"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type * as THREE from "three";
import type { PieceType } from "@/lib/chess";
import type { PieceGeometry } from "@/lib/pieces-geometry";
import type { Tier } from "@/lib/quality";

/**
 * Piezas Staunton modeladas en Blender (blender/piezas.py → public/models/chess).
 * Cada GLB trae dos mallas: "body" (cuerpo) y "felt" (fieltro de la base), con
 * compresión Draco; el decodificador se sirve desde /draco (copiado de three).
 * Calidad cinematográfica: versión completa; calidad optimizada: "-lite".
 */
const FILES: Record<PieceType, string> = { k: "king", q: "queen", b: "bishop", n: "knight", r: "rook", p: "pawn" };
export const PIECE_TYPES: PieceType[] = ["p", "r", "n", "b", "q", "k"];
export const DRACO_PATH = "/draco/";

export const modelUrl = (t: PieceType, tier: Tier) => `/models/chess/${FILES[t]}${tier === "high" ? "" : "-lite"}.glb`;

/** Empieza a descargar los modelos antes de que la escena los pida. */
export function preloadPieceModels(tier: Tier) {
  PIECE_TYPES.forEach((t) => useGLTF.preload(modelUrl(t, tier), DRACO_PATH));
}

type Loaded = { scene: THREE.Object3D };

/** Geometrías de las seis piezas a partir de los GLB (suspende hasta que cargan). */
export function usePieceModels(tier: Tier): Record<PieceType, PieceGeometry> {
  const urls = PIECE_TYPES.map((t) => modelUrl(t, tier));
  const gltfs = useGLTF(urls, DRACO_PATH) as unknown as Loaded[];
  return useMemo(() => {
    const out = {} as Record<PieceType, PieceGeometry>;
    PIECE_TYPES.forEach((t, i) => {
      let body: THREE.BufferGeometry | null = null;
      let felt: THREE.BufferGeometry | null = null;
      gltfs[i].scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (mesh.name.startsWith("felt")) felt = mesh.geometry;
        else body = mesh.geometry;
      });
      if (!body) throw new Error(`Modelo sin cuerpo: ${urls[i]}`);
      const b = body as THREE.BufferGeometry;
      b.computeBoundingBox();
      b.computeBoundingSphere();
      out[t] = { body: b, accent: felt };
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltfs]);
}
