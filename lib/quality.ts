/** Nivel de calidad gráfica según el dispositivo. */
export type Tier = "high" | "low";

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Calidad forzada desde la URL (?calidad=baja | ?calidad=alta), o null si se detecta sola. */
export function forcedTier(): Tier | null {
  if (typeof window === "undefined") return null;
  const forced = new URLSearchParams(window.location.search).get("calidad");
  if (forced === "baja") return "low";
  if (forced === "alta") return "high";
  return null;
}

export function detectTier(): Tier {
  if (typeof window === "undefined") return "low";
  const forced = forcedTier();
  if (forced) return forced;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  /* Se mide la pantalla, no la ventana: un notebook de 1366×768 deja una ventana de
     ~650 px de alto y no por eso es un teléfono. */
  const small = Math.min(window.screen.width, window.screen.height) < 700;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData || coarse || small || cores < 4 || memory < 4) return "low";
  return "high";
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
