import sharp from "sharp";
import { syntheticColors } from "../lib/images.mjs";

// Faixas horizontais com áreas exatas.
const size = 1000;
const data = Buffer.alloc(size * size * 3);
let row = 0;
for (const [hex, share] of syntheticColors) {
  const end = row + Math.round(share * size);
  const rgb = Buffer.from(hex.slice(1), "hex");
  data.fill(rgb, row * size * 3, end * size * 3);
  row = end;
}
await sharp(data, { raw: { width: size, height: size, channels: 3 } })
  .png()
  .toFile("public/images/sintetica.png");
