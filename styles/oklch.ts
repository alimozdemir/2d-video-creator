/** OKLCH → sRGB hex. Reduces chroma until the color fits sRGB, so hue never drifts. */
export function oklchToHex(l: number, c: number, hueDeg: number): string {
  const h = (hueDeg * Math.PI) / 180;
  for (let chroma = c; ; chroma = Math.max(0, chroma - 0.002)) {
    const rgb = oklabToLinearRgb(l, chroma * Math.cos(h), chroma * Math.sin(h));
    if (chroma === 0 || rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4)) {
      return '#' + rgb.map(toHexByte).join('').toUpperCase();
    }
  }
}

function oklabToLinearRgb(L: number, a: number, b: number): number[] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function toHexByte(linear: number): string {
  const v = Math.min(1, Math.max(0, linear));
  const srgb = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  return Math.round(srgb * 255).toString(16).padStart(2, '0');
}

/** sRGB hex → OKLab: lightness 0..1, then the two color axes. */
export function hexToOklab(hex: string): [L: number, a: number, b: number] {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

export const oklabToHex = (L: number, a: number, b: number) => oklchToHex(L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI);
