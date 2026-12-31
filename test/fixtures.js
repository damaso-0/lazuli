// Em JavaScript para ser usado tanto pelo Node.js quanto por browser.html.

function paint(size, color) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) data.set([...color(x, y), 255], (y * size + x) * 4);
  }
  return { data, width: size, height: size };
}

export const gradient = () => paint(128, (x, y) => [x * 2, y * 2, 255 - x * 2]);

export function noise() {
  let seed = 7;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) >> 16) & 255;
  return paint(192, () => [next(), next(), next()]);
}
