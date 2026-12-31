import type { PixelSource, Quality } from "../types.ts";

const MAX_SIDE: Record<Quality, number> = {
  "ultra-fast": 64,
  fast: 96,
  balanced: 128,
  detailed: 192,
};

/** Maior lado, em pixels, processado em cada nível de qualidade. */
export function maxSideFor(quality: Quality = "balanced"): number {
  if (!Object.hasOwn(MAX_SIDE, quality)) throw new RangeError(`quality inválida: ${quality}`);
  return MAX_SIDE[quality];
}

/** Dimensões com o maior lado limitado a `maxSide`, sem nunca ampliar. */
export function fitSize(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Limita o maior lado a `maxSide`, lendo o pixel central de cada célula.
 *
 * Amostrar em vez de tirar a média mantém só cores que existem na imagem e lê
 * apenas os pixels necessários. Em troca, padrões repetitivos muito finos podem
 * ser representados fora de proporção.
 */
export function reducePixels(source: PixelSource, maxSide: number): PixelSource {
  if (Math.max(source.width, source.height) <= maxSide) return source;

  const { width, height } = fitSize(source.width, source.height, maxSide);
  const data = new Uint8Array(width * height * 4);

  let out = 0;
  for (let y = 0; y < height; y++) {
    const row = Math.floor(((y + 0.5) * source.height) / height) * source.width;
    for (let x = 0; x < width; x++) {
      const i = (row + Math.floor(((x + 0.5) * source.width) / width)) * 4;
      data[out++] = source.data[i];
      data[out++] = source.data[i + 1];
      data[out++] = source.data[i + 2];
      data[out++] = source.data[i + 3];
    }
  }
  return { data, width, height };
}
