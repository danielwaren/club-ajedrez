"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gallery as items } from "@/lib/content";
import { lamina } from "@/lib/laminas";
import { SectionHead } from "./SectionHead";
import { Label, Mark } from "@/components/ui/Label";

const gallery = items.map((g) => {
  const l = lamina(g.lamina);
  return { ...g, img: l.img, alt: l.alt };
});

/** Galería con visor accesible (<dialog>, flechas y Escape). */
export function Gallery() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };
  const step = useCallback((d: number) => setIndex((i) => (i + d + gallery.length) % gallery.length), []);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [step]);

  const item = gallery[index];

  return (
    <section id="galeria" aria-labelledby="galeria-titulo" className="info-section">
      <SectionHead id="galeria" index="06" label="Galería" title={<>Escenas <em>del club.</em></>} />

      <ul className="gallery mt-16">
        {gallery.map((g, i) => (
          <li key={g.lamina} data-reveal>
            <button type="button" onClick={() => open(i)} className="gallery-item" aria-label={`Ampliar: ${g.caption}`}>
              <Image
                src={g.img}
                alt={g.alt}
                sizes={i === 0 ? "(min-width: 900px) 66vw, 50vw" : "(min-width: 900px) 33vw, 50vw"}
                placeholder="blur"
              />
            </button>
            <p className="mt-3 text-sm text-bone">{g.caption}</p>
          </li>
        ))}
      </ul>

      <dialog ref={dialog} className="lightbox" aria-label="Visor de imágenes" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        <figure>
          <Image key={item.lamina} src={item.img} alt={item.alt} sizes="92vw" placeholder="blur" />
          <figcaption className="mt-4 flex items-center justify-between gap-6">
            <span className="text-ivory">{item.caption}</span>
            <span className="eyebrow">
              {index + 1} / {gallery.length}
            </span>
          </figcaption>
        </figure>
        <div className="lightbox-controls">
          <button type="button" onClick={() => step(-1)} className="btn-ghost">
            <Mark />
            <Label>Anterior</Label>
          </button>
          <button type="button" onClick={() => step(1)} className="btn-ghost">
            <Mark />
            <Label>Siguiente</Label>
          </button>
          <button type="button" onClick={() => dialog.current?.close()} className="btn-primary" autoFocus>
            <Mark />
            <Label>Cerrar</Label>
          </button>
        </div>
      </dialog>
    </section>
  );
}
