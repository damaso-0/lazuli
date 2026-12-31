import { getPalette } from "colorthief";
import { extractColors } from "extract-colors";
import { FastAverageColor } from "fast-average-color";
import { analyzeImage } from "lazuli/browser";
import { Vibrant } from "node-vibrant/browser";

export const COLORS = 8;

type Entry = { hex: string };
type Extract = (image: HTMLImageElement) => Promise<Entry[]>;

const average = new FastAverageColor();

/** Todas recebem o mesmo <img> já carregado e decodificado. */
export const clientLibraries: Record<string, Extract> = {
  Lazuli: async (image) => (await analyzeImage(image, { colors: COLORS })).palette,
  "Color Thief": async (image) => {
    const palette = (await getPalette(image, { colorCount: COLORS })) ?? [];
    return palette.map((c) => ({ hex: c.hex() }));
  },
  "node-vibrant": async (image) => {
    const swatches = Object.values(await Vibrant.from(image).getPalette());
    return swatches.filter((s) => s !== null).map((s) => ({ hex: s.hex }));
  },
  "extract-colors": async (image) =>
    (await extractColors(image)).sort((a, b) => b.area - a.area).slice(0, COLORS),
  "fast-average-color (só 1 cor)": async (image) => [
    { hex: average.getColor(image, { algorithm: "dominant" }).hex },
  ],
};
