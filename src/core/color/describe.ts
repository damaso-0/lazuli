import type { Color, RGB } from "../types.ts";
import { oklabToOklch, rgbToHex, rgbToOklab } from "./conversions.ts";

/** Representações da mesma cor, todas a partir do RGB arredondado. */
export function describeColor({ r, g, b }: RGB): Color {
  const rgb = { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  const { l, c, h } = oklabToOklch(rgbToOklab(rgb));
  return {
    hex: rgbToHex(rgb),
    rgb,
    oklch: { l: round(l, 1e4), c: round(c, 1e4), h: round(h, 1e2) % 360 },
  };
}

function round(value: number, scale: number): number {
  return Math.round(value * scale) / scale;
}
