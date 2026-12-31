import { oklabToOklch, rgbToOklab } from "../color/conversions.ts";
import { describeColor } from "../color/describe.ts";
import { oklchToRgb } from "../color/gamut.ts";
import type { RGB, TonalStep } from "../types.ts";

/** Luminosidade OKLCH de cada passo. */
const STEPS: [step: number, lightness: number][] = [
  [50, 0.975],
  [100, 0.945],
  [200, 0.89],
  [300, 0.82],
  [400, 0.73],
  [500, 0.64],
  [600, 0.55],
  [700, 0.47],
  [800, 0.39],
  [900, 0.32],
  [950, 0.23],
];

/**
 * Gera 11 tons da mesma matiz, do mais claro (50) ao mais escuro (950).
 *
 * A cor recebida aparece sem alteração no passo de luminosidade mais próxima. O
 * croma diminui em direção ao branco e ao preto, para os extremos não saturarem.
 */
export function generateTonalScale(base: RGB): TonalStep[] {
  const { l: baseL, c, h } = oklabToOklch(rgbToOklab(base));

  let baseIndex = 0;
  STEPS.forEach(([, l], i) => {
    if (Math.abs(l - baseL) < Math.abs(STEPS[baseIndex][1] - baseL)) baseIndex = i;
  });

  return STEPS.map(([step, l], i) => {
    if (i === baseIndex) return { step, ...describeColor(base) };
    const t = l > baseL ? (l - baseL) / (1 - baseL) : (baseL - l) / baseL;
    return { step, ...describeColor(oklchToRgb({ l, c: c * (1 - t * t), h })) };
  });
}
