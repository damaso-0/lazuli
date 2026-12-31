import { fitSize, maxSideFor } from "../core/extraction/reduce.ts";
import {
  type AnalysisResult,
  type AnalyzeOptions,
  analyzePixels,
  type PixelSource,
} from "../core/index.ts";

/** Uma string é tratada como URL. File é um Blob, e ImageData, um PixelSource. */
export type BrowserImageInput =
  | string
  | URL
  | Blob
  | HTMLImageElement
  | ImageBitmap
  | PixelSource;

export interface BrowserAnalyzeOptions extends AnalyzeOptions {
  /** Cancela o download e impede que a análise comece. */
  signal?: AbortSignal;
}

/**
 * Carrega, decodifica e analisa uma imagem. Também funciona dentro de Workers.
 *
 * Imagens de outro domínio precisam permitir CORS; em um HTMLImageElement, isso
 * inclui definir `crossOrigin` antes de `src`.
 */
export async function analyzeImage(
  image: BrowserImageInput,
  options: BrowserAnalyzeOptions = {},
): Promise<AnalysisResult> {
  const { signal } = options;
  const maxSide = maxSideFor(options.quality);
  signal?.throwIfAborted();

  if (typeof image === "string" || image instanceof URL) {
    image = await download(image, signal);
  }
  if (image instanceof Blob) {
    // Aplica a orientação EXIF e decodifica fora da thread principal.
    const bitmap = await createImageBitmap(image);
    try {
      signal?.throwIfAborted();
      return analyzePixels(readPixels(bitmap, bitmap.width, bitmap.height, maxSide), options);
    } finally {
      bitmap.close();
    }
  }
  if ("data" in image) return analyzePixels(image, options);
  if ("naturalWidth" in image) {
    await image.decode();
    signal?.throwIfAborted();
    return analyzePixels(
      readPixels(image, image.naturalWidth, image.naturalHeight, maxSide),
      options,
    );
  }
  return analyzePixels(readPixels(image, image.width, image.height, maxSide), options);
}

async function download(url: string | URL, signal: AbortSignal | undefined): Promise<Blob> {
  const response = await fetch(url, signal ? { signal } : {});
  if (!response.ok) throw new Error(`Falha ao baixar a imagem: HTTP ${response.status}`);
  return response.blob();
}

/** Lê os pixels já reduzidos, sem copiar a imagem inteira para a memória. */
function readPixels(
  image: HTMLImageElement | ImageBitmap,
  sourceWidth: number,
  sourceHeight: number,
  maxSide: number,
): PixelSource {
  if (sourceWidth === 0 || sourceHeight === 0) {
    throw new Error("A imagem não tem dimensões; um ImageBitmap fechado ou SVG sem tamanho?");
  }
  const { width, height } = fitSize(sourceWidth, sourceHeight, maxSide);
  const context = createContext(width, height);
  // Amostra em vez de interpolar, como a redução do Core.
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, width, height);
  return context.getImageData(0, 0, width, height);
}

function createContext(
  width: number,
  height: number,
): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  // Só lemos os pixels, então evitamos o vaivém com a GPU.
  const settings: CanvasRenderingContext2DSettings = { willReadFrequently: true };
  let context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (typeof OffscreenCanvas === "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    context = canvas.getContext("2d", settings);
  } else {
    context = new OffscreenCanvas(width, height).getContext("2d", settings);
  }
  if (!context) throw new Error("Canvas 2D indisponível neste ambiente");
  return context;
}
