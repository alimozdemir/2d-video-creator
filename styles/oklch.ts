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
