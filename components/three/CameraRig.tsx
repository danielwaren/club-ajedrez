"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneState } from "@/lib/scene-state";

/**
 * Cámara guiada por la línea de tiempo (sceneState.cam / target),
 * con un leve paralaje del cursor y corrección para pantallas verticales.
 */
export function CameraRig() {
  const tmp = useMemo(
    () => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), dir: new THREE.Vector3(), par: new THREE.Vector2(), ox: NaN, oy: NaN }),
    [],
  );

  useFrame(({ camera, size }, delta) => {
    const s = sceneState;
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;

    // En vertical se abre el plano y se aleja la cámara para que el tablero quepa.
    const portrait = aspect < 1 ? 1 / aspect - 1 : 0;
    const fov = 34 + Math.min(portrait, 1.4) * 9;
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // Desplazamiento de lente: en horizontal la escena se corre al lado opuesto del texto;
    // en vertical sube para dejar el texto abajo.
    const ox = portrait > 0 ? 0 : -s.shift * size.width;
    // Al inicio (rey suspendido) un poco más arriba, para que no lo tape el título.
    const lift = 0.2 + 0.07 * (1 - Math.min(1, Math.max(0, s.kingDescend)));
    const oy = portrait > 0 ? Math.round(size.height * lift) : 0;
    if (!(Math.abs(ox - tmp.ox) <= 0.5 && Math.abs(oy - tmp.oy) <= 0.5)) {
      tmp.ox = ox;
      tmp.oy = oy;
      cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
    }

    tmp.target.set(s.target.x, s.target.y, s.target.z);
    tmp.pos.set(s.cam.x, s.cam.y, s.cam.z);
    if (portrait > 0) {
      tmp.dir.subVectors(tmp.pos, tmp.target).multiplyScalar(1 + Math.min(portrait, 1.4) * 0.38);
      tmp.pos.addVectors(tmp.target, tmp.dir);
    }

    // Paralaje: la cámara "respira" con el cursor.
    const k = s.reducedMotion ? 0 : 1;
    tmp.par.x += (s.pointer.x * k - tmp.par.x) * Math.min(1, delta * 2.5);
    tmp.par.y += (s.pointer.y * k - tmp.par.y) * Math.min(1, delta * 2.5);
    tmp.pos.x += tmp.par.x * 0.45;
    tmp.pos.y += tmp.par.y * 0.25;

    cam.position.copy(tmp.pos);
    cam.lookAt(tmp.target);
  });

  return null;
}
