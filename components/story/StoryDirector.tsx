"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { sceneState, setStoryVisible } from "@/lib/scene-state";
import { CAMERA_KEYS, CHAPTERS, CHAPTER_ORDER, SCROLL_LEN, STILLS, moveSpan } from "@/lib/timeline";
import { GAME } from "@/lib/chess";
import { prefersReducedMotion } from "@/lib/quality";

/**
 * Director de la historia: una línea de tiempo GSAP maestra, medida en "vh de scroll",
 * que anima sceneState (cámara, piezas, luces). ScrollTrigger la recorre con el scroll.
 * También decide qué bloque de texto está visible y qué capítulo marca el riel.
 */
export function StoryDirector() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduced = prefersReducedMotion();
    sceneState.reducedMotion = reduced;
    document.documentElement.dataset.motion = reduced ? "reduced" : "full";

    const s = sceneState;
    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });

    // Cámara: tramo a tramo entre cuadros clave.
    for (let i = 1; i < CAMERA_KEYS.length; i++) {
      const [t0] = CAMERA_KEYS[i - 1];
      const [t1, p, tg] = CAMERA_KEYS[i];
      const d = t1 - t0;
      tl.to(s.cam, { x: p[0], y: p[1], z: p[2], duration: d, ease: "sine.inOut" }, t0);
      tl.to(s.target, { x: tg[0], y: tg[1], z: tg[2], duration: d, ease: "sine.inOut" }, t0);
    }

    // Composición: la escena cede espacio al texto de cada capítulo.
    tl.to(s, { heroOut: 1, duration: 90, ease: "power1.inOut" }, 0);
    tl.to(s, { shift: -0.17, duration: 120, ease: "sine.inOut" }, 120);
    tl.to(s, { shift: 0.1, duration: 80, ease: "sine.inOut" }, 360);
    tl.to(s, { shift: 0.2, duration: 80, ease: "sine.inOut" }, CHAPTERS.comunidad.start - 20);
    tl.to(s, { shift: 0, duration: 100, ease: "sine.inOut" }, CHAPTERS.final.start - 60);

    // I → II: el tablero emerge; el rey desciende; las piezas caen.
    tl.to(s, { reveal: 1, duration: 190, ease: "power1.inOut" }, 40);
    // Ambos terminan antes de la parada del capítulo II (300 vh): nada queda a medio caer.
    tl.to(s, { kingDescend: 1, duration: 88, ease: "none" }, 205);
    tl.to(s, { assemble: 1, duration: 86, ease: "none" }, 210);

    // III: la partida, media jugada a media jugada (cada una en su tramo).
    GAME.forEach((_, k) => {
      const [a, b] = moveSpan(k);
      tl.to(s, { moves: k + 1, duration: b - a, ease: "none" }, a);
    });
    // 5...a6: se ilumina b5, la casilla que el peón le quita a las blancas.
    const [, a6End] = moveSpan(9);
    tl.to(s, { ideaGlow: 1, duration: 10, ease: "power1.out" }, a6End - 2);
    tl.to(s, { ideaGlow: 0, duration: 20, ease: "power1.in" }, a6End + 26);
    // 8.O-O: foco sobre el rey enrocado.
    const [castle] = moveSpan(14);
    tl.to(s, { kingFocus: 1, duration: 30, ease: "power1.out" }, castle);
    tl.to(s, { kingFocus: 0, duration: 50, ease: "power1.in" }, castle + 100);

    // IV: la comunidad.
    tl.to(s, { warm: 1, duration: 150, ease: "power1.inOut" }, CHAPTERS.comunidad.start);
    tl.to(s, { gather: 1, duration: 170, ease: "none" }, CHAPTERS.comunidad.start + 10);

    // V: el rey, al centro y bajo la luz.
    tl.to(s, { finale: 1, duration: 130, ease: "power2.inOut" }, CHAPTERS.final.start - 40);
    tl.set({}, {}, SCROLL_LEN);

    // Elementos de texto con ventana de visibilidad.
    const blocks = Array.from(document.querySelectorAll<HTMLElement>("[data-from]")).map((el) => ({
      el,
      from: Number(el.dataset.from),
      to: Number(el.dataset.to),
      on: false,
    }));
    const moveSpans = Array.from(document.querySelectorAll<HTMLElement>("[data-move]"));
    const railItems = Array.from(document.querySelectorAll<HTMLElement>("[data-rail]"));

    let last = -1;
    let lastMove = -2;
    let lastChapter = "";
    const render = (pos: number) => {
      if (Math.abs(pos - last) < 0.05) return;
      last = pos;
      for (const b of blocks) {
        const on = pos >= b.from && pos <= b.to;
        if (on !== b.on) {
          b.on = on;
          b.el.dataset.active = String(on);
        }
      }
      const move = Math.floor(s.moves + 0.08) - 1;
      if (move !== lastMove) {
        lastMove = move;
        moveSpans.forEach((sp, i) => {
          sp.dataset.state = i < move ? "played" : i === move ? "current" : "next";
        });
      }
      let chapter: string = CHAPTER_ORDER[0];
      for (const key of CHAPTER_ORDER) if (pos >= CHAPTERS[key].start - 40) chapter = key;
      const storyOver = window.scrollY > (document.getElementById("relato")?.offsetHeight ?? 0) - window.innerHeight * 0.6;
      const current = storyOver ? "info" : chapter;
      if (current !== lastChapter) {
        lastChapter = current;
        railItems.forEach((r) => (r.dataset.current = String(r.dataset.rail === current)));
        document.documentElement.dataset.chapter = current;
      }
    };

    let st: ScrollTrigger;
    if (reduced) {
      // Movimiento reducido: composiciones fijas, sin interpolación continua.
      st = ScrollTrigger.create({
        trigger: "#relato",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          const pos = self.progress * SCROLL_LEN;
          let still = STILLS[0];
          for (const v of STILLS) if (pos >= v - 30) still = v;
          tl.time(still);
          render(pos);
        },
      });
      tl.time(0);
    } else {
      st = ScrollTrigger.create({
        trigger: "#relato",
        start: "top top",
        end: "bottom bottom",
        // Un poco de retardo: suaviza el arranque y la llegada de cada transición
        // (el texto lee la misma línea de tiempo, así que sigue sincronizado).
        scrub: 0.4,
        animation: tl,
      });
    }

    // El texto sigue a la escena (misma posición de la línea de tiempo).
    const tick = () => render(reduced ? st.progress * SCROLL_LEN : tl.time());
    gsap.ticker.add(tick);
    render(0.001);

    // Pausa del render 3D cuando la historia queda fuera de pantalla.
    const vis = ScrollTrigger.create({
      trigger: "#relato",
      start: "top bottom",
      end: "bottom top",
      onToggle: (self) => setStoryVisible(self.isActive),
    });

    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);

    // Hueco del rey en el capítulo I: entre el encabezado y el bloque de texto.
    const measure = () => {
      const block = document.querySelector<HTMLElement>("[data-hero-text]");
      const pin = block?.parentElement;
      const header = document.querySelector<HTMLElement>(".site-header");
      if (!block || !pin || !pin.offsetHeight) return;
      const h = pin.offsetHeight;
      s.heroFrame.top = (header?.offsetHeight ?? 72) / h;
      s.heroFrame.bottom = block.offsetTop / h;
    };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener("resize", measure);

    return () => {
      gsap.ticker.remove(tick);
      window.removeEventListener("load", refresh);
      window.removeEventListener("resize", measure);
      st.kill();
      vis.kill();
      tl.kill();
    };
  }, []);

  return null;
}
