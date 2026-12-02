import { catalog, exportName, type CatalogEntry } from '../../assets/catalog.ts';
import { activeStyles } from '../../styles/active.ts';
import type { StyleTokens } from '../../styles/schema.ts';

const tokenFiles = import.meta.glob<{ tokens: StyleTokens }>('../../styles/*/tokens.ts', { eager: true });
const styles: Record<string, StyleTokens> = Object.fromEntries(activeStyles.map((s) => [s, tokenFiles[`../../styles/${s}/tokens.ts`].tokens]));
const modules = import.meta.glob<Record<string, (params: object) => string>>(['../../assets/2d/**/*.ts', '../../assets/mat/**/*.ts', '../../assets/mono/**/*.ts'], { eager: true });

// comparing styles only makes sense with more than one
const views = activeStyles.length > 1 ? ['compare', ...activeStyles] : [...activeStyles];
const categories = ['all', ...new Set(catalog.map((a) => a.category))];
const query = new URLSearchParams(location.hash.slice(1));
const wanted = query.get('view') ?? '';
const state = { view: views.includes(wanted) ? wanted : views[0], category: query.get('category') ?? 'all' };

function card(entry: CatalogEntry, style: string, params: Record<string, unknown>, caption: string): HTMLElement {
  const figure = document.createElement('figure');
  const make = modules[`../../assets/${style}/${entry.category}/${entry.file}.ts`]?.[exportName(entry.file)];
  if (!make) {
    figure.textContent = `${style}: no ${exportName(entry.file)} in assets/${style}/${entry.category}/${entry.file}.ts`;
    return figure;
  }
  const svg = make(params);
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.style.background = styles[style].material.building.light;
  const img = new Image();
  img.alt = `${entry.file}, ${style}`;
  // As an image each SVG keeps its own ids, the same way the engine will load it.
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  img.onload = () => URL.revokeObjectURL(img.src);
  stage.append(img);
  const text = document.createElement('figcaption');
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  text.textContent = `${caption} · ${Math.round(w)}×${Math.round(h)} cm`;
  figure.append(stage, text);
  return figure;
}

function buttons(id: string, options: string[], current: string, choose: (v: string) => void) {
  document.getElementById(id)!.replaceChildren(...options.map((o) => {
    const b = document.createElement('button');
    b.textContent = o === 'compare' ? 'side by side' : o;
    b.setAttribute('aria-pressed', String(o === current));
    b.onclick = () => choose(o);
    return b;
  }));
}

function render() {
  history.replaceState(null, '', `#view=${state.view}&category=${state.category}`);
  if (views.length > 1) buttons('views', views, state.view, (v) => { state.view = v; render(); });
  buttons('categories', categories, state.category, (v) => { state.category = v; render(); });
  const main = document.getElementById('main')!;
  main.replaceChildren();
  for (const entry of catalog.filter((a) => state.category === 'all' || a.category === state.category)) {
    const title = document.createElement('h2');
    title.textContent = entry.file;
    const row = document.createElement('div');
    const compare = state.view === 'compare';
    row.className = compare ? 'row compare' : 'row';
    if (compare) row.append(...Object.keys(styles).map((s) => card(entry, s, entry.variants[0], s)));
    else row.append(...entry.variants.map((v) => card(entry, state.view, v, Object.entries(v).map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : x}`).join(', ') || 'default')));
    main.append(title, row);
  }
}
render();
