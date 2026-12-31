import { oklabToOklch, rgbToOklab } from "../color/conversions.ts";
import { describeColor } from "../color/describe.ts";
import { oklchToRgb } from "../color/gamut.ts";
import type { Color, HarmonyType, OKLCH, RGB } from "../types.ts";

const rotate =
  (...angles: number[]) =>
  ({ l, c, h }: OKLCH): OKLCH[] =>
    angles.map((angle) => ({ l, c, h: (h + angle + 360) % 360 }));

const VARIATIONS: Record<HarmonyType, (base: OKLCH) => OKLCH[]> = {
  complementary: rotate(180),
  analogous: rotate(-30, 30),
  triadic: rotate(120, 240),
  // Mais clara, mais escura e menos saturada.
  monochromatic: ({ l, c, h }) => [
    { l: l + (1 - l) * 0.4, c, h },
    { l: l * 0.6, c, h },
    { l, c: c * 0.4, h },
  ],
};

/**
 * Gera as cores que harmonizam com `base`, que vem sempre primeiro.
 *
 * As matizes giram em OKLCH, com a mesma luminosidade. Cinzas não têm matiz:
 * para eles, só a harmonia monocromática produz cores diferentes da base.
 */
export function generateHarmony(base: RGB, type: HarmonyType): Color[] {
  if (!Object.hasOwn(VARIATIONS, type)) throw new RangeError(`Harmonia inválida: ${type}`);
  const variations = VARIATIONS[type](oklabToOklch(rgbToOklab(base)));
  return [describeColor(base), ...variations.map((color) => describeColor(oklchToRgb(color)))];
}
