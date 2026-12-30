import { artFor, getBackground, getPart } from "./catalog";
import { toRgba } from "./colors";
import { CATEGORIES, SIZE, type Recipe } from "./types";

/** RGBA bytes of the 24 by 24 punk. Pass `background: false` for a transparent one. */
export function renderPixels(
  recipe: Recipe,
  options: { background?: boolean } = {},
): Uint8ClampedArray {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4);
  const paint = (x: number, y: number, hex: string) => {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const [r, g, b, a] = toRgba(hex);
    const i = (y * SIZE + x) * 4;
    const alpha = a / 255;
    const under = (px[i + 3] ?? 0) / 255;
    const out = alpha + under * (1 - alpha);
    if (out === 0) return;
    const mix = (top: number, bottom: number) => (top * alpha + bottom * under * (1 - alpha)) / out;
    px[i] = mix(r, px[i] ?? 0);
    px[i + 1] = mix(g, px[i + 1] ?? 0);
    px[i + 2] = mix(b, px[i + 2] ?? 0);
    px[i + 3] = out * 255;
  };

  if (options.background !== false) {
    const bg = getBackground(recipe.background.id);
    if (bg)
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          const c = bg.at(x, y);
          paint(x, y, recipe.background.colors[c] ?? bg.colors[c] ?? "#000000");
        }
  }

  const layers = recipe.parts
    .flatMap((layer) => {
      const part = getPart(layer.id);
      const art = part && artFor(part, recipe.base);
      return part && art ? [{ layer, part, art }] : [];
    })
    .toSorted(
      (a, b) =>
        a.part.layer - b.part.layer ||
        CATEGORIES.indexOf(a.part.category) - CATEGORIES.indexOf(b.part.category),
    );

  for (const { layer, part, art } of layers)
    art.rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const slot = row[dx];
        if (slot === undefined || slot === ".") continue;
        const c = Number(slot);
        paint(art.x + dx, art.y + dy, layer.colors[c] ?? part.colors[c] ?? "#000000");
      }
    });
  return px;
}
