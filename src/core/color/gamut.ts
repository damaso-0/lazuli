import type { OKLCH, RGB } from "../types.ts";
import { oklabToLinearRgb, oklabToRgb, oklchToOklab } from "./conversions.ts";

/** Folga em luz linear: menos de meio nível de 8 bits, mesmo em tons escuros. */
const TOLERANCE = 1e-4;
/** Acima do croma de qualquer cor sRGB (cerca de 0.32). */
const CHROMA_LIMIT = 0.4;

function fits(color: OKLCH): boolean {
  const { r, g, b } = oklabToLinearRgb(oklchToOklab(color));
  return (
    Math.min(r, g, b) >= -TOLERANCE && Math.max(r, g, b) <= 1 + TOLERANCE
  );
}

/** Maior croma que o sRGB alcança nesta luminosidade e matiz. */
export function maxChroma(l: number, h: number): number {
  let low = 0;
  let high = CHROMA_LIMIT;
  // 16 divisões dão precisão de 0.4 / 2^16, abaixo do visível.
  for (let i = 0; i < 16; i++) {
    const c = (low + high) / 2;
    if (fits({ l, c, h })) low = c;
    else high = c;
  }
  return low;
}

/**
 * Converte para sRGB de 8 bits. Se a cor não couber no gamut, reduz só o croma,
 * preservando luminosidade e matiz.
 */
export function oklchToRgb(color: OKLCH): RGB {
  const l = Math.min(1, Math.max(0, color.l));
  const { c, h } = color;
  const fitted = fits({ l, c, h }) ? c : Math.min(c, maxChroma(l, h));
  const { r, g, b } = oklabToRgb(oklchToOklab({ l, c: fitted, h }));
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
}
