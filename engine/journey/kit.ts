/** The painted art of a journey: big pages with many cut-outs, kept as one texture array so a whole landscape is one draw call. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType, ClampToEdgeWrapping } from 'three';

export interface Sprite { page: number; x: number; y: number; w: number; h: number; /** Painted pixels per metre. */ ppm: number; group: string; /** Rows of snow under the foot. */ foot: number; /** Which part of the height is worth showing, from the top: a station is cut at the foot of its walls. */ base?: number }
export interface Kit { worldPages: number; world: Record<string, Sprite>; peoplePages?: number; people?: Record<string, unknown> }

export async function picture(url: string): Promise<ImageBitmap> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return createImageBitmap(await answer.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/** Pages of the same size as layers of one texture, premultiplied, so that small mip levels keep clean edges. */
export async function pages(urls: string[], anisotropy: number, written: OffscreenCanvas[] = []): Promise<DataArrayTexture> {
  const maps: (ImageBitmap | OffscreenCanvas)[] = [...await Promise.all(urls.map(picture)), ...written], { width, height } = maps[0];
  const data = new Uint8Array(width * height * 4 * maps.length);
  maps.forEach((map, k) => {
    const canvas = new OffscreenCanvas(width, height), c = canvas.getContext('2d', { willReadFrequently: true })!;
    c.drawImage(map, 0, 0);
    if ('close' in map) map.close();
    const from = c.getImageData(0, 0, width, height).data, at = k * width * height * 4;
    for (let i = 0; i < from.length; i += 4) {
      const a = from[i + 3];
      if (!a) continue;
      data[at + i] = (from[i] * a + 127) / 255; data[at + i + 1] = (from[i + 1] * a + 127) / 255; data[at + i + 2] = (from[i + 2] * a + 127) / 255; data[at + i + 3] = a;
    }
  });
  const texture = new DataArrayTexture(data, width, height, maps.length);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  // the copy in memory is not needed once the graphics card has it
  texture.onUpdate = () => { (texture.image as { data: unknown }).data = null; };
  return texture;
}
