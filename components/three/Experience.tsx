"use client";

import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import type { Tier } from "@/lib/quality";
import { onStoryVisible } from "@/lib/scene-state";
import { Board } from "./Board";
import { ModelPieces, ProceduralPieces } from "./Pieces";
import { preloadPieceModels } from "./pieceModels";
import { ClubRoom, preloadClubRoom } from "./ClubRoom";
import { Lights } from "./Lights";
import { CameraRig } from "./CameraRig";
import { HeroAtmosphere } from "./HeroAtmosphere";

// El postproceso solo se descarga si el equipo lo soporta.
const Effects = lazy(() => import("./Effects"));

/** Avisa al documento cuando se dibujó el primer fotograma. */
function ReadySignal({ onReady }: { onReady: () => void }) {
  const [done, setDone] = useState(false);
  useFrame(({ scene }) => {
    if (process.env.NODE_ENV !== "production") (window as unknown as { __scene3d: THREE.Scene }).__scene3d = scene;
    if (!done) {
      setDone(true);
      requestAnimationFrame(onReady);
    }
  });
  return null;
}

/** Si los modelos GLB no cargan, la escena sigue con las piezas procedurales. */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function Experience({ tier: initialTier, onReady }: { tier: Tier; onReady: () => void }) {
  const [tier, setTier] = useState<Tier>(initialTier);
  const [effects, setEffects] = useState(initialTier === "high");
  const [dpr, setDpr] = useState(initialTier === "high" ? 1.75 : 1.5);
  const [running, setRunning] = useState(true);
  /* Carga escalonada: 0 = rey y luces (capítulo I), 1 = tablero y suelo, 2 = postproceso.
     Así el primer fotograma llega rápido y el resto se compila durante la entrada. */
  const [stage, setStage] = useState(0);
  useMemo(() => {
    preloadPieceModels(tier);
    preloadClubRoom();
  }, [tier]);
  const firstFrame = () => {
    onReady();
    requestAnimationFrame(() => setStage(1));
    setTimeout(() => setStage(2), 900);
  };

  useEffect(() => {
    const off = onStoryVisible(setRunning);
    return () => {
      off();
    };
  }, []);

  return (
    <Canvas
      shadows
      dpr={[1, dpr]}
      frameloop={running ? "always" : "never"}
      camera={{ fov: 34, near: 0.1, far: 80, position: [0, 2.2, 4.8] }}
      gl={{
        antialias: !effects,
        alpha: false,
        stencil: false,
        powerPreference: "high-performance",
        toneMapping: THREE.AgXToneMapping,
      }}
      aria-hidden
      tabIndex={-1}
    >
      <PerformanceMonitor
        flipflops={2}
        onDecline={() => {
          // Primero se baja la resolución; si no basta, se apagan los efectos.
          setDpr((d) => {
            if (d > 1.1) return Math.max(1, d - 0.35);
            setEffects(false);
            setTier("low");
            return 1;
          });
        }}
      />
      <AdaptiveDpr pixelated={false} />
      <CameraRig />
      <Lights tier={tier} />
      {/* La señal de "listo" espera a las piezas: la entrada no empieza sin el rey. */}
      <ModelBoundary
        fallback={
          <>
            <ProceduralPieces tier={tier} />
            <ReadySignal onReady={firstFrame} />
          </>
        }
      >
        <Suspense fallback={null}>
          <ModelPieces tier={tier} />
          <ReadySignal onReady={firstFrame} />
        </Suspense>
      </ModelBoundary>
      {stage >= 1 && <Board tier={tier} />}
      {stage >= 1 && <HeroAtmosphere tier={tier} />}
      {/* El club (reloj, lámparas, biblioteca): si no carga, la escena sigue sin él. */}
      {stage >= 1 && (
        <ModelBoundary fallback={null}>
          <Suspense fallback={null}>
            <ClubRoom tier={tier} />
          </Suspense>
        </ModelBoundary>
      )}
      {stage >= 2 && effects && (
        <Suspense fallback={null}>
          <Effects />
        </Suspense>
      )}
    </Canvas>
  );
}
