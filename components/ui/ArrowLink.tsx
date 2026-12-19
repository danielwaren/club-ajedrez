import type { ReactNode } from "react";

/**
 * Enlace secundario: rótulo en mono y una flecha que, al pasar el cursor,
 * dibuja el salto en "L" del caballo.
 */
export function ArrowLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={`btn-line ${className}`}>
      <span>{children}</span>
      <svg aria-hidden viewBox="0 0 40 20" className="btn-knight">
        <path className="kn-base" d="M1 15 H27" />
        <path className="kn-leg" d="M27 15 V4" pathLength={1} />
        <path className="kn-head" d="M23 8 L27 4 L31 8" pathLength={1} />
        <circle className="kn-dot" cx="0" cy="0" r="1.6" />
      </svg>
    </a>
  );
}
