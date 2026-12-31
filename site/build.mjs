// npm run site: gera docs/index.html, um arquivo só, a partir dos resultados medidos.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import sharp from "sharp";
import { textures } from "./textures.mjs";
import { generateTonalScale, oklabToOklch, rgbToOklab } from "../dist/core/index.js";

const results = "examples/nextjs/results";
const json = (name) => JSON.parse(readFileSync(`${results}/${name}.json`, "utf8"));
const [server, client, size] = ["server", "client", "size"].map(json);

const names = ["Lazuli", "Color Thief", "node-vibrant", "extract-colors"];
const packages = ["lazuli", "colorthief", "node-vibrant", "extract-colors"];
const library = (name) => server.libraries.find((l) => l.name === name);
const hexToRgb = (hex) => {
  const [r, g, b] = Buffer.from(hex.slice(1), "hex");
  return { r, g, b };
};
const mean = (values) => values.reduce((a, b) => a + b) / values.length;
const format = (value, digits = 1) =>
  value.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const works = [
  { file: "picsum-1080.jpg", alt: "Morangos em caixas", author: "veeterzy", url: "https://unsplash.com/photos/OJJIaFZOeX4" },
  { file: "picsum-1015.jpg", alt: "Fiorde visto do alto de um penhasco", author: "Alexey Topolyanskiy", url: "https://unsplash.com/photos/-oWyJoSqBRM" },
  { file: "picsum-1025.jpg", alt: "Cachorro enrolado em uma manta na floresta", author: "Matthew Wiebe", url: "https://unsplash.com/photos/U5rMrSI7Pn4" },
  { file: "picsum-292.jpg", alt: "Cebola, ervas e pimenta sobre uma tábua", author: "Webvilla", url: "https://unsplash.com/photos/hv1MrBzGGNY" },
];
const base = JSON.parse(readFileSync("examples/nextjs/lib/base.json", "utf8"));
const photos = base.map((p) => p.file);

// Antes de apagar qualquer coisa: sem os originais, as fotos de docs/ não podem ser refeitas.
const missing = photos.filter((file) => !existsSync(`examples/nextjs/public/images/${file}`));
if (missing.length > 0) {
  console.error(`Faltam ${missing.length} fotos. Rode "npm run photos" em examples/nextjs e tente de novo.`);
  process.exit(1);
}

const rows = (name) => photos.map((f) => library(name).rows.find((r) => r.file === f));

const worksHtml = await Promise.all(
  works.map(async ({ file, alt, author, url }) => {
    const image = await sharp(`examples/nextjs/public/images/${file}`)
      .resize(480, 600, { fit: "cover" })
      .webp({ quality: 74 })
      .toBuffer();
    const palettes = names.map((name) => {
      const { palette } = library(name).rows.find((r) => r.file === file);
      const label = palette.map((c) => c.hex).join(", ");
      const cells = palette.map((c) => `<span style="background:${c.hex}" title="${c.hex}"></span>`);
      return `<div><dt>${name}</dt><dd role="img" aria-label="${label}">${cells.join("")}</dd></div>`;
    });
    return `<figure class="work"><img src="data:image/webp;base64,${image.toString("base64")}" width="480" height="600" alt="${alt}"><dl>${palettes.join("")}</dl><figcaption>Foto: <a href="${url}">${author}</a>, Unsplash</figcaption></figure>`;
  }),
);

function chart(title, note, values, unit) {
  const max = Math.max(...values);
  const bars = values.map(
    (v, i) =>
      `<dt>${names[i]}</dt><dd><i style="--size:${(v / max).toFixed(4)}"></i>${format(v)}${unit}</dd>`,
  );
  return `<div class="chart"><h3>${title}</h3><p>${note}</p><dl class="bars">${bars.join("")}</dl></div>`;
}

const charts = [
  chart("Tempo no navegador", "Do elemento de imagem já carregado até a paleta.",
    names.map((n) => mean(photos.map((f) => client.resultados[f][n][0]))), " ms"),
  chart("Tempo no servidor", "Do arquivo até a paleta, com a decodificação.",
    names.map((n) => mean(rows(n).map((r) => r.ms.best))), " ms"),
  chart("Peso no navegador", "Código necessário para uma paleta, com gzip.",
    packages.map((p) => size[p].gzipKB), " KB"),
];

// Vitral: as fotos em ordem de matiz, com as quase sem cor no começo.
const panes = rows("Lazuli")
  .map(({ palette, file }) => {
    const { l, c, h } = oklabToOklch(rgbToOklab(hexToRgb(palette[0].hex)));
    let from = 0;
    const stops = palette.map(({ hex, share }) => {
      const start = from;
      from += share * 100;
      return `${hex} ${start.toFixed(1)}% ${from.toFixed(1)}%`;
    });
    const { id, author, url } = base.find((p) => p.file === file);
    return {
      key: c < 0.03 ? l - 1 : h,
      file,
      photo: { id, author, url, palette: palette.map(({ hex, share }) => [hex, +share.toFixed(3)]) },
      html: `<i style="background:linear-gradient(${stops})"></i>`,
    };
  })
  .sort((a, b) => a.key - b.key);

