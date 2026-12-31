// npm run bench: mede cada biblioteca em um processo próprio, um por vez.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { images, syntheticColors } from "../lib/images.mjs";
import { closest, meanError, minSeparation } from "../lib/metrics.mjs";
import { decode, serverLibraries } from "../lib/server-libraries.mjs";

const base = JSON.parse(readFileSync("lib/base.json", "utf8"));
const files = [...images, ...base].map(({ file }) => file);
const read = (file) => readFileSync(`public/images/${file}`);
const round = (value) => +value.toFixed(2);

/**
 * Executa as funções intercaladas, em rodadas, para que oscilações da máquina
 * atinjam todas. Devolve o melhor tempo (menos sensível a interferência) e a mediana.
 */
async function race(entries, rounds) {
  const samples = entries.map(() => []);
  for (let i = 0; i < rounds; i++) {
    for (let k = 0; k < entries.length; k++) {
      const j = (i + k) % entries.length; // alterna quem começa
      const start = performance.now();
      await entries[j]();
      samples[j].push(performance.now() - start);
    }
  }
  return samples.map((s) => {
    s.sort((x, y) => x - y);
    return { best: round(s[0]), median: round(s[s.length >> 1]) };
  });
}

/** Resumo da base. `melhor em` conta as fotos em que a biblioteca teve o menor valor. */
function summary(libraries, base) {
  const inBase = libraries.map((l) => l.rows.slice(-base.length));
  const column = (get) => {
    const values = inBase.map((rows) => rows.map(get));
    return values.map((own) => {
      const sorted = [...own].sort((a, b) => a - b);
      return {
        mean: round(own.reduce((a, b) => a + b) / own.length),
        p90: sorted[Math.ceil(own.length * 0.9) - 1],
        wins: own.filter((v, i) => v === Math.min(...values.map((o) => o[i]))).length,
      };
    });
  };
  const [ms, error] = [column((r) => r.ms.best), column((r) => r.error)];
  return Object.fromEntries(
    libraries.map((l, i) => [
      l.name,
      {
        "ms (média)": ms[i].mean, "ms (p90)": ms[i].p90, "ms: melhor em": ms[i].wins,
        "erro (média)": error[i].mean, "erro (p90)": error[i].p90, "erro: melhor em": error[i].wins,
        "cores (média)": round(inBase[i].reduce((a, r) => a + r.palette.length, 0) / base.length),
      },
    ]),
  );
}

const [mode, id] = process.argv.slice(2);
const send = (value) => process.stdout.write(JSON.stringify(value));

if (mode === "speed") {
  const libraries = [];
  for (const load of Object.values(serverLibraries)) libraries.push({ ...(await load()), rows: [] });
  for (const file of files) {
    const bytes = read(file);
    if (file.startsWith("base/")) {
      // Na base, só o caminho completo: a quantidade de fotos compensa as poucas rodadas.
      const results = [];
      for (const l of libraries) results.push(await l.fromFile(bytes));
      const ms = await race(libraries.map((l) => () => l.fromFile(bytes)), 3);
      libraries.forEach((l, i) => l.rows.push({ file, ...results[i], ms: ms[i] }));
      continue;
    }
    const small = await decode(bytes, 128);
    const large = await decode(bytes, 1000);
    const results = [];
    for (const l of libraries) results.push(await l.fromFile(bytes)); // também aquece
    await race(libraries.map((l) => () => l.fromPixels(small, true)), 20);
    const ms = await race(libraries.map((l) => () => l.fromFile(bytes)), file === "local.avif" ? 4 : 8);
    const ms128 = await race(libraries.map((l) => () => l.fromPixels(small, true)), 30);
    const ms1000 = await race(libraries.map((l) => () => l.fromPixels(large)), 10);
    libraries.forEach((l, i) =>
      l.rows.push({ file, ...results[i], ms: ms[i], ms128: ms128[i], ms1000: ms1000[i] }),
    );
  }
  send(libraries.map(({ name, rows }) => ({ name, rows })));
} else if (mode === "load") {
  const start = performance.now();
  await serverLibraries[id]();
  send(round(performance.now() - start));
} else if (mode === "memory") {
  // Uma única análise da maior imagem em um processo novo.
  const bytes = read("local.avif");
  const library = id === "base" ? null : await serverLibraries[id]();
  await library?.fromFile(bytes);
  send(Math.round(process.resourceUsage().maxRSS / 1024));
} else {
  const child = (...args) =>
    JSON.parse(execFileSync(process.execPath, [import.meta.filename, ...args], { encoding: "utf8", maxBuffer: 2 ** 26 }));

  const memory = child("memory", "base");
  const speed = child("speed");
  const libraries = Object.keys(serverLibraries).map((key, i) => ({
    ...speed[i],
    load: Math.min(...[1, 2, 3, 4].map(() => child("load", key))),
    memory: Math.min(child("memory", key), child("memory", key)),
  }));

  const synthetic = syntheticColors.map(([hex]) => hex);
  for (const file of files) {
    const reference = await decode(read(file), 160);
    for (const library of libraries) {
      const row = library.rows.find((r) => r.file === file);
      const hexes = row.palette.map((c) => c.hex);
      row.error = +meanError(reference, hexes).toFixed(2);
      row.separation = +minSeparation(hexes).toFixed(1);
      if (file === "sintetica.png") {
        // ΔE00 abaixo de 3 é quase imperceptível.
        library.found = synthetic.filter((hex) => closest(hex, hexes) < 3).length;
      }
    }
  }

  writeFileSync("results/server.json", JSON.stringify({ node: process.version, base: memory, libraries }, null, 2) + "\n");
  const table = (key) =>
    console.table(
      Object.fromEntries(
        libraries.map((l) => [l.name, Object.fromEntries(l.rows.filter((r) => !r.file.startsWith("base/")).map((r) => [r.file.split(".")[0], r[key].best ?? r[key]]))]),
      ),
    );
  for (const [title, key] of [
    ["Arquivo até a paleta (ms)", "ms"],
    ["Só o algoritmo, mesmos pixels, 128 px (ms)", "ms128"],
    ["Só o algoritmo, 1000 px com amostragem padrão (ms)", "ms1000"],
    ["Erro médio, ΔE00 (menor é melhor)", "error"],
    ["Separação mínima, ΔE00 (maior é melhor)", "separation"],
  ]) {
    console.log(`\n${title}`);
    table(key);
  }
  console.log(`\nBase de ${base.length} fotos`);
  console.table(summary(libraries, base));
  console.log(`\nMemória de pico sem biblioteca: ${memory} MB`);
  console.table(
    Object.fromEntries(
      libraries.map((l) => [
        l.name,
        {
          "carregar (ms)": l.load,
          "pico AVIF (MB)": l.memory,
          "cores sintéticas": `${l.found}/${synthetic.length}`,
        },
      ]),
    ),
  );
}
