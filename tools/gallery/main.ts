import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, NoColorSpace, WebGLRenderer } from 'three';
import { catalog, exportName, type CatalogEntry } from '../../assets/catalog.ts';
import { createFinish, type FinishPass } from '../../engine/finish.ts';
import { activeStyles } from '../../styles/active.ts';
import type { StyleTokens } from '../../styles/schema.ts';
import { filterNames, filters, type FilterName } from '../../styles/filters/index.ts';
import { peopleNames, peopleStyles, type PeopleName } from '../../styles/people.ts';
import { dressed, themeNames, themes, type ThemeName } from '../../styles/themes.ts';

const tokenFiles = import.meta.glob<{ tokens: StyleTokens }>('../../styles/*/tokens.ts', { eager: true });
const styles: Record<string, StyleTokens> = Object.fromEntries(activeStyles.map((s) => [s, tokenFiles[`../../styles/${s}/tokens.ts`].tokens]));
const modules = import.meta.glob<Record<string, (params: object, tokens?: StyleTokens) => string>>(['../../assets/2d/**/*.ts', '../../assets/mat/**/*.ts', '../../assets/mono/**/*.ts'], { eager: true });

/** `all` puts every asset side by side. */
const peopleViews = [...peopleNames, 'all'] as const, themeViews = [...themeNames, 'all'] as const, filterViews = [...filterNames, 'all'] as const, categories = ['all', ...new Set(catalog.map((a) => a.category))];
const query = new URLSearchParams(location.hash.slice(1));
const pick = <T extends string>(key: string, options: readonly T[]): T => options.find((o) => o === query.get(key)) ?? options[0];
const state = { style: pick('style', activeStyles), people: pick('people', peopleViews), theme: pick('theme', themeViews), filter: pick('filter', filterViews), category: pick('category', categories), finish: query.get('finish') !== 'off' };

// One WebGL canvas finishes every card, with the same pass the scenes use.
const STAGE = 300, PAD = 14, ratio = Math.min(2, devicePixelRatio || 1);
let renderer: WebGLRenderer | null = null;
const passes = new Map<FilterName, FinishPass>();
function applyFinish(canvas: HTMLCanvasElement, name: FilterName) {
  const finish = filters[name].finish;
  if (!finish || !state.finish) return;
  if (!renderer) { renderer = new WebGLRenderer({ preserveDrawingBuffer: true }); renderer.outputColorSpace = LinearSRGBColorSpace; }
  if (!passes.has(name)) passes.set(name, createFinish(finish));
  const picture = new CanvasTexture(canvas);
  Object.assign(picture, { colorSpace: NoColorSpace, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  if (renderer.domElement.width !== canvas.width || renderer.domElement.height !== canvas.height) renderer.setSize(canvas.width, canvas.height, false);
  passes.get(name)!.draw(renderer, picture, canvas.width, canvas.height, ratio / 2, 0); // half size, as a whole frame looks on a screen
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  picture.dispose();
}

/** Cards are drawn when they come near the window, so switching filters stays quick. */
const waiting = new Map<Element, () => void>();
const watcher = new IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) { watcher.unobserve(e.target); waiting.get(e.target)?.(); waiting.delete(e.target); } }), { rootMargin: '600px' });

