import { chapters } from "@/lib/content";
import type { ChapterKey } from "@/lib/timeline";

const KEYS: ChapterKey[] = ["origen", "tablero", "movimiento", "comunidad", "final"];

/** Riel lateral con los capítulos; StoryDirector marca el actual (data-current). */
export function ChapterRail() {
  return (
    <nav aria-label="Capítulos de la historia" className="chapter-rail">
      <ol>
        {chapters.map((c, i) => (
          <li key={c.id}>
            <a href={`#${c.id}`} data-rail={KEYS[i]} data-current={i === 0}>
              <span className="rail-num">{c.numeral}</span>
              <span className="rail-title">{c.title}</span>
            </a>
          </li>
        ))}
        <li>
          <a href="#club" data-rail="info" data-current={false}>
            <span className="rail-num">·</span>
            <span className="rail-title">El club</span>
          </a>
        </li>
      </ol>
    </nav>
  );
}
