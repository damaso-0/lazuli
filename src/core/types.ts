/** Canais sRGB de 0 a 255. Podem ser fracionários (ex.: média de um grupo). */
export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** h em graus [0, 360); s e l em [0, 1]. */
export interface HSL {
  h: number;
  s: number;
  l: number;
}

/** l em [0, 1]; a e b aproximadamente em [-0.4, 0.4]. */
export interface OKLab {
  l: number;
  a: number;
  b: number;
}

/** l em [0, 1]; c a partir de 0; h em graus [0, 360). */
export interface OKLCH {
  l: number;
  c: number;
  h: number;
}

/** Pixels RGBA de 8 bits em sRGB, com alpha não pré-multiplicado. */
export interface PixelSource {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

/** Lado máximo de processamento: 64, 96, 128 e 192 px. */
export type Quality = "ultra-fast" | "fast" | "balanced" | "detailed";

/** Opções de `analyzePixels`. */
export interface AnalyzeOptions {
  /** Máximo de cores na paleta; imagens simples podem retornar menos. Padrão: 8. */
  colors?: number;
  /** Padrão: "balanced". */
  quality?: Quality;
  /** Compõe a imagem sobre esta cor, em vez de ponderar pelo alpha. */
  background?: RGB;
}

export interface Color {
  hex: string;
  /** Canais inteiros. */
  rgb: RGB;
  oklch: OKLCH;
}

/** Faixa de luminosidade. */
export type Tone = "dark" | "mid" | "light";

/** Cinza ou quase, dessaturada ou vibrante. */
export type Intensity = "neutral" | "muted" | "vibrant";

export interface TonalStep extends Color {
  /** De 50 (mais claro) a 950 (mais escuro). */
  step: number;
}

export type HarmonyType = "monochromatic" | "complementary" | "analogous" | "triadic";

/** Níveis da WCAG 2.x; "Large" vale para texto grande. */
export interface ContrastCheck {
  /** De 1 a 21, sem arredondar. */
  ratio: number;
  aa: boolean;
  aaLarge: boolean;
  aaa: boolean;
  aaaLarge: boolean;
}

export interface PaletteColor extends Color {
  tone: Tone;
  intensity: Intensity;
  /** Participação na imagem, em [0, 1]. */
  share: number;
}

/** Médias da imagem inteira, não apenas da paleta. */
export interface Characteristics {
  /** Luminosidade OKLCH, em [0, 1]. */
  lightness: number;
  /** Croma OKLCH; 0 é cinza e sRGB vai até cerca de 0.32. */
  chroma: number;
  /** Desvio padrão da luminosidade: 0 é uniforme; 0.5, metade preta e metade branca. */
  contrast: number;
  temperature: "warm" | "cool" | "neutral";
}

export interface AnalysisResult {
  /**
   * Cor do maior grupo; não muda com `colors`. Costuma ser a primeira da
   * paleta. null quando a imagem é totalmente transparente.
   */
  dominant: PaletteColor | null;
  /** Cor de destaque; null quando não há cor suficientemente cromática. */
  accent: PaletteColor | null;
  /** Ordenada por participação, da maior para a menor. */
  palette: PaletteColor[];
  characteristics: Characteristics;
}
