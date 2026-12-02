# mono: one hue, ink and tone

A single-hue print: ink outlines, flat tones, hatched shadows. The palette is a 13-step ramp generated from `HUE`.

- **Outline:** every outer silhouette gets `stroke.outline` in `color.ink`. Inner lines use `stroke.detail`.
- **Shading:** flat `base` fill. The shaded side is parallel 45° hatch lines, `shading.hatchGap` apart, in the material's `shade` with `stroke.detail`. No gradients.
- **Value carries everything:** neighboring objects must differ by at least 2 ramp steps (wall, panel and floor planes by 1). The lamp, lit windows and paper are the lightest things in a scene.
- **Shape:** slimmer and more precise than the other styles, with small radii.
- **Character:** head about 1/6.5 of standing height, simple line face.
- **Avoid:** any color outside the ramp, large unhatched dark areas, hatch on `ceramic` or `paper`.

## Detail level

Same content as the other styles (see `../2d/STYLE.md`). `assets/finish.ts` applies this style's ink outlines and turns `shade` into hatching. On large assets, line weight and hatch spacing grow up to 3×, so they survive a wide camera. `snow`, `ceramic`, `paper` and `skin` are never hatched, and face shadows get no outline.
