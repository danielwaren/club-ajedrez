"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, DepthOfField, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode, type DepthOfFieldEffect } from "postprocessing";
import { sceneState } from "@/lib/scene-state";
import { heroPosition } from "./Pieces";

/**
 * Postproceso cinematográfico (solo en equipos potentes), deliberadamente sobrio:
 * bloom solo en los brillos reales, profundidad de campo, viñeta suave y un grano
 * casi invisible. Tonemapping AgX para no quemar el marfil.
 */
/** lite: sin MSAA, bloom ni grano y con el desenfoque a menor resolución; el foco en el
 *  rey y la viñeta, que son la firma de la escena, se mantienen. */
export default function Effects({ lite = false }: { lite?: boolean }) {
  const dof = useRef<DepthOfFieldEffect>(null);

  useFrame(() => {
    const effect = dof.current;
    if (!effect) return;
    effect.target?.copy(heroPosition);
    // Desenfoque fuerte cuando el rey está solo (I y V), sutil durante la partida.
    const s = sceneState;
    const solo = Math.max(1 - s.reveal, s.finale);
    effect.bokehScale = 0.6 + solo * 2.6;
  });

  return (
    <EffectComposer key={lite ? "lite" : "full"} multisampling={lite ? 0 : 4}>
      <DepthOfField
        ref={dof}
        target={[0, 1.25, 0]}
        worldFocusRange={2.6}
        bokehScale={2}
        resolutionScale={lite ? 0.35 : 0.5}
      />
      {lite ? <></> : <Bloom mipmapBlur intensity={0.2} luminanceThreshold={1.25} luminanceSmoothing={0.15} radius={0.6} />}
      <ToneMapping mode={ToneMappingMode.AGX} />
      <Vignette offset={0.28} darkness={0.6} />
      {lite ? <></> : <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.05} />}
    </EffectComposer>
  );
}
