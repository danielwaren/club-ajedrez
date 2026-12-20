"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import gsap from "gsap";
import { detectTier, hasWebGL, prefersReducedMotion, type Tier } from "@/lib/quality";
import { sceneState } from "@/lib/scene-state";
import { StaticBackdrop } from "./StaticBackdrop";

/** Suelta el texto del capítulo I (oculto con la clase .intro hasta que el rey aparece). */
const revealIntro = () => document.documentElement.classList.remove("intro");

// Three.js y la escena se cargan en un fragmento aparte, sin SSR.
const Experience = dynamic(() => import("./Experience"), { ssr: false });

type Mode = "pending" | "webgl" | "fallback";

export function ExperienceLoader() {
  const [mode, setMode] = useState<Mode>("pending");
  const [tier, setTier] = useState<Tier>("low");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    sceneState.reducedMotion = prefersReducedMotion();
    // ?webgl=0 permite revisar la alternativa estática.
    const forceFallback = new URLSearchParams(window.location.search).get("webgl") === "0";
    if (forceFallback || !hasWebGL()) {
      setMode("fallback");
      revealIntro();
      return;
    }
    // El texto espera al rey solo un momento: en equipos lentos o sin GPU
    // (o con mala conexión) se lee antes de que termine de cargar la escena.
    const safety = window.setTimeout(revealIntro, 2200);
    setTier(detectTier());
    // Primero se pinta el texto (LCP); la escena llega cuando el navegador está libre.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    const start = () => setMode("webgl");
    if (idle) idle(start, { timeout: 600 });
    else setTimeout(start, 120);
    return () => window.clearTimeout(safety);
  }, []);

  // Puntero normalizado para paralaje, luz dorada y piezas reactivas.
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const move = (e: PointerEvent) => {
      sceneState.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      sceneState.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  const onReady = () => {
    setReady(true);
    if (sceneState.reducedMotion) {
      sceneState.intro = 1;
      sceneState.kingBuild = 1;
      sceneState.army = 1;
      revealIntro();
    } else {
      // Primero el rey: se materializa y, cuando ya está casi completo, entra el texto.
      gsap.to(sceneState, { intro: 1, duration: 2.4, ease: "power2.out" });
      gsap.to(sceneState, {
        kingBuild: 1,
        duration: 2.5,
        delay: 0.15,
        ease: "power2.inOut",
        onUpdate: () => {
          if (sceneState.kingBuild > 0.62) revealIntro();
        },
      });
      // Mientras entra el texto, el ejército se levanta detrás del rey.
      gsap.to(sceneState, { army: 1, duration: 2.8, delay: 2.1, ease: "power1.inOut" });
    }
  };

  return (
    <div className="stage" data-ready={ready || mode === "fallback"} aria-hidden="true">
      {mode === "fallback" && <StaticBackdrop />}
      {mode === "webgl" && <Experience tier={tier} onReady={onReady} />}
    </div>
  );
}
