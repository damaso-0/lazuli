import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPixelSource, buildHistogram } from "../src/core/extraction/histogram.ts";

type Pixel = [number, number, number, number];

function image(...pixels: Pixel[]) {
  return { data: new Uint8Array(pixels.flat()), width: pixels.length, height: 1 };
}

test("agrupa cores próximas e guarda a média real", () => {
  const h = buildHistogram(image([200, 0, 0, 255], [206, 0, 0, 255], [0, 0, 255, 255]));
  assert.equal(h.size, 2);
  assert.deepEqual([...h.r], [0, 203]);
  assert.deepEqual([...h.b], [255, 0]);
  assert.deepEqual([...h.weight], [255, 510]);
  assert.equal(h.totalWeight, 765);
});

test("ignora pixels transparentes, inclusive na imagem inteira", () => {
  assert.equal(buildHistogram(image([255, 0, 0, 0], [0, 0, 255, 255])).size, 1);
  const empty = buildHistogram(image([255, 0, 0, 0]));
  assert.equal(empty.size, 0);
  assert.equal(empty.totalWeight, 0);
});

test("pondera pelo alpha", () => {
  const h = buildHistogram(image([200, 0, 0, 100], [206, 0, 0, 50]));
  assert.equal(h.r[0], 202);
  assert.equal(h.weight[0], 150);
});

test("compõe sobre o fundo", () => {
  const white = { r: 255, g: 255, b: 255 };
  const h = buildHistogram(image([9, 9, 9, 0], [0, 0, 0, 51], [255, 255, 255, 255]), white);
  assert.deepEqual([...h.r], [204, 255]);
  assert.deepEqual([...h.weight], [255, 510]);
});

test("fundo não altera imagens opacas", () => {
  const source = image([12, 200, 77, 255], [255, 3, 8, 255], [7, 8, 9, 255]);
  assert.deepEqual(buildHistogram(source, { r: 1, g: 2, b: 3 }), buildHistogram(source));
});

test("a ordem dos pixels não muda o resultado", () => {
  let seed = 42;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16 & 255;
  const pixels = Array.from({ length: 5000 }, (): Pixel => [next(), next(), next(), next()]);
  const forward = buildHistogram(image(...pixels));
  assert.deepEqual(buildHistogram(image(...pixels.reverse())), forward);
});

test("rejeita dimensões que não batem com os dados", () => {
  assert.throws(() => assertPixelSource({ data: new Uint8Array(8), width: 1, height: 1 }), RangeError);
  assert.throws(() => assertPixelSource({ data: new Uint8Array(0), width: 0, height: 0 }), RangeError);
});
