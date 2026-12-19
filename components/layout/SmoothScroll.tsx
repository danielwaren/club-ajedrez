"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "@/lib/quality";
import { chapters } from "@/lib/content";
import { CHAPTER_ORDER, CHAPTER_STOP, SCROLL_LEN, STOPS } from "@/lib/timeline";

let lenis: Lenis | null = null;

/* ───────────── Relato por escenas ─────────────
   Dentro del relato el scroll no es libre: cada gesto lleva a la parada
   siguiente o anterior con una transición de duración fija, para que el
   texto se lea y la animación se vea entera. Fuera del relato (las secciones
   informativas) el scroll vuelve a ser normal. */

/* Curva suave (seno): arranca y frena con calma y no tiene el "latigazo" central
   de una cúbica, así las piezas y la cámara no se precipitan a mitad de camino. */
const ease = (t: number) => (1 - Math.cos(Math.PI * t)) / 2;

type Bounds = { top: number; travel: number; exit: number };
function storyBounds(): Bounds | null {
  const el = document.getElementById("relato");
  if (!el) return null;
  const top = el.getBoundingClientRect().top + window.scrollY;
  return { top, travel: el.offsetHeight - window.innerHeight, exit: top + el.offsetHeight };
}
const yAt = (b: Bounds, vh: number) => b.top + (vh / SCROLL_LEN) * b.travel;
const vhAt = (b: Bounds, y: number) => ((y - b.top) / b.travel) * SCROLL_LEN;
const currentY = () => (lenis ? lenis.animatedScroll : window.scrollY);

const CHAPTER_IDS = new Map<string, number>(chapters.map((c, i) => [c.id, CHAPTER_STOP[CHAPTER_ORDER[i]]]));

const pager = {
  busy: false,
  until: 0,
  started: 0,
  queued: 0,
};
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __pager: typeof pager }).__pager = pager;
}

/** Lleva el scroll a `y` con una duración proporcional a la distancia. */
function glide(y: number, opts: { min?: number; max?: number } = {}) {
  if (!lenis) return;
  const dist = (Math.abs(y - currentY()) / window.innerHeight) * 100;
  const duration = Math.min(opts.max ?? 3, Math.max(opts.min ?? 1.6, 1.4 + dist * 0.0065));
  pager.busy = true;
  pager.started = performance.now();
  pager.until = pager.started + duration * 1000;
  lenis.scrollTo(y, {
    duration,
    easing: ease,
    lock: true,
    force: true,
    onComplete: () => {
      pager.busy = false;
      const q = pager.queued;
      pager.queued = 0;
      if (q) step(q);
    },
  });
}

/** Una escena adelante (1) o atrás (-1). Devuelve false si no hay a dónde ir. */
function step(dir: number): boolean {
  const b = storyBounds();
  if (!b) return false;
  const y = currentY();
  const v = vhAt(b, y);
  let target: number;
  if (dir > 0) {
    if (y >= b.exit - 2) return false;
    const next = STOPS.find((s) => s > v + 3);
    target = next === undefined ? b.exit : yAt(b, next);
  } else {
    if (y <= 1) return false;
    if (y > yAt(b, SCROLL_LEN) + 2) target = yAt(b, STOPS[STOPS.length - 1]);
    else {
      const prev = [...STOPS].reverse().find((s) => s < v - 3);
      target = yAt(b, prev ?? 0);
    }
  }
  glide(target);
  return true;
}

/** Pide un paso; si ya hay uno en curso, lo encola solo si está por terminar. */
function request(dir: number) {
  // Salvaguarda: si una animación no avisó al terminar, no bloquea el relato.
  if (pager.busy && performance.now() > pager.until + 500) pager.busy = false;
  if (!pager.busy) {
    step(dir);
    return;
  }
  const t = performance.now();
  if (t > pager.started + (pager.until - pager.started) * 0.6) pager.queued = dir;
}

/** ¿Este gesto pertenece al relato? (dentro de él, o justo a la salida y subiendo) */
function inStory(b: Bounds, y: number, dir: number) {
  return y < b.exit - 2 || (y <= b.exit + 2 && dir < 0);
}

