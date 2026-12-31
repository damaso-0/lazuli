import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkContrast,
  classifyColor,
  contrastRatio,
  generateHarmony,
  generateTonalScale,
  type HarmonyType,
  type OKLCH,
  oklabToOklch,
  oklchToRgb,
  pickReadableColor,
  type RGB,
  rgbToHex,
  rgbToOklab,
} from "../src/core/index.ts";

const rgb = (r: number, g: number, b: number): RGB => ({ r, g, b });
const toOklch = (color: RGB): OKLCH => oklabToOklch(rgbToOklab(color));
const hueGap = (x: number, y: number) => Math.abs(((x - y + 540) % 360) - 180);

/** Amostra regular do cubo RGB, incluindo os extremos. */
const samples: RGB[] = [];
for (let r = 0; r <= 255; r += 51)
  for (let g = 0; g <= 255; g += 51) for (let b = 0; b <= 255; b += 51) samples.push(rgb(r, g, b));

test("oklchToRgb devolve intactas as cores que já cabem no sRGB", () => {
  for (const color of samples) assert.deepEqual(oklchToRgb(toOklch(color)), color);
});

test("oklchToRgb reduz o croma e preserva luminosidade e matiz", () => {
  for (let h = 0; h < 360; h += 10) {
    for (const l of [0.3, 0.5, 0.7, 0.9]) {
      const out = toOklch(oklchToRgb({ l, c: 0.4, h }));
      assert.ok(Math.abs(out.l - l) < 0.005, `l ${l} h ${h}: ${out.l}`);
      assert.ok(hueGap(out.h, h) < 3, `l ${l} h ${h}: ${out.h}`);
    }
  }
  assert.deepEqual(oklchToRgb({ l: 1.2, c: 0.1, h: 50 }), rgb(255, 255, 255));
  assert.deepEqual(oklchToRgb({ l: -1, c: 0.1, h: 50 }), rgb(0, 0, 0));
});

test("classificação", () => {
  const cases: [RGB, string, string][] = [
    [rgb(255, 0, 0), "mid", "vibrant"],
    [rgb(0, 128, 128), "mid", "vibrant"], // croma baixo, mas o máximo da matiz
    [rgb(255, 255, 0), "light", "vibrant"],
    [rgb(0, 0, 139), "dark", "vibrant"],
    [rgb(29, 52, 135), "dark", "vibrant"], // azul-lápis, longe do máximo do azul
    [rgb(255, 192, 203), "light", "muted"],
    [rgb(120, 100, 85), "mid", "muted"],
    [rgb(128, 128, 128), "mid", "neutral"],
    [rgb(255, 255, 255), "light", "neutral"],
    [rgb(8, 0, 0), "dark", "neutral"],
  ];
  for (const [color, tone, intensity] of cases) {
    assert.deepEqual(classifyColor(toOklch(color)), { tone, intensity }, JSON.stringify(color));
  }
});

test("escala tonal: contém a base e escurece a cada passo", () => {
  for (const color of samples) {
    const scale = generateTonalScale(color);
    assert.deepEqual(scale.map((s) => s.step), [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
    assert.ok(scale.some((s) => s.rgb.r === color.r && s.rgb.g === color.g && s.rgb.b === color.b));
    for (let i = 1; i < scale.length; i++) {
      assert.ok(scale[i].oklch.l < scale[i - 1].oklch.l, `${JSON.stringify(color)} ${scale[i].step}`);
    }
  }
});

test("escala tonal: mantém a matiz, e cinza continua cinza", () => {
  for (const { oklch } of generateTonalScale(rgb(38, 97, 156))) {
    // Com pouco croma, o arredondamento para 8 bits domina a matiz.
    if (oklch.c > 0.03) assert.ok(hueGap(oklch.h, toOklch(rgb(38, 97, 156)).h) < 3);
  }
  for (const step of generateTonalScale(rgb(128, 128, 128))) {
    assert.ok(step.rgb.r === step.rgb.g && step.rgb.g === step.rgb.b);
  }
});

test("harmonias giram a matiz e mantêm a luminosidade", () => {
  const base = rgb(180, 90, 80);
  const { l, h } = toOklch(base);
  const angles: [HarmonyType, number[]][] = [
    ["complementary", [0, 180]],
    ["analogous", [0, -30, 30]],
    ["triadic", [0, 120, 240]],
  ];
  for (const [type, expected] of angles) {
    const colors = generateHarmony(base, type);
    assert.equal(colors.length, expected.length);
    assert.deepEqual(colors[0].rgb, base);
    colors.forEach(({ oklch }, i) => {
      assert.ok(hueGap(oklch.h, h + expected[i]) < 3, `${type} ${i}`);
      assert.ok(Math.abs(oklch.l - l) < 0.01, `${type} ${i}`);
    });
  }
});

test("harmonia monocromática: mais clara, mais escura e menos saturada", () => {
  const [base, lighter, darker, softer] = generateHarmony(rgb(180, 90, 80), "monochromatic");
  assert.ok(lighter.oklch.l > base.oklch.l);
  assert.ok(darker.oklch.l < base.oklch.l);
  assert.ok(softer.oklch.c < base.oklch.c / 2);
});

test("harmonia inválida", () => {
  assert.throws(() => generateHarmony(rgb(1, 2, 3), "toString" as HarmonyType), RangeError);
});

test("níveis WCAG nos limites", () => {
  const white = rgb(255, 255, 255);
  // #767676 é o cinza mais claro que passa em AA sobre branco.
  assert.equal(checkContrast(rgb(118, 118, 118), white).aa, true);
  const below = checkContrast(rgb(119, 119, 119), white);
  assert.deepEqual([below.aa, below.aaLarge, below.aaa, below.aaaLarge], [false, true, false, false]);
  assert.equal(checkContrast(rgb(0, 0, 0), white).aaa, true);
});

test("pickReadableColor: o padrão sempre atende AA", () => {
  for (const color of samples) assert.ok(contrastRatio(pickReadableColor(color), color) >= 4.5);
  const candidates = [rgb(200, 200, 0), rgb(20, 20, 60)];
  assert.equal(pickReadableColor(rgb(255, 255, 255), candidates), candidates[1]);
  assert.throws(() => pickReadableColor(rgb(0, 0, 0), []), RangeError);
});

test("rejeita canais RGB fora de [0, 255]", () => {
  const white = { r: 255, g: 255, b: 255 };
  for (const r of [-1, 256, Number.NaN]) {
    const invalid = { r, g: 0, b: 0 };
    assert.throws(() => rgbToHex(invalid), RangeError);
    assert.throws(() => generateTonalScale(invalid), RangeError);
    assert.throws(() => generateHarmony(invalid, "triadic"), RangeError);
    assert.throws(() => checkContrast(white, invalid), RangeError);
  }
});
