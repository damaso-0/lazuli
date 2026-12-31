import type { HSL, OKLab, OKLCH, RGB } from "../types.ts";

/** Abaixo deste croma a matiz é só ruído numérico, então é fixada em 0. */
const ACHROMATIC_CHROMA = 1e-4;

/** Rejeita canais fora de [0, 255] ou NaN, que gerariam cores erradas em silêncio. */
export function assertRgb({ r, g, b }: RGB): void {
  for (const channel of [r, g, b]) {
    if (!(channel >= 0 && channel <= 255)) {
      throw new RangeError(`Cor inválida: rgb(${r}, ${g}, ${b}); cada canal vai de 0 a 255`);
    }
  }
}

/** Canal sRGB [0, 255] para luz linear [0, 1]. */
export function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luz linear para canal sRGB [0, 255], cortando o que sai do gamut. */
function linearToSrgb(linear: number): number {
  if (linear <= 0) return 0;
  if (linear >= 1) return 255;
  return 255 * (linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055);
}

// Matrizes de Björn Ottosson: https://bottosson.github.io/posts/oklab/
export function rgbToOklab({ r, g, b }: RGB): OKLab {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Canais em luz linear; ficam fora de [0, 1] quando a cor não cabe no sRGB. */
export function oklabToLinearRgb({ l, a, b }: OKLab): RGB {
  const lc = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const mc = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const sc = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return {
    r: 4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc,
    g: -1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc,
    b: -0.0041960863 * lc - 0.7034186147 * mc + 1.707614701 * sc,
  };
}

/**
 * Não arredonda. Cores fora do gamut sRGB são cortadas por canal; para preservar
 * a matiz, use `oklchToRgb`.
 */
export function oklabToRgb(color: OKLab): RGB {
  const { r, g, b } = oklabToLinearRgb(color);
  return { r: linearToSrgb(r), g: linearToSrgb(g), b: linearToSrgb(b) };
}

export function oklabToOklch({ l, a, b }: OKLab): OKLCH {
  const c = Math.hypot(a, b);
  if (c < ACHROMATIC_CHROMA) return { l, c, h: 0 };
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { l, c, h: h < 0 ? h + 360 : h };
}

export function oklchToOklab({ l, c, h }: OKLCH): OKLab {
  const angle = (h * Math.PI) / 180;
  return { l, a: c * Math.cos(angle), b: c * Math.sin(angle) };
}

export function rgbToHsl({ r, g, b }: RGB): HSL {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 510;
  if (delta === 0) return { h: 0, s: 0, l };

  let sector: number;
  if (max === r) sector = (g - b) / delta;
  else if (max === g) sector = (b - r) / delta + 2;
  else sector = (r - g) / delta + 4;

  return {
    h: (sector * 60 + 360) % 360,
    s: delta / 255 / (1 - Math.abs(2 * l - 1)),
    l,
  };
}

/** Arredonda e formata como #rrggbb. */
export function rgbToHex(color: RGB): string {
  assertRgb(color);
  const { r, g, b } = color;
  const packed = (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  return `#${packed.toString(16).padStart(6, "0")}`;
}
