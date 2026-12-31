import type { OKLab } from "../types.ts";

/**
 * Croma a partir dos eixos a e b. Usa `Math.sqrt`, cujo resultado é igual em todos os
 * motores JavaScript, ao contrário de `Math.hypot`.
 */
export function chromaOf(a: number, b: number): number {
  return Math.sqrt(a * a + b * b);
}

/**
 * Distância perceptual ao quadrado. Evita a raiz porque o agrupamento só
 * compara distâncias; compare com o limiar também ao quadrado.
 */
export function oklabDistanceSquared(x: OKLab, y: OKLab): number {
  const dl = x.l - y.l;
  const da = x.a - y.a;
  const db = x.b - y.b;
  return dl * dl + da * da + db * db;
}
