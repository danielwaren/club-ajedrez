import { CHAPTERS, BEATS, TEXT_WINDOWS } from "@/lib/timeline";
import { beats, chapters, personalities, pillars, stats } from "@/lib/content";
import { GAME, GAME_TEXT } from "@/lib/chess";
import { ArrowLink } from "../ui/ArrowLink";
import { Label, Mark } from "@/components/ui/Label";

const win = (w: readonly [number, number]) => ({
  "data-from": Number.isFinite(w[0]) ? w[0] : -99999,
  "data-to": Number.isFinite(w[1]) ? w[1] : 99999,
  // El primer capítulo se ve desde el primer pintado (antes de que corra JS).
  "data-active": String(!Number.isFinite(w[0])),
});

const NOTATION = GAME.map((m, i) => ({ n: i % 2 === 0 ? `${i / 2 + 1}.` : "", san: m.san }));

function Eyebrow({ index }: { index: number }) {
  const c = chapters[index];
  return (
    <p className="eyebrow mb-6 flex items-center gap-3 md:gap-4">
      <span className="shrink-0 whitespace-nowrap text-gold">Capítulo {c.numeral}</span>
      <span aria-hidden className="h-px w-6 shrink-0 bg-gold/50 md:w-10" />
      <span className="whitespace-nowrap">{c.title}</span>
    </p>
  );
}

/**
 * Los cinco capítulos de la historia. Todo el texto se renderiza en el servidor
 * (indexable); StoryDirector solo decide qué bloque está visible.
 */
