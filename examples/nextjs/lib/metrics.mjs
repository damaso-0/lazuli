// CIEDE2000 em CIE Lab: nenhuma das bibliotecas o usa, então não favorece uma delas.

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);

export function rgbToLab(r, g, b) {
  const [R, G, B] = [r, g, b].map((v) => toLinear(v / 255));
  const x = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047);
  const y = f(0.2126729 * R + 0.7151522 * G + 0.072175 * B);
  const z = f((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export const hexToLab = (hex) =>
  rgbToLab(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

export function deltaE([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const cMean = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const g = 1.5 - 0.5 * Math.sqrt(cMean ** 7 / (cMean ** 7 + 25 ** 7));
  const [A1, A2] = [a1 * g, a2 * g];
  const [C1, C2] = [Math.hypot(A1, b1), Math.hypot(A2, b2)];
  const hue = (a, b) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360);
  const [h1, h2] = [hue(A1, b1), hue(A2, b2)];
  let dh = 0;
  let H = h1 + h2;
  if (C1 * C2 !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
    H = Math.abs(h1 - h2) <= 180 ? H / 2 : H < 360 ? (H + 360) / 2 : (H - 360) / 2;
  }
  const dL = L2 - L1;
  const dC = C2 - C1;
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh / 2) * rad);
  const L = (L1 + L2) / 2;
  const C = (C1 + C2) / 2;
  const T =
    1 -
    0.17 * Math.cos((H - 30) * rad) +
    0.24 * Math.cos(2 * H * rad) +
    0.32 * Math.cos((3 * H + 6) * rad) -
    0.2 * Math.cos((4 * H - 63) * rad);
  const sL = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2);
  const sC = 1 + 0.045 * C;
  const sH = 1 + 0.015 * C * T;
  const rT =
    -2 *
    Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) *
    Math.sin(60 * Math.exp(-(((H - 275) / 25) ** 2)) * rad);
  return Math.sqrt(
    (dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH),
  );
}

/** Diferença média entre cada pixel e a cor mais próxima da paleta. */
export function meanError({ data }, hexes) {
  const palette = hexes.map(hexToLab);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const pixel = rgbToLab(data[i], data[i + 1], data[i + 2]);
    sum += Math.min(...palette.map((c) => deltaE(pixel, c)));
    count++;
  }
  return sum / count;
}

/** Diferença entre as duas cores mais parecidas da paleta. */
export function minSeparation(hexes) {
  const palette = hexes.map(hexToLab);
  let best = Infinity;
  palette.forEach((x, i) => {
    for (const y of palette.slice(0, i)) best = Math.min(best, deltaE(x, y));
  });
  return best;
}

export const closest = (hex, hexes) =>
  Math.min(...hexes.map((other) => deltaE(hexToLab(hex), hexToLab(other))));
