import assert from "node:assert/strict";
import { test } from "node:test";
import { contrastRatio } from "../src/core/color/contrast.ts";
import {
  oklabToOklch,
  oklabToRgb,
  oklchToOklab,
  rgbToHex,
  rgbToHsl,
  rgbToOklab,
} from "../src/core/color/conversions.ts";
import { oklabDistanceSquared } from "../src/core/color/distance.ts";

function close(actual: number, expected: number, tolerance: number, label = "") {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label} ${actual} != ${expected}`);
}

test("OKLab bate com valores de referência", () => {
  const cases: [number[], number[]][] = [
    [[0, 0, 0], [0, 0, 0]],
    [[255, 255, 255], [1, 0, 0]],
    [[255, 0, 0], [0.62796, 0.22486, 0.12585]],
    [[0, 255, 0], [0.86644, -0.23389, 0.1795]],
    [[0, 0, 255], [0.45201, -0.03246, -0.31153]],
  ];
  for (const [[r, g, b], [l, a, bb]] of cases) {
    const lab = rgbToOklab({ r, g, b });
    close(lab.l, l, 1e-4, "l");
    close(lab.a, a, 1e-4, "a");
    close(lab.b, bb, 1e-4, "b");
  }
});

test("RGB -> OKLab -> OKLCH -> RGB preserva o hex em todo o cubo", () => {
  for (let r = 0; r <= 255; r += 5) {
    for (let g = 0; g <= 255; g += 5) {
      for (let b = 0; b <= 255; b += 5) {
        const rgb = { r, g, b };
        const back = oklabToRgb(oklchToOklab(oklabToOklch(rgbToOklab(rgb))));
        assert.equal(rgbToHex(back), rgbToHex(rgb));
      }
    }
  }
});

test("cinzas têm matiz 0 em OKLCH", () => {
  for (let v = 0; v <= 255; v++) {
    assert.equal(oklabToOklch(rgbToOklab({ r: v, g: v, b: v })).h, 0);
  }
});

test("cores fora do gamut são cortadas para [0, 255]", () => {
  const { r, g, b } = oklabToRgb({ l: 0.7, a: 0.4, b: 0.4 });
  for (const channel of [r, g, b]) assert.ok(channel >= 0 && channel <= 255);
});

test("HSL", () => {
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 1, l: 0.5 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 255, b: 0 }), { h: 120, s: 1, l: 0.5 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 255 }), { h: 240, s: 1, l: 0.5 });
  assert.deepEqual(rgbToHsl({ r: 255, g: 255, b: 255 }), { h: 0, s: 0, l: 1 });
  close(rgbToHsl({ r: 255, g: 0, b: 128 }).h, 329.88, 0.01);
});

test("hex mantém zeros à esquerda e arredonda", () => {
  assert.equal(rgbToHex({ r: 0, g: 0, b: 10 }), "#00000a");
  assert.equal(rgbToHex({ r: 37.6, g: 98.4, b: 254.5 }), "#2662ff");
});

test("contraste WCAG", () => {
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };
  const gray = { r: 119, g: 119, b: 119 };
  close(contrastRatio(white, black), 21, 1e-9);
  close(contrastRatio(gray, white), 4.48, 0.005);
  assert.equal(contrastRatio(gray, white), contrastRatio(white, gray));
  assert.equal(contrastRatio(gray, gray), 1);
});

test("distância ao quadrado", () => {
  const black = rgbToOklab({ r: 0, g: 0, b: 0 });
  const white = rgbToOklab({ r: 255, g: 255, b: 255 });
  assert.equal(oklabDistanceSquared(white, white), 0);
  close(oklabDistanceSquared(black, white), 1, 1e-6);
});
