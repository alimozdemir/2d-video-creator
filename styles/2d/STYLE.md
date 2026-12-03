# 2d: flat and natural

Storybook cut-paper look in natural colors: Scandinavian earth pigments (Falu red, ochre, linen, sage, blue-gray), wool and wood under a soft blue-gray dusk. Low color strength, so it is calm to watch for hours. The first saturated colors are kept as the `vivid` filter.

- **Outline:** none. Forms separate by color contrast. `stroke.detail` is for small marks only (seams, page lines, facial features), in `color.ink` or the material's `shade`.
- **Shading:** flat fills only, no gradients. Each form is `base` plus ONE hard-edged `shade` shape on its lower right. Add one `light` shape on the upper left only for forms larger than 20 cm.
- **Shape:** chunky and rounded. Multiply thin parts by `proportions.chunk`. No sharp corners: use at least `radius.s`.
- **People:** `painted` by default: real proportions, modelled faces, soft shading under loose brush strokes (`assets/people/`, `docs/PEOPLE.md`). `storybook` is the older kind: big head (1/5 of standing height), thick limbs, dot eyes, no nose outline.
- **Color:** neighboring forms use different materials. Accents appear on books and small props only.
- **Avoid:** texture, hatching, outlines, more than 3 tones per material.

## Detail level

The reference is `tools/showcase/gamla-stan.png`. A simple silhouette with rich contents:

- **Three scales of detail** in every asset: a clear silhouette, structural parts (frames, planks, cornices), then small marks (seams, frost, goods on shelves). Nothing smaller than 1 cm.
- **Wear and life:** irregular plaster, chipped planks, uneven snow, things people left behind. Always from the seeded RNG.
- **Variation through params:** one asset must give many different results (`seed`, `facade`, `goods`, `coat`).
- **Light sources** are drawn as a `bulb` core plus a `glow` disc, in a `lights` rig group, so fx can flicker them.
- **Scene light is not part of an asset.** Gradients, warm pools and dusk tint belong to the scene.
