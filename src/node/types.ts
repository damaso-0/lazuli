import type { AnalyzeOptions, PixelSource } from "../core/index.ts";

/**
 * Buffer é um Uint8Array, sempre lido como arquivo codificado; para RGBA já
 * decodificado, use PixelSource. Uma string é tratada como URL http(s), nunca
 * como caminho; para arquivos locais, use um URL `file:`.
 */
export type NodeImageInput = string | URL | Uint8Array | ArrayBuffer | PixelSource;

/**
 * Transforma um arquivo codificado (JPEG, PNG, WebP...) em pixels RGBA. Reduzir a
 * imagem para `maxSide` é opcional, mas costuma ser mais rápido que deixar para o
 * Core.
 */
export type Decoder = (
  encoded: Uint8Array,
  maxSide: number,
) => PixelSource | Promise<PixelSource>;

export interface NodeAnalyzeOptions extends AnalyzeOptions {
  /** Sem ele, usa o Sharp instalado no projeto. Não se aplica a um PixelSource. */
  decoder?: Decoder;
  /** Cancela a leitura e impede que a análise comece. */
  signal?: AbortSignal;
}
