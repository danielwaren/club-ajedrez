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

export function detectTier(): Tier {
  if (typeof window === "undefined") return "low";
  // Forzar calidad desde la URL: ?calidad=baja | ?calidad=alta
  const forced = new URLSearchParams(window.location.search).get("calidad");
  if (forced === "baja") return "low";
  if (forced === "alta") return "high";
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData || coarse || small || cores < 4 || memory < 4) return "low";
  return "high";
}

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
