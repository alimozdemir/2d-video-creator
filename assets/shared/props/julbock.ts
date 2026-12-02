import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, line, path, rect, svg } from '../../kit.ts';

/** Straw Yule goat tied with red ribbon. */
export interface JulbockParams { height: number }
export const defaults: JulbockParams = { height: 190 };

export function julbockArt(t: StyleTokens) {
  const m = t.material;
  function julbock(params: Partial<JulbockParams> = {}): string {
    const { height } = { ...defaults, ...params };
    const c = m.straw, k = height / 190;
    const bundle = (data: string, w: number) => line(data, c.shade, w) + line(data, c.base, w * 0.72) + line(data, c.light, w * 0.2);
    const tie = (x: number, y: number, w: number, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a})">${rect(-w / 2, -4, w, 8, t.accents[0], 1)}${rect(w * 0.2, -4, w * 0.3, 8, m.falu.base)}</g>`;
    let s = bundle('M-34 -74L-42 -4', 17) + bundle('M34 -74L42 -4', 17) + bundle('M-48 -76L-60 -4', 19) + bundle('M50 -76L60 -4', 19) + bundle('M-52 -90H52', 40) + bundle('M46 -92Q66 -120 72 -142', 26) + bundle('M64 -144L98 -132', 20) + bundle('M-62 -96Q-78 -108 -74 -126', 11);
    s += bundle('M68 -152Q52 -192 18 -180Q2 -172 10 -156', 9) + bundle('M74 -154Q66 -198 30 -196', 7) + line('M96 -124l-4 22M90 -126l-5 20', c.light, 3) + circle(80, -143, 2.6, t.color.ink);
    for (let i = 0; i < 12; i++) s += line(d`M${-50 + i * 9} -106l5 32`, i % 2 ? c.shade : c.light, 1);
    s += tie(-30, -90, 10) + rect(-34, -111, 8, 42, t.accents[0]) + rect(2, -111, 8, 42, t.accents[0]) + rect(34, -111, 8, 42, t.accents[0]) + tie(-57, -24, 21) + tie(58, -24, 21) + tie(-40, -24, 18) + tie(40, -24, 18) + tie(60, -118, 30, 30) + tie(38, -186, 12, 70);
    s += path('M58 -106l-18 -8v19ZM58 -106l18 -5 -3 18Z', t.accents[0]) + path('M56 -104l-9 34 9 -6 5 6 1 -34Z', m.falu.base) + path('M-56 -104Q0 -124 46 -108q-12 4 -26 1t-30 3t-46 0Z', m.snow.light) + path('M-76 2Q0 -10 76 2Z', m.snow.base);
    return svg(220 * k, 206 * k, `<g transform="scale(${k})">${s}</g>`);
  }

  return { julbock };
}
