import type { ContrastCheck, RGB } from "../types.ts";
import { assertRgb, srgbToLinear } from "./conversions.ts";

/** Luminância relativa da WCAG 2.x, em [0, 1]. */
export function relativeLuminance(color: RGB): number {
  assertRgb(color);
  const { r, g, b } = color;
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

/** Razão de contraste da WCAG 2.x, de 1 a 21. A ordem das cores não importa. */
export function contrastRatio(x: RGB, y: RGB): number {
  const lx = relativeLuminance(x);
  const ly = relativeLuminance(y);
  return (Math.max(lx, ly) + 0.05) / (Math.min(lx, ly) + 0.05);
}

/** Verifica os níveis da WCAG 2.x para texto sobre um fundo. */
export function checkContrast(foreground: RGB, background: RGB): ContrastCheck {
  const ratio = contrastRatio(foreground, background);
  return {
    ratio,
    aa: ratio >= 4.5,
    aaLarge: ratio >= 3,
    aaa: ratio >= 7,
    aaaLarge: ratio >= 4.5,
  };
}

/**
 * Devolve a candidata com maior contraste sobre o fundo; em empate, a primeira.
 * Com o padrão (preto e branco), o resultado sempre atende ao nível AA.
 */
export function pickReadableColor(
  background: RGB,
  candidates: readonly RGB[] = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
  ],
): RGB {
  if (candidates.length === 0) throw new RangeError("candidates não pode ser vazio");
  return candidates.reduce((best, color) =>
    contrastRatio(color, background) > contrastRatio(best, background) ? color : best,
  );
}
