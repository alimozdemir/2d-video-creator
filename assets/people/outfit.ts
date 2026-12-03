/** What people wear, as data. The front, back and side views all draw from it. One branch per theme. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';

export type Kind = 'man' | 'woman' | 'child';
export type HatShape = 'bobble' | 'beanie' | 'fur' | 'hood' | 'none' | 'brimmed' | 'bowler' | 'flatcap' | 'fedora' | 'pillbox' | 'headscarf' | 'cap' | 'shawl';
export interface Outfit {
  kind: Kind;
  coat: Tone;
  /** Height of the coat's hem above the ground, and how far it stands out there. */
  hem: number; flare: number;
  /** Extra width at the waist: below 0 is fitted. */
  ease: number;
  closure: 'single' | 'double' | 'zip' | 'toggle';
  collar: 'lapel' | 'stand' | 'fur' | 'flat';
  belt: boolean;
  /** A quilted jacket. */
  quilt: boolean;
  /** A second color for the upper part of the jacket. */
  yoke?: string;
  pattern: 'plain' | 'check' | 'herringbone';
  /** A skirt that shows below the coat. */
  skirt?: { hem: number; flare: number; tone: Tone };
  legs: { tone: Tone; width: number; bare?: boolean };
  shoes: { tone: Tone; shape: 'boots' | 'shoes' | 'heels' | 'trainers' | 'tall'; top: number };
  scarf: 'wrap' | 'long' | 'tucked' | 'none' | 'shawl';
  glove: Tone; sleeve: number;
  hat: HatShape; hatTone: Tone;
}

const flat = (color: string): Tone => ({ light: color, base: color, shade: color });

