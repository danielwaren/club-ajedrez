import type { ReactNode } from "react";

/** Las secciones se numeran con las jugadas de la partida del relato. */
const MOVES = ["1.e4", "1…e5", "2.Cf3", "2…Cc6", "3.Ac4", "3…Ac5", "4.O-O", "4…Cf6"];

/** Encabezado editorial de sección: jugada, rótulo, título y entrada. */
export function SectionHead({
  id,
  index,
  label,
  title,
  children,
}: {
  id: string;
  index: string;
  label: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="grid gap-8 md:grid-cols-12">
      <p className="eyebrow flex items-center gap-4 md:col-span-3">
        <span className="text-gold" title={`Sección ${index}`}>
          {MOVES[Number(index) - 1] ?? index}
        </span>
        <span aria-hidden className="h-px w-10 bg-gold/50" />
        <span>{label}</span>
      </p>
      <div className="md:col-span-9">
        <h2 id={`${id}-titulo`} className="display text-[clamp(1.75rem,3vw,3.1rem)]" data-reveal>
          {title}
        </h2>
        {children && (
          <div className="body mt-6 max-w-[58ch]" data-reveal>
            {children}
          </div>
        )}
      </div>
    </header>
  );
}