function card(entry: CatalogEntry, people: PeopleName, theme: ThemeName, filter: FilterName, params: Record<string, unknown>, caption: string): HTMLElement {
  const figure = document.createElement('figure'), path = `assets/${state.style}/${entry.category}/${entry.file}.ts`;
  const make = modules[`../../${path}`]?.[exportName(entry.file)];
  if (!make) {
    figure.textContent = `${state.style}: no ${exportName(entry.file)} in ${path}`;
    return figure;
  }
  const tokens = dressed(styles[state.style], theme, filter, people), canvas = document.createElement('canvas'), text = document.createElement('figcaption');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${entry.file}, ${themes[theme].label}, ${filters[filter].label}`);
  canvas.style.background = tokens.color.skyBottom;
  text.textContent = caption;
  figure.append(canvas, text);
  waiting.set(canvas, () => {
    const svg = make(params, tokens), [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
    text.textContent = `${caption} · ${Math.round(w)}×${Math.round(h)} cm`;
    const width = canvas.clientWidth, k = Math.min((width - PAD * 2) / w, (STAGE - PAD * 2) / h) * ratio;
    // As an image each SVG keeps its own ids, the same way the engine loads it.
    const img = new Image(), url = URL.createObjectURL(new Blob([svg.replace(/^<svg [^>]*>/, (tag) => tag.replace(/ (width|height)="[^"]*"/g, '').replace('<svg ', `<svg width="${w * k}" height="${h * k}" `))], { type: 'image/svg+xml' }));
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (!canvas.isConnected) return;
      canvas.width = Math.round(width * ratio);
      canvas.height = STAGE * ratio;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = tokens.color.skyBottom;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (canvas.width - w * k) / 2, canvas.height - PAD * ratio - h * k, w * k, h * k);
      applyFinish(canvas, filter);
    };
    img.onerror = () => { text.textContent = `${caption}: the drawing could not be loaded`; };
    img.src = url;
  });
  return figure;
}

function buttons(id: string, options: readonly (readonly [value: string, label: string, hint?: string])[], current: string, choose: (v: string) => void) {
  document.getElementById(id)!.replaceChildren(...options.map(([value, label, hint]) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (hint) b.title = hint;
    b.setAttribute('aria-pressed', String(value === current));
    b.onclick = () => choose(value);
    return b;
  }));
}

/** The main colors. */
function palette(theme: ThemeName, filter: FilterName): HTMLElement {
  const t = dressed(styles[state.style], theme, filter), strip = document.createElement('span');
  strip.className = 'palette';
  strip.setAttribute('aria-hidden', 'true');
  strip.append(...[t.color.skyTop, t.color.skyBottom, t.material.snow.base, t.color.windowLit, t.color.glow, ...t.facades.map((f) => f.base), ...t.coats.map((c) => c.base), t.material.fir.base].map((c) => { const i = document.createElement('i'); i.style.background = c; return i; }));
  return strip;
}

function render() {
  history.replaceState(null, '', `#${new URLSearchParams({ style: state.style, people: state.people, theme: state.theme, filter: state.filter, category: state.category, finish: state.finish ? 'on' : 'off' })}`);
  watcher.disconnect();
  waiting.clear();
  if (activeStyles.length > 1) buttons('views', activeStyles.map((s) => [s, s] as const), state.style, (v) => { state.style = v as typeof state.style; render(); });
  buttons('people', [...peopleNames.map((n) => [n, peopleStyles[n].label, peopleStyles[n].about] as const), ['all', 'Side by side', 'Every person in both ways']], state.people, (v) => { state.people = v as typeof state.people; if (v === 'all') { if (state.theme === 'all') state.theme = 'pastel'; if (state.filter === 'all') state.filter = 'none'; state.category = 'characters'; } render(); });
  buttons('themes', [...themeNames.map((n) => [n, themes[n].label, themes[n].about] as const), ['all', 'Side by side', 'Every asset in all themes']], state.theme, (v) => { state.theme = v as typeof state.theme; if (v === 'all') { if (state.filter === 'all') state.filter = 'none'; if (state.people === 'all') state.people = 'painted'; } render(); });
  buttons('filters', [...filterNames.map((n) => [n, filters[n].label, filters[n].about] as const), ['all', 'Side by side', 'Every asset with all filters']], state.filter, (v) => { state.filter = v as typeof state.filter; if (v === 'all') { if (state.theme === 'all') state.theme = 'pastel'; if (state.people === 'all') state.people = 'painted'; } render(); });
  buttons('categories', categories.map((c) => [c, c] as const), state.category, (v) => { state.category = v; render(); });
  const box = document.getElementById('finish') as HTMLInputElement, about = document.getElementById('about')!;
  box.checked = state.finish;
  box.onchange = () => { state.finish = box.checked; render(); };
  const { theme, filter } = state, people = state.people === 'all' ? 'painted' : state.people;
  about.replaceChildren(...(theme === 'all' ? ['Every asset in its default look, in all themes.'] : filter === 'all' ? ['Every asset in its default look, with all filters.'] : [themes[theme].about, ...(filter === 'none' ? [] : [filters[filter].about]), palette(theme, filter)]));
  const main = document.getElementById('main')!;
  main.replaceChildren();
  for (const entry of catalog.filter((a) => state.category === 'all' || a.category === state.category)) {
    const title = document.createElement('h2'), row = document.createElement('div');
    title.textContent = entry.file;
    row.className = theme === 'all' || state.people === 'all' ? 'row four' : filter === 'all' ? 'row compare' : 'row';
    if (state.people === 'all') row.append(...entry.variants.flatMap((v, i) => [...peopleNames].reverse().map((n) => card(entry, n, theme as ThemeName, filter as FilterName, v, `${peopleStyles[n].label}, variation ${i + 1}`))));
    else if (theme === 'all') row.append(...entry.variants.flatMap((v, i) => themeNames.map((n) => card(entry, people, n, filter as FilterName, v, i ? `${themes[n].label}, variation ${i + 1}` : themes[n].label))));
    else if (filter === 'all') row.append(...filterNames.map((n) => card(entry, people, theme, n, entry.variants[0], filters[n].label)));
    else row.append(...entry.variants.map((v) => card(entry, people, theme, filter, v, Object.entries(v).map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : x}`).join(', ') || 'default')));
    main.append(title, row);
  }
  for (const canvas of waiting.keys()) watcher.observe(canvas);
}
render();
// an edited or pasted address
onhashchange = () => location.reload();
