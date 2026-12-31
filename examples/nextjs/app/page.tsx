import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { generateTonalScale, pickReadableColor, rgbToHex } from "lazuli";
import { analyzeImage } from "lazuli/node";
import Image from "next/image";
import { images } from "@/lib/images.mjs";

// Página estática: as cores são calculadas no build e nenhum JavaScript da
// Lazuli vai para o navegador.
async function getTheme(file: string) {
  const bytes = await readFile(join(process.cwd(), "public/images", file));
  const { accent, dominant } = await analyzeImage(bytes);
  const base = (accent ?? dominant)?.rgb ?? { r: 128, g: 128, b: 128 };
  const background = generateTonalScale(base)[8]; // tom 800
  return { background: background.hex, color: rgbToHex(pickReadableColor(background.rgb)) };
}

export default async function Page() {
  const cards = await Promise.all(
    images.map(async (image) => ({ ...image, theme: await getTheme(image.file) })),
  );
  return (
    <>
      <h1>Cartões com o tema da própria imagem</h1>
      <p>
        Cada fundo é o tom 800 da cor de destaque, com a cor de texto mais legível. Tudo foi
        calculado no servidor, durante o build.
      </p>
      <div className="cards">
        {cards.map(({ file, name, width, height, theme }) => (
          <article key={file} className="card" style={theme}>
            <Image src={`/images/${file}`} alt="" width={width} height={height} sizes="360px" />
            <div>
              <h2>{name}</h2>
              <p>Fundo {theme.background}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
