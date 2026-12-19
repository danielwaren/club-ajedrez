/**
 * Alternativa sin WebGL: una composición estática en SVG con la misma
 * dirección de arte (rey a contraluz sobre un tablero en perspectiva).
 */
export function StaticBackdrop() {
  const squares = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      if ((r + f) % 2 === 0) squares.push(<rect key={`${r}-${f}`} x={f * 10} y={r * 10} width={10} height={10} />);
    }
  }
  return (
    <svg className="h-full w-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" role="presentation">
      <defs>
        <radialGradient id="sb-spot" cx="50%" cy="38%" r="55%">
          <stop offset="0" stopColor="#2a2620" />
          <stop offset="0.55" stopColor="#0d0c0b" />
          <stop offset="1" stopColor="#060606" />
        </radialGradient>
        <linearGradient id="sb-king" x1="0" x2="1">
          <stop offset="0" stopColor="#3a352d" />
          <stop offset="0.35" stopColor="#ece4d2" />
          <stop offset="0.6" stopColor="#b9b09c" />
          <stop offset="1" stopColor="#1a1917" />
        </linearGradient>
        <linearGradient id="sb-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#060606" stopOpacity="1" />
          <stop offset="0.5" stopColor="#060606" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#sb-spot)" />
      <g transform="translate(800 690) scale(1 0.32) rotate(45) translate(-400 -400)" opacity="0.5">
        <rect width="800" height="800" fill="#1b1a19" />
        <g transform="scale(10)" fill="#d9d0bd" opacity="0.6">
          {squares}
        </g>
        <rect x="-20" y="-20" width="840" height="840" fill="none" stroke="#b8955a" strokeWidth="3" />
      </g>
      <rect width="1600" height="1000" fill="url(#sb-fade)" />
      <g transform="translate(800 150)" fill="url(#sb-king)">
        <rect x="-9" y="0" width="18" height="70" />
        <rect x="-30" y="18" width="60" height="16" />
        <path d="M-46 92 Q-60 70 -40 70 L40 70 Q60 70 46 92 L36 120 L-36 120 Z" />
        <path d="M-34 120 Q-22 230 -30 330 L-60 350 L60 350 L30 330 Q22 230 34 120 Z" />
        <rect x="-74" y="350" width="148" height="18" rx="6" />
        <path d="M-80 368 Q-50 400 -98 440 L98 440 Q50 400 80 368 Z" />
        <rect x="-112" y="440" width="224" height="28" rx="8" />
      </g>
      <rect x="788" y="218" width="24" height="3" fill="#b8955a" />
    </svg>
  );
}
