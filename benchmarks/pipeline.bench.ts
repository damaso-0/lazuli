import { buildHistogram } from "../src/core/extraction/histogram.ts";
import { analyzePixels, type Quality } from "../src/core/index.ts";
import { clusterBins, histogramToOklab } from "../src/core/palette/cluster.ts";
import { selectPalette } from "../src/core/palette/select.ts";
import { makeImage, measure, patterns } from "./util.ts";

console.log(`Node ${process.version} ${process.platform}-${process.arch}, medianas em ms`);

console.log("\nCusto de cada etapa");
const stages = [];
for (const side of [128, 192]) {
  for (const [imagem, pattern] of Object.entries(patterns)) {
    const image = makeImage(side, side, pattern);
    const histogram = buildHistogram(image);
    const bins = histogramToOklab(histogram);
    const clusters = clusterBins(bins);
    stages.push({
      lado: side,
      imagem,
      cores: histogram.size,
      grupos: clusters.length,
      histograma: measure(() => buildHistogram(image)),
      OKLab: measure(() => histogramToOklab(histogram)),
      agrupamento: measure(() => clusterBins(bins)),
      "seleção": measure(() => selectPalette(clusters, 8)),
    });
  }
}
console.table(stages);

console.log("\nanalyzePixels completo a partir de 4000x3000");
const totals = [];
for (const [imagem, pattern] of Object.entries(patterns)) {
  const image = makeImage(4000, 3000, pattern);
  const row: Record<string, string | number> = { imagem };
  for (const quality of ["ultra-fast", "fast", "balanced", "detailed"] satisfies Quality[]) {
    row[quality] = measure(() => analyzePixels(image, { quality }));
  }
  totals.push(row);
}
console.table(totals);
