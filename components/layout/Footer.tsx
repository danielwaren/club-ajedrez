import { infoNav, site } from "@/lib/content";

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="info-section !pb-12 !pt-24">
      <div className="grid gap-12 border-t border-graphite pt-12 md:grid-cols-12">
        <div className="md:col-span-5">
          <p className="font-display text-[clamp(1.7rem,3.2vw,2.8rem)] leading-none tracking-[0.12em] text-ivory">{site.name.toUpperCase()}</p>
          <p className="eyebrow mt-4">Club de ajedrez · desde {site.founded}</p>
        </div>
        <nav aria-label="Pie de página" className="md:col-span-4">
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {infoNav.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} className="text-bone transition-colors hover:text-ivory">
                  {n.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ul className="space-y-2 text-sm md:col-span-3">
          {site.social.map((s) => (
            <li key={s.label}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-bone transition-colors hover:text-ivory">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-16 text-xs text-bone/70">
        © {year} {site.fullName}. Piezas y tablero modelados en tiempo real con Three.js.
      </p>
    </footer>
  );
}
