import { news } from "@/lib/content";
import { SectionHead } from "./SectionHead";

const fmt = new Intl.DateTimeFormat("es-CL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function News() {
  return (
    <section id="noticias" aria-labelledby="noticias-titulo" className="info-section">
      <SectionHead id="noticias" index="05" label="Noticias y actividades" title={<>Lo que pasa <em>en la sala.</em></>} />

      <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-10">
        {news.map((n, i) => (
          <article key={n.title} aria-labelledby={`noticia-${i}`} className="news-item" data-reveal>
            <time dateTime={n.date} className="eyebrow">
              {fmt.format(new Date(n.date))}
            </time>
            <h3 id={`noticia-${i}`} className="mt-4 font-display text-[1.9rem] leading-[1.1] text-ivory">
              {n.title}
            </h3>
            <p className="mt-4 leading-relaxed text-bone">{n.excerpt}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
