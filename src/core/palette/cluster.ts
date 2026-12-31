import { rgbToOklab } from "../color/conversions.ts";
import type { Histogram } from "../extraction/histogram.ts";
import type { OKLab } from "../types.ts";

/** Distância OKLab até a qual duas cores pertencem ao mesmo grupo. */
const RADIUS = 0.08;
/** Teto de grupos: limita o custo em imagens com cores muito espalhadas. */
const MAX_CLUSTERS = 96;
/** Uma potência de 2 mantém exatas as somas de coordenadas ponderadas. */
const LAB_SCALE = 1 << 20;

/** O histograma em OKLab, com um array por campo. */
export interface LabBins {
  size: number;
  weight: Float64Array;
  l: Float64Array;
  a: Float64Array;
  b: Float64Array;
  totalWeight: number;
}

export interface Cluster {
  color: OKLab;
  weight: number;
}

/**
 * Converte os grupos para OKLab e arredonda para múltiplos de 2^-20. Isso
 * absorve diferenças de último bit que motores JavaScript podem ter em
 * `Math.cbrt` e `**`; daí em diante só há operações com resultado definido.
 */
export function histogramToOklab(histogram: Histogram): LabBins {
  const { size, weight, totalWeight } = histogram;
  const l = new Float64Array(size);
  const a = new Float64Array(size);
  const b = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    const lab = rgbToOklab({ r: histogram.r[i], g: histogram.g[i], b: histogram.b[i] });
    l[i] = Math.round(lab.l * LAB_SCALE) / LAB_SCALE;
    a[i] = Math.round(lab.a * LAB_SCALE) / LAB_SCALE;
    b[i] = Math.round(lab.b * LAB_SCALE) / LAB_SCALE;
  }
  return { size, weight, l, a, b, totalWeight };
}

/** Posições do maior para o menor peso; empates pela menor posição. */
function orderByWeight(weight: Float64Array): Float64Array {
  const size = weight.length;
  // Peso e posição em um único inteiro: ordena sem comparador, bem mais rápido.
  const keys = new Float64Array(size);
  for (let i = 0; i < size; i++) keys[i] = weight[i] * size + (size - 1 - i);
  keys.sort().reverse();
  for (let i = 0; i < size; i++) keys[i] = size - 1 - (keys[i] % size);
  return keys;
}

/**
 * Agrupa em uma passada, da cor mais para a menos frequente: cada uma entra no
 * grupo com a semente mais próxima ou, se estiver longe de todas, abre um novo.
 * O resultado vem ordenado do maior para o menor peso.
 */
export function clusterBins(bins: LabBins): Cluster[] {
  const seedL = new Float64Array(MAX_CLUSTERS);
  const seedA = new Float64Array(MAX_CLUSTERS);
  const seedB = new Float64Array(MAX_CLUSTERS);
  const clusters: Cluster[] = [];

  for (const i of orderByWeight(bins.weight)) {
    const l = bins.l[i];
    const a = bins.a[i];
    const b = bins.b[i];
    const weight = bins.weight[i];

    let nearest = -1;
    let nearestDistance = Infinity;
    for (let k = 0; k < clusters.length; k++) {
      const dl = l - seedL[k];
      const da = a - seedA[k];
      const db = b - seedB[k];
      const distance = dl * dl + da * da + db * db;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = k;
      }
    }

    if (nearestDistance > RADIUS * RADIUS && clusters.length < MAX_CLUSTERS) {
      nearest = clusters.length;
      seedL[nearest] = l;
      seedA[nearest] = a;
      seedB[nearest] = b;
      clusters.push({ color: { l: 0, a: 0, b: 0 }, weight: 0 });
    }

    const cluster = clusters[nearest];
    cluster.weight += weight;
    cluster.color.l += l * weight;
    cluster.color.a += a * weight;
    cluster.color.b += b * weight;
  }

  for (const { color, weight } of clusters) {
    color.l /= weight;
    color.a /= weight;
    color.b /= weight;
  }
  // sort é estável: empates mantêm a ordem de criação.
  return clusters.sort((x, y) => y.weight - x.weight);
}
