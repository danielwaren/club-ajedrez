import { NextResponse } from "next/server";

/**
 * Recibe inscripciones y mensajes de contacto.
 * Si FORMS_WEBHOOK_URL está definida (Zapier, Make, Slack, Formspree, un servicio
 * de correo…), reenvía allí el JSON validado. Si no, lo registra en el servidor.
 */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hits = new Map<string, { n: number; t: number }>();

function rateLimited(ip: string) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now - h.t > 10 * 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  h.n++;
  return h.n > 8;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: "Demasiados envíos. Intenta de nuevo en unos minutos." }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Solicitud no válida." }, { status: 400 });
  }

  // Campo trampa: los bots lo rellenan, las personas no lo ven.
  if (str(body.sitio, 200)) return NextResponse.json({ ok: true });

  const kind = body.kind === "inscripcion" ? "inscripcion" : body.kind === "contacto" ? "contacto" : null;
  const nombre = str(body.nombre, 120);
  const email = str(body.email, 160);
  if (!kind) return NextResponse.json({ ok: false, error: "Formulario desconocido." }, { status: 400 });
  if (nombre.length < 2) return NextResponse.json({ ok: false, error: "Escribe tu nombre." }, { status: 422 });
  if (!EMAIL.test(email)) return NextResponse.json({ ok: false, error: "Revisa tu correo electrónico." }, { status: 422 });

  const payload =
    kind === "inscripcion"
      ? {
          kind,
          nombre,
          email,
          telefono: str(body.telefono, 30),
          categoria: str(body.categoria, 60),
          interes: str(body.interes, 60),
          torneo: str(body.torneo, 80),
          nivel: str(body.nivel, 60),
          mensaje: str(body.mensaje, 1500),
          consentimiento: body.consentimiento === "si",
        }
      : { kind, nombre, email, mensaje: str(body.mensaje, 2000) };

  if (kind === "inscripcion" && !payload.consentimiento) {
    return NextResponse.json({ ok: false, error: "Necesitamos tu consentimiento para responderte." }, { status: 422 });
  }
  if (kind === "contacto" && (payload.mensaje?.length ?? 0) < 5) {
    return NextResponse.json({ ok: false, error: "Escribe tu mensaje." }, { status: 422 });
  }

  const record = { ...payload, recibido: new Date().toISOString() };
  const webhook = process.env.FORMS_WEBHOOK_URL;
  if (webhook) {
    try {
      const res = await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!res.ok) throw new Error(String(res.status));
    } catch (err) {
      console.error("[formulario] fallo al reenviar", err);
      return NextResponse.json({ ok: false, error: "No pudimos enviar tu solicitud. Escríbenos por correo." }, { status: 502 });
    }
  } else {
    console.info("[formulario]", JSON.stringify(record));
  }

  return NextResponse.json({ ok: true });
}
