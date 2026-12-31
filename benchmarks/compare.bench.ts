import { buildHistogram } from "../src/core/extraction/histogram.ts";
import { rgbToOklab } from "../src/core/index.ts";
import { clusterBins, histogramToOklab, type LabBins } from "../src/core/palette/cluster.ts";
import { selectPalette } from "../src/core/palette/select.ts";
import { kMeans, meanError, medianCut, minSeparation } from "./reference.ts";
import { makeImage, measure, patterns } from "./util.ts";

const accent = rgbToOklab({ r: 230, g: 30, b: 40 });
const images = {
  gradiente: patterns["gradiente"],
  "ruído": patterns["ruído"],
  // Cinzas suaves com 1% de vermelho: testa se o destaque sobrevive.
  destaque: (x: number, y: number): [number, number, number] =>
    x >= 0.45 && x < 0.55 && y >= 0.45 && y < 0.55 ? [230, 30, 40] : [200 * x, 200 * x, 200 * x],
};
const algorithms = {
  Lazuli: (bins: LabBins) => selectPalette(clusterBins(bins), 8).map((c) => c.color),
  "Median Cut": (bins: LabBins) => medianCut(bins, 8),
  "K-Means": (bins: LabBins) => kMeans(bins, 8),
};

const rows = [];
for (const [imagem, pattern] of Object.entries(images)) {
  const bins = histogramToOklab(buildHistogram(makeImage(128, 128, pattern)));
  for (const [algoritmo, run] of Object.entries(algorithms)) {
    const palette = run(bins);
    rows.push({
      imagem,
      algoritmo,
      ms: measure(() => run(bins)),
      "erro médio": +meanError(bins, palette).toFixed(4),
      "separação mínima": +minSeparation(palette).toFixed(4),
      "destaque preservado":
        imagem === "destaque" ? (palette.some((c) => minSeparation([c, accent]) < 0.02) ? "sim" : "não") : "-",
    });
  }
}
console.log("128x128, 8 cores. Erro menor e separação maior são melhores.");
console.table(rows);
