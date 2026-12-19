"use client";

import { useEffect, useState } from "react";
import { memberships, tournaments } from "@/lib/content";
import { SectionHead } from "./SectionHead";
import { SELECT_EVENT } from "./SelectTournament";
import { useFormSubmit } from "./useFormSubmit";
import { Label, Mark } from "@/components/ui/Label";

const INTERESTS = [
  ...memberships.map((m) => ({ value: m.name, label: `${m.name} — ${m.price}` })),
  { value: "Torneo", label: "Inscripción a un torneo" },
];

export function Enrollment() {
  const { status, onSubmit } = useFormSubmit("inscripcion");
  const [interest, setInterest] = useState(INTERESTS[0].value);
  const [tournament, setTournament] = useState(tournaments[0].slug);

  // Un botón "Inscribirme" del calendario preselecciona el torneo.
  useEffect(() => {
    const on = (e: Event) => {
      setInterest("Torneo");
      setTournament((e as CustomEvent<string>).detail);
    };
    window.addEventListener(SELECT_EVENT, on);
    return () => window.removeEventListener(SELECT_EVENT, on);
  }, []);

  return (
    <section id="inscripcion" aria-labelledby="inscripcion-titulo" className="info-section">
      <SectionHead id="inscripcion" index="07" label="Inscripciones" title={<>Haz tu <em>primera jugada.</em></>}>
        <p>Completa el formulario y te contactaremos para coordinar tu clase de prueba, tu membresía o tu cupo en un torneo.</p>
      </SectionHead>

      <form className="form mt-16 md:ml-[25%]" onSubmit={onSubmit} noValidate aria-describedby="inscripcion-estado">
        <div className="form-grid">
          <label className="field">
            <span>Nombre completo</span>
            <input name="nombre" required autoComplete="name" minLength={2} maxLength={120} />
          </label>
          <label className="field">
            <span>Correo electrónico</span>
            <input name="email" type="email" required autoComplete="email" maxLength={160} />
          </label>
          <label className="field">
            <span>Teléfono <small>(opcional)</small></span>
            <input name="telefono" type="tel" autoComplete="tel" maxLength={30} />
          </label>
          <label className="field">
            <span>Categoría</span>
            <select name="categoria" defaultValue="Adulto">
              <option>Adulto</option>
              <option>Juvenil (12 a 18 años)</option>
              <option>Infantil (6 a 12 años)</option>
            </select>
          </label>
          <label className="field">
            <span>Me interesa</span>
            <select name="interes" value={interest} onChange={(e) => setInterest(e.target.value)}>
              {INTERESTS.map((i) => (
                <option key={i.value} value={i.value}>
                  {i.label}
                </option>
              ))}
            </select>
          </label>
          {interest === "Torneo" ? (
            <label className="field">
              <span>Torneo</span>
              <select name="torneo" value={tournament} onChange={(e) => setTournament(e.target.value)}>
                {tournaments.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="field">
              <span>Nivel de juego</span>
              <select name="nivel" defaultValue="Conozco las reglas">
                <option>Nunca he jugado</option>
                <option>Conozco las reglas</option>
                <option>Juego en línea con frecuencia</option>
                <option>Juego torneos (tengo ELO)</option>
              </select>
            </label>
          )}
          <label className="field md:col-span-2">
            <span>Comentarios <small>(opcional)</small></span>
            <textarea name="mensaje" rows={3} maxLength={1500} />
          </label>
          {/* Campo trampa para bots: oculto a personas y lectores de pantalla. */}
          <label className="hp" aria-hidden="true">
            Sitio web
            <input name="sitio" tabIndex={-1} autoComplete="off" />
          </label>
          <label className="check md:col-span-2">
            <input type="checkbox" name="consentimiento" value="si" required />
            <span>Acepto que el club use estos datos solo para responder a mi solicitud.</span>
          </label>
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-6">
          <button type="submit" className="btn-primary" disabled={status.state === "sending"}>
            <Mark />
            <Label>{status.state === "sending" ? "Enviando…" : "Enviar inscripción"}</Label>
          </button>
          <p id="inscripcion-estado" role="status" aria-live="polite" className="form-status" data-state={status.state}>
            {status.message}
          </p>
        </div>
      </form>
    </section>
  );
}
