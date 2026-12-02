# mat: matte and soft

Clay and felt under a dim lamp. Low saturation, low contrast, no shine.

- **Outline:** none. `stroke.detail` is thin and always in the material's own `shade`, never in `ink`.
- **Shading:** linear gradients inside one material, `light` → `base` → `shade`, running upper left to lower right. At most one gradient per form. No highlights and no specular spots.
- **Contact shadows:** an ellipse or rounded shape in `color.ink` at `opacity.shadow` where forms touch.
- **Shape:** soft and full, with large radii (`radius.m` or `radius.l`).
- **Character:** head 1/6 of standing height, closed or lowered eyes, minimal face.
- **Avoid:** hard shade edges, pure saturated color, hatching, blur filters (raster cost).

## Detail level

Same content as the other styles (see `../2d/STYLE.md`). `assets/finish.ts` applies this style's gradients: `base` runs from `light`, `shade` fades in from `base`. Forms under 5 cm stay flat.