export function outfit(t: StyleTokens, p: { height: number; coat: number; accent: number; hat: 'bobble' | 'beanie' | 'fur' | 'hood' | 'none'; hair: string; seed: number; /** 0 short … 1 long, when the caller chooses it. */ length?: number }): Outfit {
  const m = t.material, kind: Kind = p.height < 135 ? 'child' : p.hair === 'short' ? 'man' : 'woman', n = (p.seed * 7 + p.coat * 3 + p.accent) % 12, coat = t.coats[p.coat], yarn = flat(t.accents[p.accent]);
  const dark = [m.clothBottom, m.iron, m.woodDark, m.granite], pick = <T>(list: readonly T[], k = 1) => list[Math.floor(n / k) % list.length], long = p.length ?? ((n * 5) % 7) / 6;

  if (t.theme === '1900s') {
    if (kind === 'woman') return { kind, coat, hem: 84, flare: 20, ease: -2.4, closure: 'single', collar: pick(['fur', 'lapel']), belt: false, quilt: false, pattern: 'plain', skirt: { hem: 5, flare: 31, tone: pick([coat, m.iron, m.woodDark]) }, legs: { tone: m.iron, width: 4.6 }, shoes: { tone: m.iron, shape: 'heels', top: 16 }, scarf: p.hat === 'hood' ? 'shawl' : 'none', glove: m.woodDark, sleeve: 0.2, hat: ({ bobble: 'brimmed', beanie: 'brimmed', fur: 'fur', hood: 'shawl', none: 'none' } as const)[p.hat], hatTone: p.hat === 'hood' ? pick([m.granite, t.coats[(p.coat + 5) % 6], m.falu]) : pick([coat, m.iron]) };
    if (kind === 'man') return { kind, coat: pick([coat, m.iron, m.woodDark]), hem: 48 - long * 8, flare: 21, ease: 0, closure: pick(['double', 'single']), collar: pick(['lapel', 'lapel', 'fur']), belt: false, quilt: false, pattern: pick(['plain', 'herringbone', 'plain']), legs: { tone: pick([m.granite, m.iron], 2), width: 5.6 }, shoes: { tone: m.iron, shape: 'shoes', top: 12 }, scarf: 'tucked', glove: m.woodDark, sleeve: 0, hat: ({ bobble: 'bowler', beanie: 'flatcap', fur: 'fur', hood: 'flatcap', none: 'none' } as const)[p.hat], hatTone: pick([m.iron, m.woodDark, m.granite]) };
    return { kind, coat, hem: 46, flare: 23, ease: 1, closure: 'double', collar: 'flat', belt: p.hair === 'short', quilt: false, pattern: 'plain', legs: { tone: m.iron, width: 4.8 }, shoes: { tone: m.woodDark, shape: 'boots', top: 24 }, scarf: 'wrap', glove: yarn, sleeve: 0, hat: p.hair === 'short' ? 'flatcap' : p.hat === 'none' ? 'none' : 'beanie', hatTone: p.hair === 'short' ? m.granite : yarn };
  }
  if (t.theme === '1950s') {
    if (kind === 'woman') return { kind, coat, hem: 42 - long * 5, flare: 30, ease: pick([0, 2]), closure: pick(['single', 'double']), collar: pick(['flat', 'fur', 'lapel']), belt: n % 3 === 0, quilt: false, pattern: pick(['plain', 'plain', 'check']), legs: { tone: m.skin, width: 4.6, bare: true }, shoes: { tone: pick([m.iron, m.woodDark, m.falu]), shape: 'heels', top: 7 }, scarf: pick(['none', 'tucked']), glove: pick([m.ceramic, m.woodDark, m.iron]), sleeve: 0.6, hat: ({ bobble: 'pillbox', beanie: 'headscarf', fur: 'fur', hood: 'headscarf', none: 'none' } as const)[p.hat], hatTone: p.hat === 'bobble' ? coat : yarn };
    if (kind === 'man') return { kind, coat: pick([m.straw, coat, m.granite, coat]), hem: 50 - long * 6, flare: 22.5, ease: 1, closure: 'double', collar: 'lapel', belt: n % 2 === 0, quilt: false, pattern: pick(['plain', 'herringbone']), legs: { tone: pick([m.granite, m.iron, m.woodDark]), width: 6.6 }, shoes: { tone: m.woodDark, shape: 'shoes', top: 9 }, scarf: 'tucked', glove: m.woodDark, sleeve: 0.5, hat: ({ bobble: 'fedora', beanie: 'flatcap', fur: 'fur', hood: 'fedora', none: 'none' } as const)[p.hat], hatTone: pick([m.granite, m.woodDark, m.iron]) };
    return { kind, coat, hem: 54, flare: 24, ease: 1, closure: 'toggle', collar: 'flat', belt: false, quilt: false, pattern: pick(['plain', 'check']), legs: { tone: m.iron, width: 5 }, shoes: { tone: m.woodDark, shape: 'boots', top: 18 }, scarf: 'wrap', glove: yarn, sleeve: 0, hat: p.hat === 'none' ? 'none' : p.hat === 'fur' ? 'fur' : 'beanie', hatTone: yarn };
  }
  if (t.theme === '1990s') {
    const jacket = n % 4 !== 3;
    return { kind, coat, hem: kind === 'child' ? 66 : jacket ? 78 : 58, flare: jacket ? 20 : 22, ease: jacket ? 5 : 3, closure: 'zip', collar: 'stand', belt: false, quilt: jacket, yoke: jacket && n % 2 ? [m.iron.base, t.accents[(p.accent + 3) % 5], m.ceramic.shade][n % 3] : undefined, pattern: 'plain', legs: { tone: pick([m.clothBottom, m.clothBottom, m.iron, m.straw]), width: kind === 'child' ? 6.6 : 8 }, shoes: { tone: pick([m.skate, m.straw, m.iron]), shape: 'trainers', top: 12 }, scarf: n % 3 ? 'none' : 'wrap', glove: pick([m.iron, yarn]), sleeve: jacket ? 2 : 1, hat: ({ bobble: 'cap', beanie: 'beanie', fur: 'bobble', hood: 'hood', none: 'none' } as const)[p.hat], hatTone: yarn };
  }
  // today
  const style = kind === 'child' ? 3 : n % 3;
  const base = { kind, coat, quilt: false, pattern: 'plain' as const, glove: pick([yarn, m.woodDark, m.iron]), sleeve: 0.3, hat: p.hat, hatTone: yarn };
  if (style === 3) return { ...base, hem: 60, flare: 23, ease: 2, closure: pick(['toggle', 'zip']), collar: p.hat === 'hood' ? 'fur' : 'stand', belt: false, quilt: n % 2 === 0, legs: { tone: pick([m.clothBottom, m.iron]), width: 5.4 }, shoes: { tone: pick([m.woodDark, m.iron]), shape: 'boots', top: 26 }, scarf: 'wrap', glove: yarn, sleeve: 0.6 };
  if (kind === 'woman') return style === 0
    ? { ...base, hem: 46 - long * 10, flare: 24, ease: 0, closure: 'double', collar: 'lapel', belt: true, pattern: pick(['plain', 'herringbone', 'plain']), legs: { tone: m.iron, width: 4.7 }, shoes: { tone: pick([m.woodDark, m.iron]), shape: 'tall', top: 40 }, scarf: 'wrap' }
    : style === 1 ? { ...base, hem: 68 - long * 8, flare: 21, ease: 1.6, closure: 'zip', collar: 'fur', belt: false, legs: { tone: pick([m.clothBottom, m.iron]), width: 5 }, shoes: { tone: m.woodDark, shape: 'boots', top: 21 }, scarf: 'wrap' }
      : { ...base, hem: 58 - long * 14, flare: 23, ease: 1, closure: pick(['single', 'toggle']), collar: 'flat', belt: false, pattern: pick(['plain', 'check']), legs: { tone: pick([m.iron, m.clothBottom]), width: 4.9 }, shoes: { tone: pick([m.woodDark, m.iron]), shape: 'boots', top: 20 }, scarf: pick(['long', 'wrap']) };
  return style === 0
    ? { ...base, hem: 52 - long * 8, flare: 21, ease: 0.6, closure: pick(['single', 'double']), collar: 'lapel', belt: false, pattern: pick(['plain', 'herringbone']), legs: { tone: pick(dark, 2), width: 6.2 }, shoes: { tone: m.woodDark, shape: 'boots', top: 18 }, scarf: 'tucked' }
    : style === 1 ? { ...base, hem: 72 - long * 6, flare: 19.4, ease: 2, closure: 'zip', collar: pick(['fur', 'stand']), belt: false, legs: { tone: pick(dark, 2), width: 6.4 }, shoes: { tone: m.woodDark, shape: 'boots', top: 18 }, scarf: 'wrap' }
      : { ...base, hem: 74 - long * 6, flare: 18.6, ease: 0.6, closure: 'double', collar: 'lapel', belt: false, legs: { tone: pick(dark, 2), width: 6.2 }, shoes: { tone: m.woodDark, shape: 'boots', top: 18 }, scarf: pick(['tucked', 'long']) };
}

