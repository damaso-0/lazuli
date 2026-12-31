// npm run photos: baixa a base de 100 fotos usada nas médias. Para não escolher a dedo,
// ela é uma foto a cada dez do catálogo do Picsum, na ordem dele. A lista fica gravada em
// lib/base.json; as fotos, não. Baixa também a imagem remota da comparação, que pertence
// ao site de origem e por isso não fica no repositório.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { REMOTE_URL } from "../lib/images.mjs";

const manifest = "lib/base.json";
const folder = "public/images/base";

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`${response.status} em ${url}`);
      return response;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}

if (!existsSync(manifest)) {
  const pages = await Promise.all(
    Array.from({ length: 10 }, async (_, i) =>
      (await get(`https://picsum.photos/v2/list?page=${i + 1}&limit=100`)).json(),
    ),
  );
  const chosen = pages.flat().filter((_, i) => i % 10 === 0);
  const base = chosen.map(({ id, author, url }) => ({ file: `base/${id}.jpg`, id, author, url }));
  writeFileSync(manifest, JSON.stringify(base, null, 2) + "\n");
}

const base = JSON.parse(readFileSync(manifest, "utf8"));
mkdirSync(folder, { recursive: true });
const queue = base.filter(({ file }) => !existsSync(`public/images/${file}`));
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let photo; (photo = queue.shift()); ) {
      const response = await get(`https://picsum.photos/id/${photo.id}/1600/1067.jpg`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const { format, width, height } = await sharp(bytes).metadata();
      if (format !== "jpeg" || width !== 1600 || height !== 1067) {
        throw new Error(`${photo.id}: ${format} ${width} × ${height}`);
      }
      writeFileSync(`public/images/${photo.file}`, bytes);
    }
  }),
);
const remote = "public/images/remota.webp";
if (!existsSync(remote)) {
  writeFileSync(remote, Buffer.from(await (await get(REMOTE_URL)).arrayBuffer()));
}
console.log(`${base.length} fotos em ${folder}`);
