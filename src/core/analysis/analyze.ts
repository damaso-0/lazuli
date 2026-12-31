import { assertRgb, oklabToRgb } from "../color/conversions.ts";
import { describeColor } from "../color/describe.ts";
import { chromaOf, oklabDistanceSquared } from "../color/distance.ts";
import { assertPixelSource, buildHistogram } from "../extraction/histogram.ts";
import { maxSideFor, reducePixels } from "../extraction/reduce.ts";
import { type Cluster, clusterBins, histogramToOklab } from "../palette/cluster.ts";
import { selectPalette } from "../palette/select.ts";
import type {
  AnalysisResult,
  AnalyzeOptions,
  PaletteColor,
  PixelSource,
} from "../types.ts";
import { describeBins } from "./characteristics.ts";
import { classifyColor } from "./classify.ts";

/** Croma mínimo para uma cor servir de destaque. */
const ACCENT_MIN_CHROMA = 0.06;

/** Extrai a paleta e as características de pixels já decodificados. */
export function analyzePixels(source: PixelSource, options: AnalyzeOptions = {}): AnalysisResult {
  const { colors = 8, quality, background } = options;
  if (!Number.isInteger(colors) || colors < 1) {
    throw new RangeError(`colors deve ser um inteiro maior que zero, recebido ${colors}`);
  }
  const maxSide = maxSideFor(quality);
  assertPixelSource(source);
  if (background) assertRgb(background);

  const histogram = buildHistogram(reducePixels(source, maxSide), background);
  const bins = histogramToOklab(histogram);
  const selected = selectPalette(clusterBins(bins), colors);

  const palette = selected.map((cluster) => toPaletteColor(cluster, bins.totalWeight));
  const dominant = palette[0] ?? null;
  const accentIndex = findAccent(selected);

  return {
    dominant,
    accent: accentIndex === -1 ? null : palette[accentIndex],
    palette: [...palette].sort((x, y) => y.share - x.share),
    characteristics: describeBins(bins),
  };
}

/** Maior croma × distância da dominante, que por isso nunca é escolhida. */
function findAccent(selected: Cluster[]): number {
  let best = 0;
  let index = -1;
  for (let i = 1; i < selected.length; i++) {
    const { color } = selected[i];
    const chroma = chromaOf(color.a, color.b);
    if (chroma < ACCENT_MIN_CHROMA) continue;
    const score = chroma * Math.sqrt(oklabDistanceSquared(color, selected[0].color));
    if (score > best) {
      best = score;
      index = i;
    }
  }
  return index;
}

function toPaletteColor({ color, weight }: Cluster, totalWeight: number): PaletteColor {
  const described = describeColor(oklabToRgb(color));
  return { ...described, ...classifyColor(described.oklch), share: weight / totalWeight };
}