/** An old gentleman: a hat with a brim or a flat cap in any time, grey hair, a pipe and a walking stick. */
export interface Elder {
  hat: 'fedora' | 'flatcap' | 'bowler';
  hair: 'silver' | 'grey';
  /** A full beard instead of a moustache. */
  beard: boolean;
  pipe: boolean;
  cane: boolean;
}

/** He keeps to the long wool overcoat of his younger years, whatever the others wear. */
export function elderly(t: StyleTokens, w: Outfit, e: Elder, seed: number): Outfit {
  const m = t.material, pick = <T>(list: readonly T[]) => list[seed % list.length];
  return { ...w, coat: t.theme === 'pastel' ? w.coat : pick([w.coat, m.granite, m.woodDark]), hem: 40, flare: 23, ease: 1.4, closure: 'double', collar: 'lapel', belt: false, quilt: false, yoke: undefined, pattern: pick(['herringbone', 'plain']), skirt: undefined, legs: { tone: pick([m.granite, m.iron, m.woodDark]), width: 6.4 }, shoes: { tone: m.woodDark, shape: 'shoes', top: 11 }, scarf: 'tucked', glove: m.woodDark, sleeve: 0.4, hat: e.hat, hatTone: pick([m.woodDark, m.granite, m.iron]) };
}

/** Hair follows the time. Women wore it up around 1900 and set in waves in the fifties. */
export const hairdo = (t: StyleTokens, kind: Kind, hair: 'short' | 'long' | 'braid') => (kind !== 'woman' ? hair : t.theme === '1900s' ? 'updo' : t.theme === '1950s' ? 'set' : hair);
