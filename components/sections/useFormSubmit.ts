"use client";

import { useState } from "react";

export type FormStatus = { state: "idle" | "sending" | "ok" | "error"; message?: string };

/** Envía un formulario como JSON a /api/formulario y expone su estado. */
export function useFormSubmit(kind: "inscripcion" | "contacto") {
  const [status, setStatus] = useState<FormStatus>({ state: "idle" });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    setStatus({ state: "sending" });
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const res = await fetch("/api/formulario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ...data }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "No pudimos enviar el formulario.");
      form.reset();
      setStatus({
        state: "ok",
        message:
          kind === "inscripcion"
            ? "Recibimos tu solicitud. Te escribiremos en menos de 48 horas para confirmar tu lugar."
            : "Gracias por escribirnos. Te responderemos pronto.",
      });
    } catch (err) {
      setStatus({ state: "error", message: err instanceof Error ? err.message : "Error inesperado." });
    }
  };

  return { status, onSubmit };
}
