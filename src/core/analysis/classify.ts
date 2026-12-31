import { maxChroma } from "../color/gamut.ts";
import type { Intensity, OKLCH, Tone } from "../types.ts";

const DARK_BELOW = 0.4;
const LIGHT_FROM = 0.75;

const NEUTRAL_BELOW = 0.03;
/** Perto do preto a matiz não é visível, mesmo que o croma calculado seja maior. */
const NEAR_BLACK = 0.15;
const VIBRANT_FROM = 0.08;
/** A partir deste croma a cor é vibrante em qualquer matiz. */
const ALWAYS_VIBRANT_FROM = 0.12;
/** Abaixo dele, fração do croma máximo do sRGB exigida de uma cor vibrante. */
const VIBRANT_RATIO = 0.6;

/**
 * Classifica por luminosidade e croma em OKLCH.
 *
 * O croma máximo varia muito com a matiz: um ciano puro tem metade do croma de
 * um azul puro. Por isso cores de croma moderado são comparadas com o máximo
 * possível para elas.
 */
export function classifyColor({ l, c, h }: OKLCH): { tone: Tone; intensity: Intensity } {
  return {
    tone: l < DARK_BELOW ? "dark" : l >= LIGHT_FROM ? "light" : "mid",
    intensity:
      c < NEUTRAL_BELOW || l < NEAR_BLACK
        ? "neutral"
        : c >= ALWAYS_VIBRANT_FROM || (c >= VIBRANT_FROM && c >= VIBRANT_RATIO * maxChroma(l, h))
          ? "vibrant"
          : "muted",
  };
}
