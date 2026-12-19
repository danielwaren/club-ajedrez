import { classes, memberships } from "@/lib/content";
import { SectionHead } from "./SectionHead";

export function Classes() {
  return (
    <section id="clases" aria-labelledby="clases-titulo" className="info-section">
      <SectionHead id="clases" index="04" label="Clases y talleres" title={<>Del primer movimiento <em>a la primera partida valorada.</em></>}>
        <p>
          Grupos reducidos por edad y nivel, guiados por monitores y maestros del club. La primera clase es gratuita:
          ven, juega y decide.
        </p>
      </SectionHead>

      <ul className="mt-16 border-t border-graphite">
        {classes.map((c) => (
          <li key={c.name} className="class-row" data-reveal>
            <h3 className="font-display text-[clamp(1.3rem,1.8vw,1.7rem)] leading-tight text-ivory">{c.name}</h3>
            <p className="eyebrow text-gold">{c.level}</p>
            <p className="text-bone">{c.text}</p>
            <p className="text-sm text-ivory/80">{c.schedule}</p>
          </li>
        ))}
      </ul>

      <div className="mt-20 grid gap-px bg-graphite md:grid-cols-3" role="list" aria-label="Membresías">
        {memberships.map((m) => (
          <div key={m.name} role="listitem" className="bg-ink p-8 md:p-10" data-reveal>
            <p className="eyebrow">{m.name}</p>
            <p className="mt-4 font-display text-[2.6rem] leading-none text-ivory">{m.price}</p>
            <p className="mt-4 text-sm leading-relaxed text-bone">{m.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
