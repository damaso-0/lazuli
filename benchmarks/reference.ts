import type { OKLab } from "../src/core/index.ts";
import type { LabBins } from "../src/core/palette/cluster.ts";

// Algoritmos clássicos, só para comparação; não fazem parte da biblioteca.
// Ambos trabalham sobre os mesmos grupos em OKLab que a Lazuli usa.

function weightedMean(bins: LabBins, members: ArrayLike<number>): OKLab {
  let l = 0, a = 0, b = 0, total = 0;
  for (let k = 0; k < members.length; k++) {
    const i = members[k];
    const w = bins.weight[i];
    l += bins.l[i] * w;
    a += bins.a[i] * w;
    b += bins.b[i] * w;
    total += w;
  }
  return { l: l / total, a: a / total, b: b / total };
}

/** Divide sempre a caixa com maior peso × extensão, na mediana do maior eixo. */
export function medianCut(bins: LabBins, count: number): OKLab[] {
  const describe = (members: number[]) => {
    let axis = bins.l, extent = -1, weight = 0;
    for (const channel of [bins.l, bins.a, bins.b]) {
      let min = Infinity, max = -Infinity;
      for (const i of members) {
        if (channel[i] < min) min = channel[i];
        if (channel[i] > max) max = channel[i];
      }
      if (max - min > extent) {
        extent = max - min;
        axis = channel;
      }
    }
    for (const i of members) weight += bins.weight[i];
    return { members, axis, weight, priority: members.length > 1 ? weight * extent : 0 };
  };

  const boxes = [describe(Array.from({ length: bins.size }, (_, i) => i))];
  while (boxes.length < count) {
    boxes.sort((x, y) => y.priority - x.priority);
    const { members, axis, weight, priority } = boxes[0];
    if (priority === 0) break;
    members.sort((x, y) => axis[x] - axis[y]);
    let cut = 0;
    for (let sum = 0; cut < members.length - 1 && sum < weight / 2; cut++) sum += bins.weight[members[cut]];
    boxes.splice(0, 1, describe(members.slice(0, cut)), describe(members.slice(cut)));
  }
  return boxes.map(({ members }) => weightedMean(bins, members));
}

/** K-Means ponderado: sementes por distância máxima e até 20 iterações. */
export function kMeans(bins: LabBins, count: number): OKLab[] {
  const distance = (i: number, c: OKLab) =>
    (bins.l[i] - c.l) ** 2 + (bins.a[i] - c.a) ** 2 + (bins.b[i] - c.b) ** 2;
  const at = (i: number): OKLab => ({ l: bins.l[i], a: bins.a[i], b: bins.b[i] });

  let next = bins.weight.indexOf(Math.max(...bins.weight));
  const centers: OKLab[] = [];
  const nearest = new Float64Array(bins.size).fill(Infinity);
  while (centers.length < count) {
    const center = at(next);
    centers.push(center);
    let best = 0;
    for (let i = 0; i < bins.size; i++) {
      nearest[i] = Math.min(nearest[i], distance(i, center));
      if (nearest[i] * bins.weight[i] > best) {
        best = nearest[i] * bins.weight[i];
        next = i;
      }
    }
    if (best === 0) break;
  }

  const owner = new Int32Array(bins.size).fill(-1);
  for (let iteration = 0; iteration < 20; iteration++) {
    let changed = false;
    const members: number[][] = centers.map(() => []);
    for (let i = 0; i < bins.size; i++) {
      let best = 0, bestDistance = Infinity;
      for (let k = 0; k < centers.length; k++) {
        const d = distance(i, centers[k]);
        if (d < bestDistance) {
          bestDistance = d;
          best = k;
        }
      }
      if (owner[i] !== best) changed = true;
      owner[i] = best;
      members[best].push(i);
    }
    if (!changed) break;
    members.forEach((m, k) => {
      if (m.length > 0) centers[k] = weightedMean(bins, m);
    });
  }
  return centers;
}

/** Distância OKLab média de cada pixel até a cor mais próxima da paleta. */
export function meanError(bins: LabBins, palette: OKLab[]): number {
  let sum = 0;
  for (let i = 0; i < bins.size; i++) {
    let best = Infinity;
    for (const c of palette) {
      best = Math.min(best, (bins.l[i] - c.l) ** 2 + (bins.a[i] - c.a) ** 2 + (bins.b[i] - c.b) ** 2);
    }
    sum += Math.sqrt(best) * bins.weight[i];
  }
  return sum / bins.totalWeight;
}

/** Distância OKLab entre as duas cores mais parecidas da paleta. */
export function minSeparation(palette: OKLab[]): number {
  let best = Infinity;
  palette.forEach((x, i) => {
    for (const y of palette.slice(0, i)) {
      best = Math.min(best, Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b));
    }
  });
  return best;
}
