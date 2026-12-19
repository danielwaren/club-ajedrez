"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { laminas } from "@/lib/laminas";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * Fondo vivo de las secciones informativas: cuando termina el relato 3D, la
 * historia sigue en láminas renderizadas. Cada sección tiene la suya; al
 * cruzarlas se funden con un leve zoom, derivan lentamente (Ken Burns),
 * hacen parallax con el scroll y flota polvo dorado delante.
 *
 * Solo se montan la lámina activa y sus vecinas, para no cargar las ocho a la vez.
 */
export function Backdrop() {
  const root = useRef<HTMLDivElement>(null);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [near, setNear] = useState(false);
  const [mounted, setMounted] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    const sections = laminas.map((l) => document.getElementById(l.section));
    const wrap = document.querySelector<HTMLElement>(".info-wrap");
    const el = root.current;
    if (!el) return;
    let raf = 0;
    let lastIdx = -1;
    let lastNear = false;

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const mid = vh * 0.55;
      let idx = 0;
      sections.forEach((s, i) => {
        if (s && s.getBoundingClientRect().top < mid) idx = i;
      });
      // Entrada: la lámina sube como un telón desde el borde superior de las
      // secciones (--edge), dejando intacta la escena 3D que queda encima.
      const wrapTop = wrap?.getBoundingClientRect().top ?? Infinity;
      const firstTop = sections[0]?.getBoundingClientRect().top ?? Infinity;
      // Salida: se apaga al llegar al pie de página.
      const last = sections[sections.length - 1]?.getBoundingClientRect();
      const exit = last ? clamp((last.bottom - vh * 0.3) / (vh * 0.5)) : 1;
      el.style.setProperty("--edge", `${Math.max(-vh, Math.min(vh * 1.5, wrapTop)).toFixed(1)}px`);
      el.style.setProperty("--enter", exit.toFixed(3));
      el.dataset.on = String(wrapTop < vh && exit > 0.001);

      // Progreso de cada sección (para el parallax de su lámina).
      sections.forEach((s, i) => {
        const p = plates.current[i];
        if (!s || !p) return;
        const r = s.getBoundingClientRect();
        p.style.setProperty("--p", clamp((vh - r.top) / (r.height + vh)).toFixed(4));
      });

      const isNear = firstTop < vh * 2.2;
      if (isNear !== lastNear) {
        lastNear = isNear;
        setNear(isNear);
      }
      if (idx !== lastIdx) {
        lastIdx = idx;
        setActive(idx);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Monta la lámina activa y sus vecinas (una vez montadas, se quedan).
  useEffect(() => {
    if (!near) return;
    setMounted((prev) => {
      const want = [active - 1, active, active + 1].filter((i) => i >= 0 && i < laminas.length);
      if (want.every((i) => prev.has(i))) return prev;
      const next = new Set(prev);
      want.forEach((i) => next.add(i));
      return next;
    });
  }, [active, near]);

  const current = laminas[active];

  return (
    <div ref={root} className="backdrop" aria-hidden="true" data-on="false">
      {laminas.map((l, i) => (
        <div
          key={l.key}
          ref={(n) => {
            plates.current[i] = n;
          }}
          className="plate"
          data-active={i === active}
          style={{ "--kx": `${l.drift[0]}%`, "--ky": `${l.drift[1]}%`, "--focus": l.focus } as React.CSSProperties}
        >
          <div className="plate-parallax">
            <div className="plate-kb">
              {mounted.has(i) && (
                <Image
                  src={l.img}
                  alt=""
                  fill
                  sizes="100vw"
                  placeholder="blur"
                  className="plate-img"
                />
              )}
            </div>
          </div>
        </div>
      ))}
      <div className="backdrop-veil" />
      <div className="backdrop-grain" />
      <Dust />
      <p className="plate-caption" key={current.key}>
        <span className="eyebrow text-gold">Lámina {current.numeral}</span>
        <span className="plate-caption-title">{current.title}</span>
        <span className="plate-caption-line">{current.line}</span>
      </p>
    </div>
  );
}

/** Polvo dorado en suspensión: un canvas 2D liviano, pausado cuando no se ve. */
function Dust() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (document.documentElement.dataset.motion === "reduced") return;
    const host = canvas.parentElement as HTMLElement;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const count = w < 768 ? 34 : 70;
    const motes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.3 + Math.random() * 0.7,
      r: 0.5 + Math.random() * 1.4,
      phase: Math.random() * Math.PI * 2,
      speed: 4 + Math.random() * 10,
    }));
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / w - 0.5) * 2;
      pointer.ty = (e.clientY / h - 0.5) * 2;
    };
    let lastY = window.scrollY;
    let scrollV = 0;

    let raf = 0;
    let prev = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      if (host.dataset.on !== "true" || document.hidden) return;
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;
      const sy = window.scrollY;
      scrollV += ((sy - lastY) - scrollV) * 0.1;
      lastY = sy;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const m of motes) {
        m.phase += dt * 0.6;
        m.y -= (m.speed * m.z + scrollV * 0.6 * m.z) * dt;
        m.x += Math.sin(m.phase) * 6 * dt;
        if (m.y < -10) m.y = h + 10;
        if (m.y > h + 10) m.y = -10;
        const x = m.x - pointer.x * 18 * m.z;
        const y = m.y - pointer.y * 12 * m.z;
        const a = (0.18 + 0.32 * (0.5 + 0.5 * Math.sin(m.phase * 1.7))) * m.z;
        const g = ctx.createRadialGradient(x, y, 0, x, y, m.r * 3);
        g.addColorStop(0, `rgba(232, 196, 128, ${a})`);
        g.addColorStop(1, "rgba(232, 196, 128, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - m.r * 3, y - m.r * 3, m.r * 6, m.r * 6);
      }
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} className="backdrop-dust" />;
}
