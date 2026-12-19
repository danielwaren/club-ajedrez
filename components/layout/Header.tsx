"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { chapters, infoNav, site } from "@/lib/content";
import { laminas } from "@/lib/laminas";
import { Label, Mark } from "@/components/ui/Label";
import { scrollToId } from "./SmoothScroll";

/** Silueta mínima del rey para el indicador de avance. */
function KingGlyph() {
  return (
    <svg viewBox="0 0 12 16" className="hdr-king" aria-hidden>
      <path d="M6 0.5v3M4.5 2h3" />
      <path d="M3.2 6.2c0-1.6 1.2-2.6 2.8-2.6s2.8 1 2.8 2.6c0 1.1-.6 1.7-1.3 2.2l.6 3.6H3.9l.6-3.6c-.7-.5-1.3-1.1-1.3-2.2z" />
      <path d="M2.4 12h7.2l.6 2.5H1.8z" />
    </svg>
  );
}

const SECTIONS = [
  ...chapters.map((c) => ({ id: c.id, label: `${c.numeral} · ${c.title}` })),
  ...infoNav.map((n) => ({ id: n.id, label: n.title })),
];
const PREVIEW = new Map(laminas.map((l) => [l.section, l]));

export function Header() {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(SECTIONS[0].label);
  const [preview, setPreview] = useState<string>(infoNav[0].id);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  // Estado del encabezado: compacto al bajar, avance del rey y sección actual.
  useEffect(() => {
    const el = header.current;
    if (!el) return;
    const targets = SECTIONS.map((s) => document.getElementById(s.id));
    let raf = 0;
    let last = "";
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      el.dataset.scrolled = String(y > 40);
      el.style.setProperty("--progress", (max > 0 ? Math.min(1, y / max) : 0).toFixed(4));
      const mid = window.innerHeight * 0.45;
      let label = SECTIONS[0].label;
      targets.forEach((t, i) => {
        if (t && t.getBoundingClientRect().top < mid) label = SECTIONS[i].label;
      });
      if (label !== last) {
        last = label;
        setNow(label);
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

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      // Mantiene el foco dentro del menú.
      if (e.key === "Tab" && panel.current) {
        const items = Array.from(panel.current.querySelectorAll<HTMLElement>("a, button"));
        const first = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          lastItem.focus();
        } else if (!e.shiftKey && document.activeElement === lastItem) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    document.documentElement.dataset.menu = "open";
    return () => {
      document.removeEventListener("keydown", onKey);
      delete document.documentElement.dataset.menu;
      (prev ?? button.current)?.focus();
    };
  }, [open]);

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOpen(false);
    history.pushState(null, "", `#${id}`);
    setTimeout(() => scrollToId(id), 80);
  };

  const shown = PREVIEW.get(preview) ?? laminas[0];

  return (
    <>
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <header ref={header} className="site-header" data-scrolled="false" data-menu-open={open}>
        <div className="hdr-inner">
          <a href="#el-origen" className="hdr-brand" aria-label={`${site.fullName}, volver al inicio`}>
            {/* Sello del club: doble anillo y el rey, grabados en latón. */}
            <svg className="hdr-seal" viewBox="0 0 40 40" aria-hidden>
              <circle cx="20" cy="20" r="18.5" />
              <circle cx="20" cy="20" r="15.5" />
              <path d="M20 9.5v4M18.2 11.3h3.6M17.6 14.2c-2.2.6-2.7 3.2-.9 4.6l.6 4.4h5.4l.6-4.4c1.8-1.4 1.3-4-.9-4.6-.9-.3-1.7.1-2.4.7-.7-.6-1.5-1-2.4-.7ZM16.4 23.2h7.2M15.6 25.4c0-.8 1-1.4 4.4-1.4s4.4.6 4.4 1.4v1.3h-8.8ZM14.4 29.6c0-1.2.9-1.7 5.6-1.7s5.6.5 5.6 1.7" />
            </svg>
            <span className="hdr-id">
              <span className="hdr-name">{site.name}</span>
              <span className="hdr-tag">Desde {site.founded}</span>
            </span>
          </a>

          <div className="hdr-status" aria-hidden>
            <span className="hdr-now" key={now}>
              {now}
            </span>
            <span className="hdr-rank">
              {"abcdefgh".split("").map((f) => (
                <i key={f} data-file={f} />
              ))}
              <span className="hdr-fill" />
              <KingGlyph />
            </span>
          </div>

          <nav aria-label="Accesos rápidos" className="hdr-nav">
            <a href="#torneos" className="nav-link">
              Torneos
            </a>
            <a href="#clases" className="nav-link">
              Clases
            </a>
            <a href="#inscripcion" className="site-cta">
              <Mark />
              <Label>Únete</Label>
            </a>
            <button
              ref={button}
              type="button"
              className="menu-button"
              aria-expanded={open}
              aria-controls="menu-principal"
              onClick={() => setOpen((v) => !v)}
            >
              <span className="btn-roll menu-label">
                <span data-t={open ? "Cerrar" : "Menú"}>{open ? "Cerrar" : "Menú"}</span>
              </span>
              <i aria-hidden data-open={open} />
            </button>
          </nav>
        </div>
        <span className="hdr-line" aria-hidden />
      </header>

      <div
        id="menu-principal"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Menú principal"
        className="menu-panel"
        data-open={open}
        hidden={!open}
      >
        {/* Fondo: un tablero que se despliega casilla a casilla, en diagonal. */}
        <div className="menu-tiles" aria-hidden>
          {Array.from({ length: 64 }, (_, i) => {
            const d = (i % 8) + Math.floor(i / 8);
            return <i key={i} style={{ "--d": d } as React.CSSProperties} data-dark={d % 2 === 1} />;
          })}
        </div>

        <div className="menu-grid">
          <nav aria-label="Capítulos" className="menu-col" style={{ "--c": 0 } as React.CSSProperties}>
            <p className="eyebrow mb-6 text-gold">La historia</p>
            <ol className="space-y-1">
              {chapters.map((c, i) => (
                <li key={c.id} style={{ "--i": i } as React.CSSProperties}>
                  <a href={`#${c.id}`} onClick={go(c.id)} className="menu-link">
                    <span className="menu-num">{c.numeral}</span>
                    <span className="menu-text">{c.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <nav aria-label="El club" className="menu-col" style={{ "--c": 1 } as React.CSSProperties}>
            <p className="eyebrow mb-6 text-gold">El club</p>
            <ul className="space-y-1">
              {infoNav.map((n, i) => (
                <li key={n.id} style={{ "--i": i } as React.CSSProperties}>
                  <a
                    href={`#${n.id}`}
                    onClick={go(n.id)}
                    onPointerEnter={() => setPreview(n.id)}
                    onFocus={() => setPreview(n.id)}
                    className="menu-link menu-link-sm"
                    data-current={preview === n.id}
                  >
                    <span className="menu-num">
                      {"abcdefgh"[i]}
                      {i + 1}
                    </span>
                    <span className="menu-text">{n.title}</span>
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-10 text-sm leading-relaxed text-bone">
              {site.address.street}, {site.address.city}
              <br />
              <a className="underline-offset-4 hover:underline" href={`mailto:${site.email}`}>
                {site.email}
              </a>
            </p>
          </nav>

          <figure className="menu-preview" aria-hidden>
            <div className="menu-preview-frame">
              {open &&
                laminas.map((l) => (
                  <Image
                    key={l.key}
                    src={l.img}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 30vw, 1px"
                    placeholder="blur"
                    data-on={l.key === shown.key}
                  />
                ))}
            </div>
            <figcaption key={shown.key}>
              <span className="eyebrow text-gold">Lámina {shown.numeral}</span>
              <span className="menu-preview-title">{shown.title}</span>
              <span className="text-sm text-bone">{shown.line}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </>
  );
}
