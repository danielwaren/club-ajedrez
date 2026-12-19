"use client";

import { site } from "@/lib/content";
import { SectionHead } from "./SectionHead";
import { useFormSubmit } from "./useFormSubmit";
import { Label, Mark } from "@/components/ui/Label";

export function Contact() {
  const { status, onSubmit } = useFormSubmit("contacto");
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${site.address.street}, ${site.address.city}`)}`;

  return (
    <section id="contacto" aria-labelledby="contacto-titulo" className="info-section">
      <SectionHead id="contacto" index="08" label="Contacto" title={<>La sala está abierta. <em>Te esperamos.</em></>} />

      <div className="mt-16 grid gap-16 md:grid-cols-12">
        <address className="not-italic md:col-span-4" data-reveal>
          <dl className="space-y-8">
            <div>
              <dt className="eyebrow">Sede</dt>
              <dd className="mt-2 text-lg text-ivory">
                {site.address.street}
                <br />
                {site.address.city}, {site.address.region}
              </dd>
              <dd className="mt-3">
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-line text-xs">
                  <span>Cómo llegar</span>
                  <i aria-hidden />
                </a>
              </dd>
            </div>
            <div>
              <dt className="eyebrow">Horario</dt>
              {site.hours.map((h) => (
                <dd key={h.days} className="mt-2 text-ivory">
                  {h.days} <span className="text-bone">· {h.time}</span>
                </dd>
              ))}
            </div>
            <div>
              <dt className="eyebrow">Escríbenos</dt>
              <dd className="mt-2">
                <a href={`mailto:${site.email}`} className="text-lg text-ivory underline-offset-4 hover:underline">
                  {site.email}
                </a>
              </dd>
              <dd className="mt-1">
                <a href={`tel:${site.phoneHref}`} className="text-ivory underline-offset-4 hover:underline">
                  {site.phone}
                </a>
              </dd>
            </div>
          </dl>
        </address>

        <form className="form md:col-span-7 md:col-start-6" onSubmit={onSubmit} noValidate aria-describedby="contacto-estado">
          <div className="form-grid">
            <label className="field">
              <span>Nombre</span>
              <input name="nombre" required autoComplete="name" minLength={2} maxLength={120} />
            </label>
            <label className="field">
              <span>Correo electrónico</span>
              <input name="email" type="email" required autoComplete="email" maxLength={160} />
            </label>
            <label className="field md:col-span-2">
              <span>Mensaje</span>
              <textarea name="mensaje" rows={5} required minLength={5} maxLength={2000} />
            </label>
            <label className="hp" aria-hidden="true">
              Sitio web
              <input name="sitio" tabIndex={-1} autoComplete="off" />
            </label>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <button type="submit" className="btn-primary" disabled={status.state === "sending"}>
              <Mark />
              <Label>{status.state === "sending" ? "Enviando…" : "Enviar mensaje"}</Label>
            </button>
            <p id="contacto-estado" role="status" aria-live="polite" className="form-status" data-state={status.state}>
              {status.message}
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}
