/**
 * Texto de botón que "rueda" al pasar el cursor: una copia (vía data-t)
 * entra desde abajo mientras el original sale por arriba. Solo CSS.
 */
export function Label({ children }: { children: string }) {
  return (
    <span className="btn-roll">
      <span data-t={children}>{children}</span>
    </span>
  );
}

/**
 * El peón de los botones: en reposo es un contorno de latón; al pasar el
 * cursor se rellena y avanza una casilla (como la primera jugada, 1.e4).
 */
export function Mark() {
  return (
    <svg aria-hidden viewBox="0 0 14 18" className="btn-pawn">
      <circle cx="7" cy="4.1" r="2.6" />
      <path d="M4.3 8.1h5.4M5.3 8.1c0 2.7-.8 4.3-1.9 5.4h7.2c-1.1-1.1-1.9-2.7-1.9-5.4" />
      <path d="M2.3 13.5h9.4v2.9H2.3z" />
    </svg>
  );
}
