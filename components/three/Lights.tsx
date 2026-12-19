"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { heroPosition } from "./Pieces";

/**
 * Iluminación de estudio: un foco que sigue al rey, un cenital con sombras,
 * contraluz frío, luz cálida para la comunidad y un destello dorado bajo el cursor.
 * Los reflejos vienen de un entorno de "softboxes" generado en la GPU (sin HDR externo).
 */
export function Lights({ tier }: { tier: Tier }) {
  const scene = useThree((s) => s.scene);
  const hero = useRef<THREE.SpotLight>(null!);
  const key = useRef<THREE.SpotLight>(null!);
  const rim = useRef<THREE.DirectionalLight>(null!);
  const warmA = useRef<THREE.PointLight>(null!);
  const warmB = useRef<THREE.PointLight>(null!);
  const cursor = useRef<THREE.PointLight>(null!);
  const heroFill = useRef<THREE.PointLight>(null!);
  const heroRim = useRef<THREE.SpotLight>(null!);
  const heroTarget = useMemo(() => new THREE.Object3D(), []);
  const keyTarget = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(
    () => ({ ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6), hit: new THREE.Vector3() }),
    [],
  );

  useEffect(() => {
    scene.add(heroTarget, keyTarget);
    hero.current.target = heroTarget;
    heroRim.current.target = heroTarget;
    key.current.target = keyTarget;
    return () => {
      scene.remove(heroTarget, keyTarget);
    };
  }, [scene, heroTarget, keyTarget]);

  useFrame(({ camera }, delta) => {
    const s = sceneState;
    const intro = s.intro;

    heroTarget.position.copy(heroPosition);
    hero.current.position.set(heroPosition.x + 1.6, heroPosition.y + 4.2, heroPosition.z + 2.4);
    hero.current.intensity = (55 + s.finale * 12 + s.kingFocus * 40) * intro;

    // Retrato del rey en el capítulo I: relleno cálido de lado y contraluz que
    // dibuja su silueta contra el fondo. Se apagan cuando baja al tablero.
    const free = 1 - THREE.MathUtils.clamp(s.kingDescend * 1.4, 0, 1);
    heroFill.current.position.set(heroPosition.x - 1.9, heroPosition.y + 0.3, heroPosition.z + 1.5);
    heroFill.current.intensity = 5.5 * free * intro;
    heroRim.current.position.set(heroPosition.x + 0.9, heroPosition.y + 2.2, heroPosition.z - 2.8);
    heroRim.current.intensity = 60 * free * intro;

    key.current.intensity = 150 * s.reveal * (1 - s.finale * 0.35) * (1 - s.warm * 0.25);
    rim.current.intensity = (0.6 + 1.6 * s.reveal) * intro;
    warmA.current.intensity = 70 * s.warm + s.finale * 30;
    warmB.current.intensity = 45 * s.warm;

    // Luz dorada que sigue al cursor sobre el tablero.
    tmp.ndc.set(s.pointer.x, s.pointer.y);
    tmp.ray.setFromCamera(tmp.ndc, camera);
    if (tmp.ray.ray.intersectPlane(tmp.plane, tmp.hit)) {
      tmp.hit.x = THREE.MathUtils.clamp(tmp.hit.x, -5, 5);
      tmp.hit.z = THREE.MathUtils.clamp(tmp.hit.z, -5, 5);
      cursor.current.position.lerp(tmp.hit, Math.min(1, delta * 4));
    }
    cursor.current.intensity = s.reducedMotion ? 0 : 3.2 * s.reveal * (1 - s.gather);

    scene.environmentIntensity = (0.14 + 0.38 * s.reveal + 0.2 * s.finale + 0.26 * free) * intro;
  });

  const shadowSize = tier === "high" ? 2048 : 1024;

  return (
    <>
      <color attach="background" args={["#060606"]} />
      <fog attach="fog" args={["#060606", 15, 38]} />
      <hemisphereLight args={["#ffffff", "#000000", 0.04]} />

      <spotLight
        ref={hero}
        angle={0.32}
        penumbra={0.85}
        distance={14}
        decay={2}
        color="#fff4e2"
        castShadow={tier === "high"}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
      <spotLight
        ref={key}
        position={[3.5, 12, 6]}
        angle={0.62}
        penumbra={0.7}
        distance={30}
        decay={2}
        color="#fff8ef"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.02}
      />
      <directionalLight ref={rim} position={[-4, 6, -10]} color="#c9d4ff" />
      <pointLight ref={warmA} position={[-7, 3, 5]} color="#ffad5c" distance={22} decay={1.6} />
      <pointLight ref={warmB} position={[7, 2.5, -6]} color="#ff9a4d" distance={20} decay={1.6} />
      <pointLight ref={heroFill} color="#ffc98f" distance={5} decay={2} />
      <spotLight ref={heroRim} angle={0.45} penumbra={1} distance={8} decay={2} color="#e9eeff" />
      <pointLight ref={cursor} position={[0, 0.6, 0]} color="#e7b866" distance={3.2} decay={2} />

      <Environment resolution={tier === "high" ? 256 : 128} frames={1} background={false}>
        <Lightformer form="rect" intensity={2.2} color="#fff6ea" position={[0, 7, 2]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffffff" position={[-8, 2, 0]} rotation-y={Math.PI / 2} scale={[8, 1.2, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#d8e2ff" position={[8, 2, -2]} rotation-y={-Math.PI / 2} scale={[8, 1.2, 1]} />
        <Lightformer form="ring" intensity={1.8} color="#e7c48a" position={[0, 3, -9]} scale={4} />
      </Environment>
    </>
  );
}
