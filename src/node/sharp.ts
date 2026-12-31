import type { Decoder } from "./types.ts";

/** A parte do Sharp que usamos, descrita aqui para não depender do pacote. */
interface SharpPipeline {
  rotate(): SharpPipeline;
  resize(options: {
    width: number;
    height: number;
    fit: "inside";
    withoutEnlargement: boolean;
    kernel: "nearest";
  }): SharpPipeline;
  toColourspace(space: string): SharpPipeline;
  ensureAlpha(): SharpPipeline;
  raw(): SharpPipeline;
  toBuffer(options: { resolveWithObject: true }): Promise<{
    data: Uint8Array;
    info: { width: number; height: number };
  }>;
}

/**
 * Cria um decodificador a partir de um Sharp que você importou. Só é necessário
 * quando a Lazuli não consegue encontrá-lo sozinha:
 *
 *     import sharp from "sharp";
 *     analyzeImage(file, { decoder: sharpDecoder(sharp) });
 */
export function sharpDecoder(sharp: (input: Uint8Array) => SharpPipeline): Decoder {
  return async (encoded, maxSide) => {
    const { data, info } = await sharp(encoded)
      .rotate() // sem argumentos, aplica a orientação EXIF
      .resize({
        width: maxSide,
        height: maxSide,
        fit: "inside",
        withoutEnlargement: true,
        kernel: "nearest", // amostra, como a redução do Core
      })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  };
}

/** Usa o Sharp do projeto. Só o importa aqui, porque carregá-lo leva cerca de 100 ms. */
export async function findSharpDecoder(): Promise<Decoder> {
  try {
    return sharpDecoder((await import("sharp")).default);
  } catch (cause) {
    throw new Error(
      "Para abrir imagens no Node.js, instale o Sharp (npm install sharp) ou informe a opção `decoder`",
      { cause },
    );
  }
}
