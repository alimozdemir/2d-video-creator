/**
 * Image generation through OpenRouter's Images API (POST /api/v1/images).
 * The key comes from OPENROUTER_API_KEY, read from .env at the repo root. The model defaults to Flux 3.1 and can be
 * changed with OPENROUTER_IMAGE_MODEL.
 * One call makes one picture from a prompt, edits a picture (one reference) or combines several (up to 10 references,
 * named "image 1", "image 2"... in the prompt, in the order given).
 */
import { existsSync, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jpeg, png, read } from './raster.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

export const model = process.env.OPENROUTER_IMAGE_MODEL ?? 'black-forest-labs/flux-3-1-image';

/** What Flux 3.1 accepts. */
export const aspects = ['21:9', '2:1', '16:9', '3:2', '7:5', '4:3', '5:4', '1:1', '4:5', '3:4', '5:7', '2:3', '9:16', '1:2', '9:21'] as const;
export const resolutions = ['1K', '1.5K', '2K', '2.5K', '3.5K', '4K'] as const;
export type Aspect = (typeof aspects)[number];
export type Resolution = (typeof resolutions)[number];

export interface Request {
  prompt: string;
  /** Pictures to edit or combine: file paths, or PNG/JPEG bytes. */
  refs?: (string | Buffer)[];
  aspect?: Aspect | 'auto';
  resolution?: Resolution;
  /** `low` is Flux's fast mode, `high` its quality mode. */
  quality?: 'low' | 'high';
  format?: 'png' | 'jpeg';
}

export interface Result { bytes: Buffer; mediaType: string; cost?: number }

/** The closest aspect Flux accepts to width / height. */
export function nearestAspect(width: number, height: number): Aspect {
  const ratio = (a: string) => { const [w, h] = a.split(':').map(Number); return w / h; };
  return aspects.reduce((best, a) => (Math.abs(Math.log(ratio(a) * height / width)) < Math.abs(Math.log(ratio(best) * height / width)) ? a : best));
}

// PNG and JPEG go as they are; anything else (webp...) is turned into PNG first
const dataUrl = (ref: string | Buffer) => {
  // the model takes at most 20 MB a picture: large ones go as JPEG
  if (typeof ref !== 'string') return ref.length > 12e6 ? `data:image/jpeg;base64,${jpeg(ref).toString('base64')}` : `data:image/png;base64,${ref.toString('base64')}`;
  const ext = extname(ref).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return `data:image/jpeg;base64,${readFileSync(ref).toString('base64')}`;
  return `data:image/png;base64,${(ext === '.png' ? readFileSync(ref) : png(read(ref))).toString('base64')}`;
};

export function body(request: Request): Record<string, unknown> {
  const { prompt, refs = [], aspect = 'auto', resolution = '2K', quality = 'high', format = 'png' } = request;
  if (refs.length > 10) throw new Error(`At most 10 reference images, got ${refs.length}`);
  return {
    model, prompt, n: 1, aspect_ratio: aspect, resolution, quality, output_format: format, response_format: 'b64_json',
    ...(refs.length ? { input_references: refs.map((r) => ({ type: 'image_url', image_url: { url: dataUrl(r) } })) } : {}),
  };
}

export async function generate(request: Request): Promise<Result> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY is not set. Put it in .env at the repo root: OPENROUTER_API_KEY=sk-or-...');
  for (let attempt = 1; ; attempt++) {
    const response = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'ambience-video-generator' },
      body: JSON.stringify(body(request)),
    });
    const text = await response.text();
    // 502 is a failed generation (not billed), 429 a rate limit: both are worth another try
    if ((response.status === 502 || response.status === 429) && attempt < 3) { await new Promise((r) => setTimeout(r, 4000 * attempt)); continue; }
    if (!response.ok) throw new Error(`OpenRouter ${response.status}: ${text.slice(0, 600)}`);
    const json = JSON.parse(text) as { data?: { b64_json?: string; url?: string; media_type?: string }[]; usage?: { cost?: number } };
    const image = json.data?.[0];
    if (!image) throw new Error(`OpenRouter returned no image: ${text.slice(0, 600)}`);
    const bytes = image.b64_json ? Buffer.from(image.b64_json, 'base64') : Buffer.from(await (await fetch(image.url!)).arrayBuffer());
    return { bytes, mediaType: image.media_type ?? 'image/png', cost: json.usage?.cost };
  }
}
