import { history, mission, pillars, stats } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Club() {
  return (
    <>
      <section id="club" aria-labelledby="club-titulo" className="info-section">
        <SectionHead id="club" index="01" label="El club" title={<>Un lugar para pensar despacio <em>en un mundo que corre.</em></>}>
          <p>
            Escaque es un club de ajedrez abierto a cualquier persona que quiera aprender, competir o simplemente
            sentarse frente a un tablero. Tenemos sede propia con cuarenta mesas, sala de análisis y biblioteca, y
            una agenda que reúne cada semana a niñas y niños, juveniles, aficionados y maestros titulados.
          </p>
        </SectionHead>

        <dl className="mt-20 grid grid-cols-2 border-t border-graphite md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="border-b border-graphite py-8 pr-6 md:border-b-0 md:border-r md:last:border-r-0 md:pl-6 md:first:pl-0" data-reveal>
              <dt className="eyebrow">{s.label}</dt>
              <dd className="mt-3 font-display text-[clamp(2.1rem,3.4vw,3.3rem)] leading-none text-ivory">{s.value}</dd>
            </div>
          ))}
        </dl>

        <ul className="mt-20 grid gap-x-12 gap-y-10 md:grid-cols-3">
          {pillars.map((p, i) => (
            <li key={p.title} className="border-t border-graphite pt-5" data-reveal>
              <p className="eyebrow">
                <span className="text-gold">{String(i + 1).padStart(2, "0")}</span> · {p.title}
              </p>
              <p className="mt-3 text-[1.05rem] leading-relaxed text-ivory/85">{p.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="historia" aria-labelledby="historia-titulo" className="info-section">
        <SectionHead id="historia" index="02" label="Historia y misión" title={<>Cuatro generaciones <em>frente al mismo tablero.</em></>} />

        <div className="mt-16 grid gap-16 md:grid-cols-12">
          <blockquote className="md:col-span-5" data-reveal>
            <p className="font-display text-[clamp(1.3rem,1.9vw,1.8rem)] leading-snug text-ivory">“{mission}”</p>
            <footer className="eyebrow mt-6 text-gold">Nuestra misión</footer>
          </blockquote>

          <ol className="timeline md:col-span-6 md:col-start-7">
            {history.map((h) => (
              <li key={h.year} data-reveal>
                <span className="font-display text-3xl text-gold">{h.year}</span>
                <p className="mt-2 leading-relaxed text-ivory/85">{h.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
