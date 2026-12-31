import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { registerHooks } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { type AnalysisResult, analyzePixels } from "../src/core/index.ts";
import { analyzeImage, sharpDecoder } from "../src/node/index.ts";
import { gradient, noise } from "./fixtures.js";

const decoder = sharpDecoder(sharp);
const summary = ({ palette }: AnalysisResult) =>
  palette.map((c) => [c.hex, +c.share.toFixed(3)]);

// 400x200: 75% azul e 25% vermelho.
const rgba = new Uint8Array(400 * 200 * 4);
for (let i = 0; i < rgba.length; i += 4) {
  rgba.set((i / 4) % 400 < 300 ? [20, 40, 160, 255] : [230, 30, 40, 255], i);
}
const pixels = { data: rgba, width: 400, height: 200 };
const image = () => sharp(rgba, { raw: { width: 400, height: 200, channels: 4 } });
const png = await image().png().toBuffer();
const expected = [["#1428a0", 0.75], ["#e61e28", 0.25]];

test("Buffer, Uint8Array, ArrayBuffer e RGBA decodificado", async () => {
  const bytes = new Uint8Array(png);
  for (const input of [png, bytes, bytes.buffer]) {
    assert.deepEqual(summary(await analyzeImage(input, { decoder })), expected);
  }
  assert.deepEqual(summary(await analyzeImage(pixels)), expected);
});

test("JPEG, WebP e AVIF", async () => {
  for (const encoded of [
    await image().jpeg({ quality: 95 }).toBuffer(),
    await image().webp({ quality: 95 }).toBuffer(),
    await image().avif({ quality: 90 }).toBuffer(),
  ]) {
    const { dominant, accent } = await analyzeImage(encoded, { decoder });
    assert.ok(dominant && accent);
    for (const [actual, wanted] of [
      [dominant.rgb, [20, 40, 160]],
      [accent.rgb, [230, 30, 40]],
    ] as const) {
      [actual.r, actual.g, actual.b].forEach((v, i) => assert.ok(Math.abs(v - wanted[i]) <= 6));
    }
  }
});

test("a redução do Sharp equivale à do Core", async () => {
  for (const quality of ["ultra-fast", "fast", "balanced", "detailed"] as const) {
    assert.deepEqual(await analyzeImage(png, { decoder, quality }), analyzePixels(pixels, { quality }));
  }
});

test("sharpDecoder: reduz, aplica EXIF, e trata cinza, 16 bits e alpha", async () => {
  const rotated = await image().withMetadata({ orientation: 6 }).png().toBuffer();
  const vertical = await decoder(rotated, 100);
  assert.deepEqual([vertical.width, vertical.height], [50, 100]);

  const small = await decoder(await image().resize(20, 10).png().toBuffer(), 100);
  assert.deepEqual([small.width, small.height], [20, 10]);

  const gray = await image().greyscale().toColourspace("b-w").png().toBuffer();
  const deep = await image().toColourspace("rgb16").png().toBuffer();
  for (const encoded of [gray, deep]) {
    const { data, width, height } = await decoder(encoded, 100);
    assert.equal(data.length, width * height * 4);
    assert.equal(data[3], 255);
  }
  assert.deepEqual(summary(await analyzeImage(deep, { decoder })), expected);

  const clear = { create: { width: 8, height: 8, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0 } } } as const;
  assert.equal((await analyzeImage(await sharp(clear).png().toBuffer(), { decoder })).dominant, null);
});

test("URLs http e file", async () => {
  const server = createServer((request, response) => {
    if (request.url === "/a.png") response.end(png);
    else response.writeHead(404).end();
  }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const file = join(tmpdir(), `lazuli-${process.pid}.png`);
  try {
    await writeFile(file, png);
    for (const input of [`${base}/a.png`, new URL(`${base}/a.png`), pathToFileURL(file)]) {
      assert.deepEqual(summary(await analyzeImage(input, { decoder })), expected);
    }
    await assert.rejects(analyzeImage(`${base}/b.png`, { decoder }), /HTTP 404/);
    // Strings nunca leem o disco, mesmo com file:.
    await assert.rejects(analyzeImage(pathToFileURL(file).href, { decoder }), /Protocolo/);
    await assert.rejects(analyzeImage(file, { decoder }), TypeError);
  } finally {
    server.close();
    server.closeAllConnections();
    await rm(file, { force: true });
  }
});

test("sem decodificador, usa o Sharp do projeto", async () => {
  assert.deepEqual(await analyzeImage(png), await analyzeImage(png, { decoder }));
});

test("sem Sharp instalado: explica o que fazer, e pixels prontos funcionam", async () => {
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "sharp") throw new Error("não instalado");
      return next(specifier, context);
    },
  });
  try {
    // ?sem-sharp dá um módulo novo, que ainda não resolveu o Sharp.
    const node = await import("../src/node/index.ts?sem-sharp" as string);
    await assert.rejects(node.analyzeImage(png), /npm install sharp/);
    assert.deepEqual(summary(await node.analyzeImage(pixels)), expected);
    assert.deepEqual(summary(await node.analyzeImage(png, { decoder: () => pixels })), expected);
  } finally {
    hooks.deregister();
  }
});

test("erros: arquivo inválido, cancelamento e opções", async () => {
  await assert.rejects(analyzeImage(new Uint8Array([1, 2, 3]), { decoder }));
  await assert.rejects(analyzeImage(png, { decoder, signal: AbortSignal.abort() }), { name: "AbortError" });
  await assert.rejects(analyzeImage(png, { decoder, quality: "x" as never }), RangeError);
});

test("aceita um decodificador próprio, síncrono e sem redução", async () => {
  assert.deepEqual(summary(await analyzeImage(png, { decoder: () => pixels })), expected);
});

test("resultado de referência, também verificado em browser.html", async () => {
  const reference = JSON.parse(await readFile(new URL("./determinism.json", import.meta.url), "utf8"));
  assert.deepEqual(analyzePixels(gradient(), { colors: 12 }), reference.gradient);
  assert.deepEqual(analyzePixels(noise(), { colors: 12, quality: "detailed" }), reference.noise);
});
