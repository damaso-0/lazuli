import type { PixelSource, RGB } from "../types.ts";

const BIN_COUNT = 1 << 15; // 5 bits por canal

/**
 * Grupos de cor não vazios, em ordem crescente de índice de bin. Um array por
 * campo: a posição `i` descreve o mesmo grupo em todos eles.
 */
export interface Histogram {
  size: number;
  /** Soma dos alphas (0 a 255) dos pixels do grupo. */
  weight: Float64Array;
  /** Cor média ponderada do grupo, em sRGB [0, 255]. */
  r: Float64Array;
  g: Float64Array;
  b: Float64Array;
  totalWeight: number;
}

export function assertPixelSource(source: PixelSource): void {
  const { data, width, height } = source;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError(`Dimensões inválidas: ${width}x${height}`);
  }
  if (data.length !== width * height * 4) {
    throw new RangeError(
      `Esperados ${width * height * 4} bytes RGBA para ${width}x${height}, recebidos ${data.length}`,
    );
  }
}

/**
 * Quantiza os pixels em RGB 5-5-5, guardando a cor média real de cada grupo.
 *
 * Os acumuladores só recebem inteiros, exatos em Float64 até 2^53; por isso o
 * resultado não depende da ordem dos pixels nem do ambiente.
 *
 * Sem `background`, cada pixel pesa o seu alpha (0 é ignorado). Com
 * `background`, o pixel é composto sobre a cor e todos pesam igual.
 * A entrada já deve ter passado por `assertPixelSource`.
 */
export function buildHistogram(source: PixelSource, background?: RGB): Histogram {
  const { data } = source;

  const weight = new Float64Array(BIN_COUNT);
  const sumR = new Float64Array(BIN_COUNT);
  const sumG = new Float64Array(BIN_COUNT);
  const sumB = new Float64Array(BIN_COUNT);

  if (background) {
    const bgR = Math.round(background.r);
    const bgG = Math.round(background.g);
    const bgB = Math.round(background.b);
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      const rest = 255 - alpha;
      // Valores compostos em escala 255x, para permanecerem inteiros.
      const r = data[i] * alpha + bgR * rest;
      const g = data[i + 1] * alpha + bgG * rest;
      const b = data[i + 2] * alpha + bgB * rest;
      const bin =
        (((r / 255) >> 3) << 10) | (((g / 255) >> 3) << 5) | ((b / 255) >> 3);
      weight[bin] += 255;
      sumR[bin] += r;
      sumG[bin] += g;
      sumB[bin] += b;
    }
  } else {
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const bin = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      weight[bin] += alpha;
      sumR[bin] += r * alpha;
      sumG[bin] += g * alpha;
      sumB[bin] += b * alpha;
    }
  }

  // Compacta no próprio lugar: `size` nunca ultrapassa `bin`.
  let size = 0;
  let totalWeight = 0;
  for (let bin = 0; bin < BIN_COUNT; bin++) {
    const w = weight[bin];
    if (w === 0) continue;
    weight[size] = w;
    sumR[size] = sumR[bin] / w;
    sumG[size] = sumG[bin] / w;
    sumB[size] = sumB[bin] / w;
    totalWeight += w;
    size++;
  }

  // slice (e não subarray) libera os buffers de 32.768 posições.
  return {
    size,
    weight: weight.slice(0, size),
    r: sumR.slice(0, size),
    g: sumG.slice(0, size),
    b: sumB.slice(0, size),
    totalWeight,
  };
}
