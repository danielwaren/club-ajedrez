import { site, tournaments, type Tournament } from "@/lib/content";
import { SectionHead } from "./SectionHead";
import { SelectTournament } from "./SelectTournament";

const TZ = "America/Santiago";
const day = new Intl.DateTimeFormat("es-CL", { day: "2-digit", timeZone: TZ });
const month = new Intl.DateTimeFormat("es-CL", { month: "short", timeZone: TZ });
const weekday = new Intl.DateTimeFormat("es-CL", { weekday: "long", timeZone: TZ });
const hour = new Intl.DateTimeFormat("es-CL", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const full = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });

const STATUS: Record<Tournament["status"], string> = {
  abierta: "Inscripción abierta",
  pronto: "Próximamente",
  cerrada: "Cupos completos",
};

/** Enlace para añadir el torneo a Google Calendar (sin datos personales). */
function calendarUrl(t: Tournament) {
  const fmt = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const start = fmt(t.start);
  const end = fmt(t.end ?? new Date(new Date(t.start).getTime() + 5 * 3600_000).toISOString());
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${t.name} — ${site.fullName}`,
    dates: `${start}/${end}`,
    details: `${t.description}\n${t.format} · ${t.rhythm} · ${t.rated}`,
    location: `${site.address.street}, ${site.address.city}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function Tournaments() {
  return (
    <section id="torneos" aria-labelledby="torneos-titulo" className="info-section">
      <SectionHead id="torneos" index="03" label="Calendario de torneos" title={<>La temporada <em>2027.</em></>}>
        <p>
          Torneos clásicos, rápidos y blitz, con valoración FIDE y nacional. Los socios tienen descuento en todas las
          inscripciones y prioridad en los cupos.
        </p>
      </SectionHead>

      <ol className="mt-16 border-t border-graphite">
        {tournaments.map((t) => {
          const d = new Date(t.start);
          return (
            <li key={t.slug} className="tournament" data-reveal>
              <time dateTime={t.start} className="tournament-date">
                <span className="font-display text-[clamp(2.3rem,3.6vw,3.4rem)] leading-none text-ivory">{day.format(d)}</span>
                <span className="eyebrow mt-2 block">
                  {month.format(d).replace(".", "")} · {weekday.format(d)}
                </span>
              </time>
              <div className="tournament-body">
                <p className="eyebrow" data-status={t.status}>
                  {STATUS[t.status]}
                </p>
                <h3 className="mt-2 font-display text-[clamp(1.35rem,2vw,1.9rem)] leading-tight text-ivory">{t.name}</h3>
                <p className="mt-2 max-w-[52ch] text-bone">{t.description}</p>
                <dl className="tournament-meta mt-5">
                  <div>
                    <dt>Formato</dt>
                    <dd>{t.format}</dd>
                  </div>
                  <div>
                    <dt>Ritmo</dt>
                    <dd>{t.rhythm}</dd>
                  </div>
                  <div>
                    <dt>Valoración</dt>
                    <dd>{t.rated}</dd>
                  </div>
                  <div>
                    <dt>Inscripción</dt>
                    <dd>{t.fee}</dd>
                  </div>
                  <div>
                    <dt>Inicio</dt>
                    <dd>
                      {full.format(d)}, {hour.format(d)} h
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="tournament-actions">
                {t.status === "abierta" ? (
                  <SelectTournament slug={t.slug}>Inscribirme</SelectTournament>
                ) : (
                  <SelectTournament slug={t.slug} subtle>
                    {"Avisarme"}
                  </SelectTournament>
                )}
                <a href={calendarUrl(t)} target="_blank" rel="noopener noreferrer" className="btn-line text-xs">
                  <span>Añadir al calendario</span>
                  <i aria-hidden />
                </a>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
