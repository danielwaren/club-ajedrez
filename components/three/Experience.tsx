"use client";

import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { forcedTier, type Tier } from "@/lib/quality";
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

/* Escalera de rendimiento: primero baja la resolución (solo en pantallas de alta
   densidad), luego el postproceso pasa a una versión ligera que conserva el foco en el
   rey y la viñeta, y solo al final se apagan los efectos y se baja la calidad. */
const LEVEL_LITE = 1;
const LEVEL_LOW = 2;
/** Tiempo sin juzgar el rendimiento tras cargar o tras cada ajuste (compilación de shaders). */
const SETTLE_MS = 3000;

export default function Experience({ tier: startTier, onReady }: { tier: Tier; onReady: () => void }) {
  // ?calidad=alta|baja fija la calidad: el monitor no la toca.
  const [forced] = useState(() => forcedTier() !== null);
  const [level, setLevel] = useState(0);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, startTier === "high" ? 1.75 : 1.5));
  const tier: Tier = startTier === "high" && level < LEVEL_LOW ? "high" : "low";
  const effects = tier === "high";
  const [running, setRunning] = useState(true);
  /* Carga escalonada: 0 = rey y luces (capítulo I), 1 = tablero y suelo, 2 = postproceso.
     Así el primer fotograma llega rápido y el resto se compila durante la entrada. */
  const [stage, setStage] = useState(0);
  const judgeAfter = useRef(Infinity);
  useMemo(() => {
    preloadPieceModels(tier);
    preloadClubRoom();
  }, [tier]);
  const firstFrame = () => {
    onReady();
    requestAnimationFrame(() => setStage(1));
    setTimeout(() => {
      setStage(2);
      judgeAfter.current = performance.now() + SETTLE_MS;
    }, 900);
  };
  const onDecline = (api: { fps: number }) => {
    if (performance.now() < judgeAfter.current) return;
    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __perf?: unknown[] };
      (w.__perf ??= []).push({ t: Math.round(performance.now()), fps: api.fps, dpr, level });
    }
    judgeAfter.current = performance.now() + SETTLE_MS;
    if (dpr > 1.1) setDpr(Math.max(1, dpr - 0.35));
    else if (level < LEVEL_LOW) setLevel(level + 1);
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
      {!forced && (
        <PerformanceMonitor
          // 30 fps sostenidos bastan para una escena que se mueve con el scroll.
          bounds={(refresh) => (refresh > 100 ? [45, 90] : [24, 50])}
          onDecline={onDecline}
        />
      )}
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
          <Effects lite={level >= LEVEL_LITE} />
        </Suspense>
      )}
    </Canvas>
  );
}
