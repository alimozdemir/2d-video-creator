import type { SceneConfig } from '../../../engine/types.ts';

/** A reader by the window of a small bookshop on a rainy night. 60 s loop. */
export const scene: SceneConfig = {
  name: 'rainy-bookshop',
  style: '2d',
  type: 'interior',
  loopSeconds: 60,
  size: { width: 1920, height: 1080 },
  camera: { width: 490, drift: { x: 5, y: 1.5, cyclesX: 1, cyclesY: 2 } },
  layers: [
    { id: 'city', z: -900 },
    { id: 'street', z: -450 },
    { id: 'rain', z: -200 },
    { id: 'room', z: 0 },
    { id: 'reader', z: 60 },
    { id: 'foreground', z: 170 },
    { id: 'air', z: 0 },
  ],
  placements: [
    { asset: 'architecture/skyline', params: { width: 520, height: 240, seed: 3, density: 0.35 }, layer: 'city', x: 0, y: 84 },
    { asset: 'architecture/skyline', params: { width: 760, height: 190, seed: 21, sky: false, density: 0.5 }, layer: 'street', x: 10, y: 96, scale: 0.68 },

    { asset: 'architecture/wall', params: { width: 540, height: 240, opening: { x: -22, y: 84, w: 190, h: 126 }, pictures: [[124, 190]], seed: 2 }, layer: 'room', x: 0, y: 46 },
    { asset: 'architecture/window', params: { width: 190, height: 126, panes: 4 }, layer: 'room', x: -22, y: 118, motions: [{ part: 'flame', kind: 'flicker', seed: 5, strength: 0.16 }, { part: 'flame', kind: 'breathe', amount: 0.14, cycles: 34 }] },
    { asset: 'architecture/floor', params: { width: 540, depth: 60, rugX: 34, rugWidth: 260, seed: 2 }, layer: 'room', x: 0, y: -10 },
    { asset: 'furniture/bookshelf', params: { ladder: true, seed: 4, height: 212 }, layer: 'room', x: -190, y: 42 },
    { asset: 'furniture/bookshelf', params: { seed: 9, height: 212 }, layer: 'room', x: 208, y: 42 },

    { asset: 'nature/plant', params: { seed: 2 }, layer: 'reader', x: -98, y: 36, motions: [{ part: 'foliage', kind: 'sway', degrees: 0.9, cycles: 7 }] },
    { asset: 'furniture/lamp', params: { height: 166 }, layer: 'reader', x: 124, y: 36, motions: [{ part: 'bulb', kind: 'flicker', seed: 11, strength: 0.07 }, { part: 'shade', kind: 'flicker', seed: 11, strength: 0.07 }] },
    { asset: 'furniture/chair', params: { fabric: 2, part: 'back' }, layer: 'reader', x: 72, y: 18, flip: true },
    {
      id: 'reader', asset: 'characters/reader', layer: 'reader', x: 72, y: 18, flip: true,
      motions: [
        { part: 'torso', kind: 'breathe', amount: 0.014, cycles: 14 },
        { part: 'head', kind: 'sway', degrees: 1.6, cycles: 5 },
        { part: 'head', kind: 'gesture', degrees: -3, at: [11.6, 29.6, 47.6], duration: 3.2 },
        { part: 'book', kind: 'sway', degrees: 0.5, cycles: 14, phase: 0.2 },
        { part: 'page', kind: 'pageTurn', at: [12, 30, 48], duration: 1.8 },
        { part: 'armL', kind: 'sway', degrees: 0.5, cycles: 14, phase: 0.2 },
        { part: 'armR', kind: 'gesture', degrees: 3, at: [11.7, 29.7, 47.7], duration: 2 },
      ],
    },
    { asset: 'furniture/chair', params: { fabric: 2, part: 'front' }, layer: 'reader', x: 72, y: 18, flip: true },
    { asset: 'furniture/table', layer: 'reader', x: -28, y: 14 },
    { asset: 'props/cup', layer: 'reader', x: -32, y: 67.8 },

    { asset: 'nature/plant', params: { seed: 6, size: 130, stand: false }, layer: 'foreground', x: -236, y: -52, tint: { color: 'color.skyTop', amount: 0.72 }, motions: [{ part: 'foliage', kind: 'sway', degrees: 0.8, cycles: 5, phase: 0.4 }] },
    { asset: 'furniture/table', params: { width: 90, doily: false }, layer: 'foreground', x: 246, y: -34, scale: 1.3, tint: { color: 'color.skyTop', amount: 0.72 } },
  ],
  fx: [
    { type: 'fog', layer: 'city', x: 0, y: 160, width: 520, height: 150, cycles: 1, opacity: 0.35 },
    { type: 'rain', layer: 'rain', x: -22, y: 190, width: 250, height: 170, count: 300, speed: 62, slant: 0.1, opacity: 1, seed: 1 },
    { type: 'glassDrops', layer: 'room', z: -1, x: -22, y: 193, width: 200, height: 134, beads: 230, runners: 16, opacity: 0.85, seed: 2 },

    // evening in the room, the lamp keeps its corner warm
    { type: 'grade', layer: 'room', x: 118, y: 150, width: 1000, height: 700, radius: 380, opacity: 0.75 },
    { type: 'light', layer: 'room', x: 122, y: 160, width: 320, height: 250, opacity: 0.55, flicker: { seed: 11, strength: 0.1 } },
    { type: 'light', layer: 'room', x: 62, y: 24, width: 390, height: 70, opacity: 0.5, flicker: { seed: 11, strength: 0.1 } },
    { type: 'light', layer: 'room', x: -78, y: 146, width: 70, height: 60, opacity: 0.4, flicker: { seed: 5, strength: 0.16 } },
    { type: 'steam', layer: 'reader', x: -32, y: 76.5, width: 18, height: 32, cycles: 9, opacity: 0.7 },
    { type: 'light', layer: 'reader', x: 106, y: 136, width: 250, height: 210, opacity: 0.28, flicker: { seed: 11, strength: 0.1 } },

    { type: 'dust', layer: 'air', x: 90, y: 130, width: 300, height: 220, count: 70, opacity: 0.6, seed: 3 },
    { type: 'vignette', layer: 'air', x: 0, y: 138, width: 510, height: 300, radius: 0.42, opacity: 0.6 },
  ],
};
