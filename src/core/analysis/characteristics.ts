import { chromaOf } from "../color/distance.ts";
import type { LabBins } from "../palette/cluster.ts";
import type { Characteristics } from "../types.ts";

/** Abaixo disto, quente e frio se equilibram ou a imagem é quase cinza. */
const TEMPERATURE_THRESHOLD = 0.01;

/** Médias ponderadas da imagem inteira. */
export function describeBins(bins: LabBins): Characteristics {
  const { size, weight, l, a, b, totalWeight } = bins;
  if (totalWeight === 0) return { lightness: 0, chroma: 0, contrast: 0, temperature: "neutral" };

  let lightness = 0;
  let chroma = 0;
  let warmth = 0;
  for (let i = 0; i < size; i++) {
    lightness += l[i] * weight[i];
    chroma += chromaOf(a[i], b[i]) * weight[i];
    // Projeção no eixo quente-frio: matiz 60° (laranja) contra 240° (azul).
    warmth += (0.5 * a[i] + 0.866 * b[i]) * weight[i];
  }
  lightness /= totalWeight;
  warmth /= totalWeight;

  let variance = 0;
  for (let i = 0; i < size; i++) variance += (l[i] - lightness) ** 2 * weight[i];

  return {
    lightness,
    chroma: chroma / totalWeight,
    contrast: Math.sqrt(variance / totalWeight),
    temperature:
      warmth > TEMPERATURE_THRESHOLD
        ? "warm"
        : warmth < -TEMPERATURE_THRESHOLD
          ? "cool"
          : "neutral",
  };
}
