// Texturas da página, geradas em código. São PNGs de preto e branco translúcidos que se
// repetem sem emenda, então funcionam sobre qualquer cor de parede.
import sharp from "sharp";

const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);
function random(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}

/** Ruído suave de 0 a 1 que se repete a cada `px` × `py` células; u e v vão de 0 a 1. */
function noise(u, v, px, py, seed) {
  const [x, y] = [u * px, v * py];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [smooth(x - i), smooth(y - j)];
  const at = (di, dj) => random(mod(i + di, px), mod(j + dj, py), seed);
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * a;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * a;
  return top + (bottom - top) * b;
}

/** Soma de ruídos, cada um com o dobro de detalhe e metade da força. */
function layers(u, v, px, py, count, seed) {
  let [sum, weight] = [0, 0];
  for (let k = 0; k < count; k++) {
    sum += noise(u, v, px << k, py << k, seed + k) / 2 ** k;
    weight += 1 / 2 ** k;
  }
  return sum / weight;
}

/** `shade(u, v)` devolve a opacidade: positiva clareia, negativa escurece. */
async function texture(size, shade) {
  const data = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = shade(x / size, y / size);
      const i = (y * size + x) * 4;
      data.fill(s > 0 ? 255 : 0, i, i + 3);
      data[i + 3] = Math.min(255, Math.round(Math.abs(s) * 255));
    }
  }
  const png = await sharp(data, { raw: { width: size, height: size, channels: 4 } })
    .png({ palette: true, colours: 32, dither: 0.6 })
    .toBuffer();
  return `url(data:image/png;base64,${png.toString("base64")})`;
}

/** Relevo iluminado do alto à esquerda, como a luz rasante em uma parede. */
const relief = (height, size, strength) => (u, v) =>
  (height(u + 1 / size, v + 1 / size) - height(u, v)) * strength;

// Reboco: manchas largas de tinta e o grão miúdo da massa, sem direção marcada.
const mass = (u, v) => layers(u, v, 9, 9, 5, 1);
const plasterRelief = relief(mass, 512, 1.5);
const plaster = (u, v) => plasterRelief(u, v) + (layers(u, v, 3, 3, 3, 30) - 0.5) * 0.16;

// Mármore: poucos veios finos em diagonal, com espessura variável, sobre fundo quase limpo.
function marble(u, v) {
  const [a, b] = [layers(u, v, 2, 2, 4, 40), layers(u, v, 3, 3, 4, 60)];
  const vein = (turns, shift, width) => {
    const wave = u * turns + v * 2 + shift + (a - 0.5) * 1.3;
    const distance = Math.abs(wave - Math.round(wave));
    return Math.max(0, 1 - distance / (width * (0.3 + b))) ** 2 * smooth(b);
  };
  return (a - 0.5) * 0.09 - vein(1, 0.1, 0.02) * 0.2 - vein(-1, 0.45, 0.012) * 0.12 - vein(1, 0.22, 0.09) * 0.05;
}

export const textures = async () => ({
  plaster: await texture(512, plaster),
  paper: await texture(220, (u, v) => (layers(u, v, 70, 70, 2, 70) - 0.5) * 0.1),
  marble: await texture(900, marble),
});