export function Story() {
  return (
    <div id="relato" className="relative">
      {/* Un solo velo fijo para todo el relato: cambia de forma con el capítulo
          (abajo, a la derecha o a la izquierda) con un fundido, sin bordes. */}
      <div className="story-scrim" aria-hidden>
        <i className="sc-bottom" />
        <i className="sc-right" />
        <i className="sc-left" />
      </div>
      {/* I — EL ORIGEN */}
      <section
        id={chapters[0].id}
        aria-labelledby="titulo-origen"
        className="relative"
        style={{ height: `${CHAPTERS.origen.len}vh` }}
      >
        <div className="sticky top-0 flex h-svh items-end">
          {/* Composición centrada: el rey ocupa el hueco entre el encabezado y este bloque
              (CameraRig lo encuadra midiendo data-hero-text). */}
          <div
            data-hero-text
            className="story-block hero-block relative mx-auto flex w-full max-w-[1400px] flex-col items-center px-6 pb-[max(1.75rem,6svh)] text-center md:px-12 md:pb-[9svh]"
            {...win(TEXT_WINDOWS.origen)}
          >
            <Eyebrow index={0} />
            <h1 id="titulo-origen" className="display max-w-[16ch] text-[clamp(2rem,4vw,4rem)]">
              Todo comienza con <em>un movimiento.</em>
            </h1>
            <p className="lead mt-4 max-w-[36ch] md:mt-6">
              El pensamiento estratégico, la paciencia y la inteligencia se encuentran en un mismo tablero.
            </p>
            <a href={`#${chapters[1].id}`} className="btn-primary mt-6 md:mt-8">
              <Mark />
              <Label>Descubrir el club</Label>
            </a>
          </div>
          {/* Ficha del club, en el costado izquierdo (espejo del riel de capítulos). */}
          <div className="hero-ficha">
            <dl className="story-block" aria-label="El club en cifras" {...win(TEXT_WINDOWS.origen)}>
              {stats.map((st) => (
                <div key={st.label}>
                  <dt>{st.label}</dt>
                  <dd>{st.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="scroll-cue" aria-hidden>
            <span>Desliza</span>
            <i />
          </div>
        </div>
      </section>

      {/* II — EL TABLERO */}
      <section
        id={chapters[1].id}
        aria-labelledby="titulo-tablero"
        className="relative"
        style={{ height: `${CHAPTERS.tablero.len}vh` }}
      >
        <div className="sticky top-0 flex h-svh items-end md:items-center md:pt-20">
          <div className="relative mx-auto grid w-full max-w-[1400px] px-6 pb-[10vh] md:grid-cols-12 md:px-12 md:pb-0">
            <div className="story-block md:col-span-5 md:col-start-8" {...win(TEXT_WINDOWS.tablero)}>
              <Eyebrow index={1} />
              <h2 id="titulo-tablero" className="display text-[clamp(1.75rem,3.1vw,3.2rem)]">
                64 casillas. 32 piezas. <em>Infinitas posibilidades.</em>
              </h2>
              <p className="body mt-6 max-w-[44ch]">
                El ajedrez es un lenguaje sin palabras: cada pieza tiene un movimiento y una personalidad. Aprender
                a combinarlas es aprender a pensar con orden, a medir riesgos y a ver más allá del momento.
              </p>
              <dl className="tall-only mt-8 hidden grid-cols-2 gap-x-8 gap-y-4 sm:grid">
                {personalities.map((p) => (
                  <div key={p.piece} className="border-t border-graphite pt-3">
                    <dt className="eyebrow text-ivory">{p.piece}</dt>
                    <dd className="mt-1 text-sm leading-relaxed text-bone">{p.note}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* III — CADA MOVIMIENTO CUENTA */}
      <section
        id={chapters[2].id}
        aria-labelledby="titulo-movimiento"
        className="relative"
        style={{ height: `${CHAPTERS.movimiento.len}vh` }}
      >
        <div className="sticky top-0 flex h-svh items-end">
          <div className="relative mx-auto w-full max-w-[1400px] px-6 pb-[9vh] md:px-12">
            <div className="relative min-h-[46vh] md:min-h-[40vh]">
              <div className="story-block absolute inset-x-0 bottom-0 md:max-w-[56ch]" {...win(TEXT_WINDOWS.movimientoIntro)}>
                <Eyebrow index={2} />
                <h2 id="titulo-movimiento" className="display text-[clamp(1.7rem,2.9vw,3rem)]">
                  No se trata solamente de mover piezas. <em>Se trata de anticipar, comprender y decidir.</em>
                </h2>
              </div>

              <ol aria-label="Una partida, jugada a jugada">
                {beats.map((b, i) => (
                  <li key={b.piece} className="story-block absolute inset-x-0 bottom-0 md:max-w-[46ch]" {...win(BEATS[i].text)}>
                    <p className="eyebrow mb-4 text-gold">
                      {String(i + 1).padStart(2, "0")} · {b.piece}
                    </p>
                    <h3 className="display text-[clamp(1.6rem,2.6vw,2.7rem)]">{b.title}</h3>
                    <p className="body mt-4 max-w-[42ch]">{b.text}</p>
                  </li>
                ))}
              </ol>
            </div>

            <p
              className="score mt-8 hidden md:flex"
              aria-label={`Partida: Siciliana Najdorf. ${GAME_TEXT}`}
              data-from={470}
              data-to={932}
            >
              {NOTATION.map((m, i) => (
                <span key={i} data-move={i} aria-hidden>
                  {m.n && <b>{m.n}</b>}
                  {m.san}
                </span>
              ))}
            </p>
          </div>
        </div>
      </section>

      {/* IV — LA COMUNIDAD */}
      <section
        id={chapters[3].id}
        aria-labelledby="titulo-comunidad"
        className="relative"
        style={{ height: `${CHAPTERS.comunidad.len}vh` }}
      >
        <div className="sticky top-0 flex h-svh items-end md:items-center md:pt-20">
          <div className="relative mx-auto grid w-full max-w-[1400px] px-6 pb-[8vh] md:grid-cols-12 md:px-12 md:pb-0">
            <div className="story-block md:col-span-6" {...win(TEXT_WINDOWS.comunidad)}>
              <Eyebrow index={3} />
              <h2 id="titulo-comunidad" className="display text-[clamp(1.75rem,3.1vw,3.2rem)]">
                Un tablero nos reúne. <em>Una pasión nos conecta.</em>
              </h2>
              <p className="body mt-6 max-w-[46ch]">
                Las piezas dejan de enfrentarse y se sientan alrededor del mismo tablero. Así es este club: un lugar
                donde la competencia es la excusa y la comunidad es el motivo.
              </p>
              <ul className="tall-only mt-8 hidden gap-x-8 gap-y-3 sm:grid sm:grid-cols-3">
                {pillars.map((p) => (
                  <li key={p.title} className="border-t border-graphite pt-2">
                    <span className="eyebrow text-ivory">{p.title}</span>
                    <span className="mt-1 hidden text-xs leading-relaxed text-bone md:block">{p.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* V — TU PRÓXIMO MOVIMIENTO */}
      <section
        id={chapters[4].id}
        aria-labelledby="titulo-final"
        className="relative"
        style={{ height: `${CHAPTERS.final.len}vh` }}
      >
        <div className="sticky top-0 flex h-svh items-end">
          <div className="story-block relative mx-auto w-full max-w-[1400px] px-6 pb-[10vh] text-center md:px-12" {...win(TEXT_WINDOWS.final)}>
            <div className="flex justify-center">
              <Eyebrow index={4} />
            </div>
            <h2 id="titulo-final" className="display mx-auto max-w-[16ch] text-[clamp(2rem,4.2vw,4.3rem)]">
              Tu próxima jugada <em>comienza aquí.</em>
            </h2>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
              <a href="#inscripcion" className="btn-primary btn-lacre">
                <Mark />
                <Label>Únete al club</Label>
              </a>
              <ArrowLink href="#torneos">Conoce nuestros torneos</ArrowLink>
              <ArrowLink href="#contacto">Contáctanos</ArrowLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
