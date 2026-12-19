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
    () => ({ pos: new THREE.Vector3(), target: new THREE.Vector3(), sPos: new THREE.Vector3(), sTarget: new THREE.Vector3(), init: false, dir: new THREE.Vector3(), par: new THREE.Vector2(), ox: NaN, oy: NaN }),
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

    // Capítulo I: el rey se encuadra centrado en el hueco libre entre el encabezado
    // y el texto (medido en el DOM), con un tamaño proporcional a ese hueco.
    const heroW = 1 - Math.min(1, Math.max(0, s.heroOut));
    const fTop = s.heroFrame.top * size.height;
    const fBot = s.heroFrame.bottom * size.height;
    const avail = Math.max(140, fBot - fTop);
    const centerY = (fTop + fBot) / 2;

    // Desplazamiento de lente: en horizontal la escena se corre al lado opuesto del texto;
    // en vertical sube para dejar el texto abajo.
    const ox = portrait > 0 ? 0 : -s.shift * size.width;
    const oyStory = portrait > 0 ? size.height * 0.2 : 0;
    const oy = Math.round(oyStory + (size.height / 2 - centerY - oyStory) * heroW);
    if (!(Math.abs(ox - tmp.ox) <= 0.5 && Math.abs(oy - tmp.oy) <= 0.5)) {
      tmp.ox = ox;
      tmp.oy = oy;
      cam.setViewOffset(size.width, size.height, ox, oy, size.width, size.height);
    }

    tmp.target.set(s.target.x, s.target.y, s.target.z);
    tmp.pos.set(s.cam.x, s.cam.y, s.cam.z);
    tmp.dir.subVectors(tmp.pos, tmp.target);
    let dist = 1 + (portrait > 0 ? Math.min(portrait, 1.4) * 0.38 : 0);
    if (heroW > 0) {
      // Distancia a la que el rey (≈1,55 de alto) mide el 78 % del hueco.
      const d = tmp.dir.length() * dist;
      const need = (1.55 * size.height) / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * avail * 0.78);
      const ratio = Math.min(1.9, Math.max(0.75, need / d));
      dist *= 1 + (ratio - 1) * heroW;
    }
    tmp.dir.multiplyScalar(dist);
    tmp.pos.addVectors(tmp.target, tmp.dir);

    // Paralaje: la cámara "respira" con el cursor.
    const k = s.reducedMotion ? 0 : 1;
    tmp.par.x += (s.pointer.x * k - tmp.par.x) * Math.min(1, delta * 2.5);
    tmp.par.y += (s.pointer.y * k - tmp.par.y) * Math.min(1, delta * 2.5);
    tmp.pos.x += tmp.par.x * 0.45;
    tmp.pos.y += tmp.par.y * 0.25;

    // Amortiguación: la cámara persigue su posición ideal con suavidad, así los
    // cambios de dirección entre cuadros clave no se notan como tirones.
    if (!tmp.init || s.reducedMotion) {
      tmp.sPos.copy(tmp.pos);
      tmp.sTarget.copy(tmp.target);
      tmp.init = true;
    } else {
      const a = 1 - Math.exp(-Math.min(delta, 0.1) * 6);
      tmp.sPos.lerp(tmp.pos, a);
      tmp.sTarget.lerp(tmp.target, a);
    }
    cam.position.copy(tmp.sPos);
    cam.lookAt(tmp.sTarget);
  });

  return null;
}