// Cada foto em boa resolução, carregada só quando é escolhida, e uma folha 10 × 10 com
// miniaturas de todas, na ordem do vitral, que aparece enquanto a foto não chega.
const folder = "docs/fotos";
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder);
const sizes = await Promise.all(
  panes.map(async ({ file, photo }) => {
    const { size } = await sharp(`examples/nextjs/public/images/${file}`)
      .resize(1000, 667, { fit: "cover" })
      .webp({ quality: 80 })
      .toFile(`${folder}/${photo.id}.webp`);
    return size;
  }),
);
const [width, height] = [180, 120];
const tiles = await Promise.all(
  panes.map(async ({ file }, i) => ({
    input: await sharp(`examples/nextjs/public/images/${file}`)
      .resize(width, height, { fit: "cover" })
      .toBuffer(),
    left: (i % 10) * width,
    top: Math.floor(i / 10) * height,
  })),
);
const sheet = await sharp({
  create: { width: width * 10, height: height * 10, channels: 3, background: "#000" },
})
  .composite(tiles)
  .webp({ quality: 55 })
  .toBuffer();
writeFileSync(`${folder}/miniaturas.webp`, sheet);

/** Um ponto por foto; os de valor parecido se empilham em torno do centro. */
function swarm() {
  const errors = names.map((n) => rows(n).map((r) => r.error));
  const max = Math.ceil(Math.max(...errors.flat()) / 5) * 5;
  const position = (v) => +((v / max) * 100).toFixed(1);
  const lines = errors.map((values, i) => {
    const stacks = new Map();
    const dots = [...values].sort((a, b) => a - b).map((v) => {
      const bin = Math.round((v / max) * 90);
      const n = stacks.get(bin) ?? 0;
      stacks.set(bin, n + 1);
      const offset = Math.ceil(n / 2) * (n % 2 ? 1 : -1) * 7;
      return `<i style="left:${position(v)}%;top:calc(50% + ${offset}px)"></i>`;
    });
    const average = mean(values);
    return `<dt>${names[i]}</dt><dd>${dots.join("")}<b style="left:${position(average)}%"><span>${format(average)}</span></b></dd>`;
  });
  const ticks = [];
  for (let v = 0; v <= max; v += 5) ticks.push(`<span style="left:${position(v)}%">${v}</span>`);
  return `<div class="swarm"><h3>Erro de cor</h3><p>Diferença média entre a foto e a paleta, em ΔE. Cada ponto é uma foto, e o traço marca a média. A Lazuli teve o menor erro em ${wins} das ${photos.length}.</p><dl class="rows">${lines.join("")}<div class="axis" aria-hidden="true">${ticks.join("")}</div></dl></div>`;
}
const wins = photos.filter((_, i) =>
  names.slice(1).every((n) => rows("Lazuli")[i].error < rows(n)[i].error),
).length;

const { outputFiles } = await build({
  entryPoints: ["site/main.js"],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  write: false,
});

/** Destaca comentários, textos e palavras-chave dos exemplos. */
const highlight = (code) =>
  code.replace(
    /(\/\/.*)|("[^"]*")|\b(import|from|const|await|async|return)\b/g,
    (text, comment, string) => `<span class="${comment ? "c" : string ? "s" : "k"}">${text}</span>`,
  );

const values = {
  ...(await textures()),
  theme: `:root{${generateTonalScale({ r: 31, g: 63, b: 158 }).map((s) => `--t${s.step}:${s.hex}`).join(";")}}`,
  gzip: format(size.lazuli.gzipKB),
  works: worksHtml.join(""),
  charts: charts.join(""),
  panes: panes.map((p) => p.html).join(""),
  photos: JSON.stringify(panes.map((p) => p.photo)).replaceAll("<", "\\u003c"),
  swarm: swarm(),
  counts: names
    .map((n) => `${format(mean(rows(n).map((r) => r.palette.length)))} no ${n}`)
    .join(", ")
    .replace("no Lazuli", "na Lazuli"),
  loadLazuli: format(library("Lazuli").load, 0),
  loadThief: format(library("Color Thief").load, 0),
  loadExtract: format(library("extract-colors").load, 0),
  avif: format(library("Lazuli").rows.find((r) => r.file === "local.avif").ms.best / 1000),
  avifExtract: format(library("extract-colors").rows.find((r) => r.file === "local.avif").ms.best / 1000),
  disk: packages
    .map((p) => size[p].discoKB)
    .map((kb) => `<td>${kb < 1000 ? `${kb} KB` : `${format(kb / 1024)} MB`}</td>`)
    .join(""),
  packages: packages.map((p) => `<td>${size[p].pacotes}</td>`).join(""),
  script: outputFiles[0].text.replaceAll("</script", "<\\/script"),
};
const html = readFileSync("site/index.html", "utf8")
  .replace(/(?<=<pre><code>)[\s\S]*?(?=<\/code>)/g, highlight)
  .replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Valor ausente: ${key}`);
    return values[key];
  });
writeFileSync("docs/index.html", html);
writeFileSync("docs/.nojekyll", "");
console.log(`docs/index.html: ${Math.round(html.length / 1024)} KB`);
console.log(`${folder}: miniaturas ${Math.round(sheet.length / 1024)} KB, fotos ${Math.round(mean(sizes) / 1024)} KB em média, ${Math.round(Math.max(...sizes) / 1024)} KB no máximo`);
