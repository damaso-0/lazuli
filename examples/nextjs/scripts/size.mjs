// npm run size: peso no navegador (só o necessário para uma paleta) e em disco.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { build } from "esbuild";

const entries = {
  lazuli: 'export { analyzeImage } from "lazuli/browser"',
  colorthief: 'export { getPalette } from "colorthief"',
  "node-vibrant": 'export { Vibrant } from "node-vibrant/browser"',
  "extract-colors": 'export { extractColors } from "extract-colors"',
  "fast-average-color": 'export { FastAverageColor } from "fast-average-color"',
};

const folderSize = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? sum : sum + folderSize(path);
    return sum + statSync(path).size;
  }, 0);

/** Pasta do pacote e das dependências obrigatórias, sem contar repetidas. */
function installed(name, from = ".", seen = new Set()) {
  let base = from;
  while (!existsSync(join(base, "node_modules", name))) {
    if (base === ".") return seen;
    base = base.includes("node_modules") ? base.slice(0, Math.max(0, base.lastIndexOf("node_modules") - 1)) || "." : ".";
  }
  const dir = join(base, "node_modules", name);
  if (seen.has(dir)) return seen;
  seen.add(dir);
  const { dependencies = {} } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  for (const dependency of Object.keys(dependencies)) installed(dependency, dir, seen);
  return seen;
}

const rows = {};
for (const [name, contents] of Object.entries(entries)) {
  const { outputFiles } = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    minify: true,
    format: "esm",
    platform: "browser",
    define: { "process.env.NODE_ENV": '"production"' },
    write: false,
    logLevel: "error",
  });
  const code = outputFiles[0].contents;
  const packages = [...installed(name)];
  rows[name] = {
    minKB: +(code.length / 1024).toFixed(1),
    gzipKB: +(gzipSync(code, { level: 9 }).length / 1024).toFixed(1),
    brotliKB: +(brotliCompressSync(code).length / 1024).toFixed(1),
    discoKB: Math.round(packages.reduce((sum, dir) => sum + folderSize(dir), 0) / 1024),
    pacotes: packages.length,
  };
}
console.table(rows);
writeFileSync("results/size.json", JSON.stringify(rows, null, 2) + "\n");
