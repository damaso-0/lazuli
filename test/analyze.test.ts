import assert from "node:assert/strict";
import { test } from "node:test";
import { oklabDistanceSquared } from "../src/core/color/distance.ts";
import { reducePixels } from "../src/core/extraction/reduce.ts";
import { analyzePixels, type PixelSource, rgbToOklab } from "../src/core/index.ts";

type Color = [number, number, number, number?];

function paint(width: number, height: number, color: (x: number, y: number) => Color): PixelSource {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = color(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

/** Ruído determinístico, com cores por todo o cubo RGB. */
function noise(width: number, height: number): PixelSource {
  let seed = 7;
  const next = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16) & 255;
  return paint(width, height, () => [next(), next(), next()]);
}

const gradient = paint(100, 100, (x, y) => [x * 2.55, y * 2.55, 255 - x * 2.55]);

test("recupera cores e participações conhecidas", () => {
  const { palette, dominant } = analyzePixels(
    paint(100, 100, (x) => (x < 60 ? [20, 40, 160] : x < 90 ? [240, 240, 235] : [200, 60, 40])),
  );
  assert.deepEqual(
    palette.map(({ hex, share }) => [hex, share]),
    [["#1428a0", 0.6], ["#f0f0eb", 0.3], ["#c83c28", 0.1]],
  );
  assert.equal(dominant?.hex, "#1428a0");
});

test("preserva um destaque pequeno em meio a um gradiente", () => {
  // 10x10 em 100x100: 1% da área.
  const { accent, palette } = analyzePixels(
    paint(100, 100, (x, y) => (x >= 45 && x < 55 && y >= 45 && y < 55 ? [230, 30, 40] : [x * 2, x * 2, x * 2])),
    { colors: 5 },
  );
  assert.equal(accent?.hex, "#e61e28");
  assert.ok(palette.some(({ hex }) => hex === "#e61e28"));
});

test("não devolve cores quase iguais, e as participações somam 1", () => {
  for (const source of [gradient, noise(128, 128)]) {
    const { palette } = analyzePixels(source, { colors: 12 });
    assert.equal(palette.length, 12);
    for (let i = 0; i < palette.length; i++) {
      for (let j = 0; j < i; j++) {
        const d = oklabDistanceSquared(rgbToOklab(palette[i].rgb), rgbToOklab(palette[j].rgb));
        assert.ok(Math.sqrt(d) > 0.075, `${palette[i].hex} e ${palette[j].hex}`);
      }
      if (i > 0) assert.ok(palette[i - 1].share >= palette[i].share);
    }
    const total = palette.reduce((sum, { share }) => sum + share, 0);
    assert.ok(Math.abs(total - 1) < 1e-12);
  }
});

test("devolve menos cores quando a imagem é simples", () => {
  const { palette, accent } = analyzePixels(paint(10, 10, () => [10, 120, 200]), { colors: 8 });
  assert.equal(palette.length, 1);
  assert.equal(accent, null);
});

test("dominante não muda com a quantidade de cores", () => {
  const one = analyzePixels(gradient, { colors: 1 });
  assert.equal(one.palette.length, 1);
  assert.equal(one.palette[0].share, 1);
  for (const colors of [2, 5, 8, 16]) {
    assert.equal(analyzePixels(gradient, { colors }).dominant?.hex, one.dominant?.hex);
  }
});

test("transparência: imagem vazia, pixels ignorados e fundo", () => {
  const empty = analyzePixels(paint(4, 4, () => [255, 0, 0, 0]));
  assert.deepEqual(empty, {
    dominant: null,
    accent: null,
    palette: [],
    characteristics: { lightness: 0, chroma: 0, contrast: 0, temperature: "neutral" },
  });

  const half = paint(10, 10, (x) => (x < 5 ? [255, 0, 0, 0] : [0, 0, 255]));
  assert.deepEqual(analyzePixels(half).palette.map((c) => c.hex), ["#0000ff"]);
  const onWhite = analyzePixels(half, { background: { r: 255, g: 255, b: 255 } });
  assert.deepEqual(onWhite.palette.map((c) => [c.hex, c.share]).sort(), [["#0000ff", 0.5], ["#ffffff", 0.5]]);
});

test("temperatura", () => {
  const of = (...rgb: [number, number, number]) =>
    analyzePixels(paint(4, 4, () => rgb)).characteristics.temperature;
  assert.equal(of(230, 120, 30), "warm");
  assert.equal(of(200, 30, 30), "warm");
  assert.equal(of(30, 90, 200), "cool");
  assert.equal(of(128, 128, 128), "neutral");
});

test("contraste geral", () => {
  const contrast = (source: PixelSource) => analyzePixels(source).characteristics.contrast;
  assert.equal(contrast(paint(4, 4, () => [90, 90, 90])), 0);
  const halves = contrast(paint(4, 4, (x) => (x < 2 ? [0, 0, 0] : [255, 255, 255])));
  assert.ok(Math.abs(halves - 0.5) < 1e-6);
});

test("cores da paleta vêm classificadas", () => {
  const { palette } = analyzePixels(paint(10, 10, (x) => (x < 7 ? [20, 20, 25] : [230, 30, 40])));
  assert.deepEqual(
    palette.map(({ tone, intensity }) => [tone, intensity]),
    [["dark", "neutral"], ["mid", "vibrant"]],
  );
});

test("resultado fixado: detecta mudanças involuntárias no algoritmo", () => {
  assert.deepEqual(
    analyzePixels(gradient, { colors: 5 }).palette.map(({ hex, share }) => [hex, share]),
    [["#a2eb62",0.2364],["#46a8bc",0.2273],["#2f3ad2",0.1992],["#ec3c15",0.1751],["#8e3971",0.162]],
  );
});

test("reducePixels limita o maior lado e mantém a proporção", () => {
  const { width, height, data } = reducePixels(noise(400, 100), 64);
  assert.deepEqual([width, height, data.length], [64, 16, 64 * 16 * 4]);
  assert.equal(reducePixels(noise(1000, 1), 64).height, 1);
  const small = noise(10, 10);
  assert.equal(reducePixels(small, 64), small);
});

test("rejeita opções e dados inválidos", () => {
  for (const colors of [0, -1, 2.5, Number.NaN]) {
    assert.throws(() => analyzePixels(gradient, { colors }), RangeError);
  }
  assert.throws(() => analyzePixels(gradient, { quality: "toString" as never }), RangeError);
  assert.throws(() => analyzePixels(gradient, { background: { r: 300, g: 0, b: 0 } }), RangeError);
  assert.throws(() => analyzePixels({ data: new Uint8Array(3), width: 1, height: 1 }), RangeError);
});
