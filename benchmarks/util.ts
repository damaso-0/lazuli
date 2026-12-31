import type { PixelSource } from "../src/core/index.ts";

type Pattern = (x: number, y: number) => [number, number, number];

/** Imagens sintéticas; x e y vão de 0 a 1. */
export const patterns: Record<string, Pattern> = {
  "4 cores": (x, y) =>
    x < 0.5 ? (y < 0.5 ? [20, 40, 160] : [240, 240, 235]) : y < 0.5 ? [200, 60, 40] : [15, 15, 20],
  gradiente: (x, y) => [255 * x, 255 * y, 255 * (1 - x)],
  // Pior caso: cores por todo o cubo RGB.
  "ruído": () => [Math.random() * 256, Math.random() * 256, Math.random() * 256],
};

export function makeImage(width: number, height: number, pattern: Pattern): PixelSource {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const [r, g, b] = pattern((p % width) / width, Math.floor(p / width) / height);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return { data, width, height };
}

/** Mediana em ms, após aquecimento; cerca de 400 ms por medida. */
export function measure(fn: () => unknown): number {
  for (const end = performance.now() + 100; performance.now() < end; ) fn();
  const samples: number[] = [];
  for (const end = performance.now() + 300; performance.now() < end || samples.length < 5; ) {
    const start = performance.now();
    fn();
    samples.push(performance.now() - start);
  }
  return +samples.sort((a, b) => a - b)[samples.length >> 1].toFixed(3);
}
