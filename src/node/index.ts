import { readFile } from "node:fs/promises";
import { maxSideFor } from "../core/extraction/reduce.ts";
import { type AnalysisResult, analyzePixels } from "../core/index.ts";
import { findSharpDecoder } from "./sharp.ts";
import type { NodeAnalyzeOptions, NodeImageInput } from "./types.ts";

export { sharpDecoder } from "./sharp.ts";
export type { Decoder, NodeAnalyzeOptions, NodeImageInput } from "./types.ts";

/**
 * Carrega, decodifica e analisa uma imagem.
 *
 * URLs são baixadas sem restrição de destino ou tamanho. Se vierem de usuários,
 * valide-as antes, para não expor sua rede interna.
 */
export async function analyzeImage(
  image: NodeImageInput,
  options: NodeAnalyzeOptions = {},
): Promise<AnalysisResult> {
  const { signal } = options;
  const maxSide = maxSideFor(options.quality);
  signal?.throwIfAborted();

  if (typeof image === "object" && "data" in image) return analyzePixels(image, options);

  // Antes de carregar a imagem, para não baixá-la à toa se faltar o Sharp.
  const decoder = options.decoder ?? (await findSharpDecoder());
  const pixels = await decoder(await load(image, signal), maxSide);
  signal?.throwIfAborted();
  return analyzePixels(pixels, options);
}

async function load(
  image: string | URL | Uint8Array | ArrayBuffer,
  signal: AbortSignal | undefined,
): Promise<Uint8Array> {
  if (image instanceof Uint8Array) return image;
  if (image instanceof ArrayBuffer) return new Uint8Array(image);

  const init = signal ? { signal } : {};
  if (image instanceof URL && image.protocol === "file:") return readFile(image, init);

  const url = new URL(image);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError(`Protocolo não suportado: ${url.protocol}`);
  }
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Falha ao baixar a imagem: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}