/** Desplazamiento a un ancla, suave si está permitido. */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const stop = CHAPTER_IDS.get(id);
  const b = storyBounds();
  if (lenis && stop !== undefined && b) glide(yAt(b, stop), { max: 3.2 });
  else if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
  else el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
  // Lleva el foco al destino para lectores de pantalla y teclado.
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/** Scroll con inercia (Lenis) sincronizado con GSAP. Se desactiva con movimiento reducido. */
export function SmoothScroll() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    // Los enlaces internos (#ancla) pasan por scrollToId.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const id = a.getAttribute("href")!.slice(1);
      if (!id || !document.getElementById(id)) return;
      e.preventDefault();
      history.pushState(null, "", `#${id}`);
      scrollToId(id);
    };
    document.addEventListener("click", onClick);

    if (prefersReducedMotion()) {
      return () => document.removeEventListener("click", onClick);
    }

    // Estado de los gestos.
    const wheel = { armed: true, last: 0, lastAbs: 0, acc: 0 };
    const touch = { armed: true, acc: 0, paged: false };
    const menuOpen = () => document.documentElement.dataset.menu === "open";

    lenis = new Lenis({
      lerp: 0.075,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      virtualScroll: ({ deltaY, event }) => {
        if (menuOpen()) return true;
        const b = storyBounds();
        if (!b) return true;
        const isTouch = event.type.startsWith("touch");
        if (event.type === "touchstart") {
          touch.acc = 0;
          touch.armed = true;
          touch.paged = false;
          return true;
        }
        if (event.type === "touchend") return !touch.paged;
        if (!deltaY) return true;

        const y = currentY();
        const dir = Math.sign(deltaY);
        if (!inStory(b, y, dir)) {
          // Subiendo desde las secciones: se frena en la salida del relato.
          const next = isTouch ? y + deltaY : (lenis?.targetScroll ?? y) + deltaY;
          if (dir < 0 && next < b.exit) {
            if (event.cancelable) event.preventDefault();
            if (!pager.busy) glide(b.exit, { min: 0.5, max: 0.8 });
            wheel.armed = false;
            touch.armed = false;
            touch.paged = true;
            return false;
          }
          return true;
        }

        // Dentro del relato: un gesto = una escena.
        if (event.cancelable) event.preventDefault();
        if (isTouch) {
          touch.paged = true;
          touch.acc += deltaY;
          if (touch.armed && Math.abs(touch.acc) > 28) {
            touch.armed = false;
            request(Math.sign(touch.acc));
          }
          return false;
        }
        // Rueda o trackpad: un gesto nuevo es una pausa o una aceleración
        // (la inercia del trackpad solo decrece).
        const now = performance.now();
        const abs = Math.abs(deltaY);
        if (now - wheel.last > 220 || abs > wheel.lastAbs * 1.6 + 6) {
          wheel.armed = true;
          wheel.acc = 0;
        }
        wheel.last = now;
        wheel.lastAbs = abs;
        if (!wheel.armed) return false;
        wheel.acc += deltaY;
        if (Math.abs(wheel.acc) < 8) return false;
        wheel.armed = false;
        request(Math.sign(wheel.acc));
        return false;
      },
    });
    if (process.env.NODE_ENV !== "production") {
      // Atajo de depuración: salta a una posición del relato (en vh).
      (window as unknown as { __goto: (vh: number) => void }).__goto = (vh) =>
        lenis?.scrollTo((vh / 100) * window.innerHeight, { immediate: true, force: true });
    }
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // Teclado: flechas, AvPág/RePág y espacio también avanzan por escenas.
    const onKey = (e: KeyboardEvent) => {
      if (menuOpen() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag && /^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      const down = e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !e.shiftKey);
      const up = e.key === "ArrowUp" || e.key === "PageUp" || (e.key === " " && e.shiftKey);
      if (!down && !up) return;
      if (e.key === " " && (e.target as HTMLElement | null)?.closest("button, a, [role=button]")) return;
      const b = storyBounds();
      if (!b || !inStory(b, currentY(), down ? 1 : -1)) return;
      e.preventDefault();
      request(down ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);

    // Si el scroll queda entre dos paradas (barra de desplazamiento, recarga,
    // cambio de tamaño), se asienta en la más cercana.
    let settle = 0;
    const onScroll = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        if (pager.busy || menuOpen()) return;
        const b = storyBounds();
        if (!b) return;
        const y = currentY();
        if (y >= b.exit - 2) return;
        const v = vhAt(b, y);
        let best = b.exit;
        let bestD = Math.abs(b.exit - y);
        for (const s of STOPS) {
          const d = Math.abs(yAt(b, s) - y);
          if (d < bestD) {
            bestD = d;
            best = yAt(b, s);
          }
        }
        if ((bestD / window.innerHeight) * 100 > 2 && v > -1) glide(best, { min: 0.7, max: 1.4 });
      }, 260);
    };
    lenis.on("scroll", onScroll);

    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(settle);
      gsap.ticker.remove(raf);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return null;
}
