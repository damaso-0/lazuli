import { chromaOf, oklabDistanceSquared } from "../color/distance.ts";
import type { Cluster } from "./cluster.ts";

/** Cores mais próximas que isto são tratadas como repetidas. */
const MIN_DISTANCE = 0.08;
/** Grupos menores que isto costumam ser ruído ou borda suavizada. */
const MIN_SHARE = 0.002;
/** Quanto o croma aumenta a pontuação de uma candidata. */
const CHROMA_BOOST = 4;

/**
 * Escolhe até `count` grupos, começando pelo maior. Cada passo pega a maior
 * pontuação: raiz da participação (para áreas pequenas terem chance) × distância
 * até a escolhida mais próxima × bônus de croma.
 *
 * O peso dos grupos não escolhidos vai para a cor escolhida mais próxima.
 * Espera `clusters` em ordem de peso; o primeiro resultado é o dominante.
 */
export function selectPalette(clusters: Cluster[], count: number): Cluster[] {
  if (clusters.length === 0) return [];

  let totalWeight = 0;
  for (const { weight } of clusters) totalWeight += weight;

  const base = clusters.map(({ color, weight }) =>
    weight < totalWeight * MIN_SHARE
      ? 0
      : Math.sqrt(weight / totalWeight) * (1 + CHROMA_BOOST * chromaOf(color.a, color.b)),
  );
  const nearest = clusters.map(() => 0);
  const distance = clusters.map(() => Infinity);
  const selected: Cluster[] = [];

  let next = 0;
  while (next !== -1) {
    const added = selected.length;
    selected.push({ color: clusters[next].color, weight: 0 });

    let best = 0;
    next = -1;
    for (let i = 0; i < clusters.length; i++) {
      const d = oklabDistanceSquared(clusters[i].color, selected[added].color);
      if (d < distance[i]) {
        distance[i] = d;
        nearest[i] = added;
      }
      if (distance[i] < MIN_DISTANCE * MIN_DISTANCE) continue;
      const score = base[i] * Math.sqrt(distance[i]);
      if (score > best) {
        best = score;
        next = i;
      }
    }
    if (selected.length === count) break;
  }

  for (let i = 0; i < clusters.length; i++) selected[nearest[i]].weight += clusters[i].weight;
  return selected;
}
