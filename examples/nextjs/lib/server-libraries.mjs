import sharp from "sharp";

// Cada biblioteca é usada como sua documentação sugere, com 8 cores quando dá
// para escolher. O import é tardio para medir o custo de carregar cada uma.

export const COLORS = 8;

/** @typedef {{ hex: string, share: number | null }} PaletteEntry */
/** @typedef {{ palette: PaletteEntry[], note?: string }} Extraction */
/** @typedef {{ data: Uint8Array, width: number, height: number }} Pixels */
/**
 * @typedef {object} ServerLibrary
 * @property {string} name
 * @property {(file: Buffer) => Promise<Extraction>} fromFile
 * @property {(pixels: Pixels, all?: boolean) => Promise<Extraction>} fromPixels
 *   Com `all`, lê todos os pixels; sem, usa a amostragem padrão da biblioteca.
 */

const byShare = (a, b) => b.share - a.share;

/** @returns {Promise<Pixels>} */
export async function decode(file, maxSide) {
  let image = sharp(file).rotate();
  if (maxSide) image = image.resize({ width: maxSide, height: maxSide, fit: "inside" });
  const { data, info } = await image
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function lazuli() {
  const { analyzeImage, sharpDecoder } = await import("lazuli/node");
  const decoder = sharpDecoder(sharp);
  const run = async (input) => {
    const { palette } = await analyzeImage(input, { colors: COLORS, decoder });
    return { palette: palette.map(({ hex, share }) => ({ hex, share })) };
  };
  return { name: "Lazuli", fromFile: run, fromPixels: run };
}

async function colorthief() {
  const { getPalette } = await import("colorthief");
  const run = async (input, options) => {
    const palette = (await getPalette(input, { colorCount: COLORS, ...options })) ?? [];
    return { palette: palette.map((c) => ({ hex: c.hex(), share: c.proportion })).sort(byShare) };
  };
  return {
    name: "Color Thief",
    fromFile: (file) => run(file),
    fromPixels: (pixels, all) =>
      run(Buffer.alloc(1), { quality: all ? 1 : 10, loader: { load: async () => pixels } }),
  };
}

async function vibrant() {
  const { Vibrant } = await import("node-vibrant/node");
  const { ImageBase } = await import("@vibrant/image");

  /** Entrega ao Vibrant pixels já decodificados. */
  class PixelImage extends ImageBase {
    async load() {
      return this;
    }
    clear() {}
    update() {}
    getWidth() {
      return this.pixels.width;
    }
    getHeight() {
      return this.pixels.height;
    }
    getPixelCount() {
      return this.pixels.width * this.pixels.height;
    }
    getImageData() {
      return this.pixels;
    }
    resize() {}
    scaleDown() {}
    remove() {}
  }

  const toPalette = (swatches) => {
    const found = Object.values(swatches).filter(Boolean);
    // A população do Vibrant cobre só as 6 amostras, então não vira participação.
    return { palette: found.map((s) => ({ hex: s.hex, share: null })) };
  };
  const fromPixels = async (pixels, all) => {
    class Loaded extends PixelImage {
      pixels = pixels;
    }
    return toPalette(
      await Vibrant.from("pixels").useImageClass(Loaded).quality(all ? 1 : 5).getPalette(),
    );
  };
  return {
    name: "node-vibrant",
    fromPixels,
    fromFile: async (file) => {
      try {
        return toPalette(await Vibrant.from(file).getPalette());
      } catch (error) {
        // Sem suporte ao formato: decodifica e reduz com Sharp, como se faria na prática.
        if (!/mime|format/i.test(String(error))) throw error;
        return { ...(await fromPixels(await decode(file, 512))), note: "não abre o formato; decodificada com Sharp" };
      }
    },
  };
}

async function extractColors() {
  const { extractColorsFromImageData } = await import("extract-colors");
  const run = (pixels) => {
    const colors = extractColorsFromImageData(pixels);
    // Não aceita quantidade; ficamos com as maiores.
    return {
      palette: colors
        .map((c) => ({ hex: c.hex, share: c.area }))
        .sort(byShare)
        .slice(0, COLORS),
    };
  };
  return {
    name: "extract-colors",
    fromFile: async (file) => run(await decode(file)),
    fromPixels: async (pixels) => run(pixels),
  };
}

/** @type {Record<string, () => Promise<ServerLibrary>>} */
export const serverLibraries = {
  lazuli,
  colorthief,
  "node-vibrant": vibrant,
  "extract-colors": extractColors,
};
