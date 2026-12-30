import { artFor, BACKGROUNDS, getBackground, getPart, partsFor } from "./catalog";
import { isHex, SKIN_TONES } from "./colors";
import type { Base, Category, Layer, Recipe } from "./types";

export const MAX_ACCESSORIES = 4;
export const MAX_NAME = 32;

const layerOf = (id: string): Layer => ({ id, colors: [...(getPart(id)?.colors ?? [])] });

export const DEFAULT_RECIPE: Recipe = {
  name: "",
  base: "Ser",
  background: { id: "background-single-color", colors: ["#638596"] },
  parts: ["base-base", "eye-regular", "nose-regular", "mouth-regular"].map(layerOf),
};

export const layersIn = (recipe: Recipe, category: Category): Layer[] =>
  recipe.parts.filter((l) => getPart(l.id)?.category === category);

/** Puts a part on. It replaces the part of its category; accessories stack. */
export function wear(recipe: Recipe, id: string, colors?: string[]): Recipe {
  const part = getPart(id);
  if (!part || !artFor(part, recipe.base)) return recipe;
  const layer = { id, colors: colors ?? [...part.colors] };
  if (part.category === "Accessory") {
    const others = recipe.parts.filter((l) => l.id !== id);
    const worn = others.filter((l) => getPart(l.id)?.category === "Accessory");
    const dropped = worn.length >= MAX_ACCESSORIES ? worn[0] : undefined;
    return { ...recipe, parts: [...others.filter((l) => l !== dropped), layer] };
  }
  return {
    ...recipe,
    parts: [...recipe.parts.filter((l) => getPart(l.id)?.category !== part.category), layer],
  };
}

/** The head itself cannot be taken off. */
export const takeOff = (recipe: Recipe, id: string): Recipe =>
  id === "base-base" ? recipe : { ...recipe, parts: recipe.parts.filter((l) => l.id !== id) };

export const setBackground = (recipe: Recipe, id: string, colors?: string[]): Recipe => {
  const bg = getBackground(id);
  return bg ? { ...recipe, background: { id, colors: colors ?? [...bg.colors] } } : recipe;
};

export function setColor(recipe: Recipe, id: string, slot: number, hex: string): Recipe {
  const paint = (l: Layer): Layer =>
    l.id === id ? { ...l, colors: l.colors.map((c, i) => (i === slot ? hex : c)) } : l;
  return { ...recipe, background: paint(recipe.background), parts: recipe.parts.map(paint) };
}

/** Parts that the other head cannot wear are taken off. */
export const setBase = (recipe: Recipe, base: Base): Recipe => ({
  ...recipe,
  base,
  parts: recipe.parts.filter((l) => {
    const part = getPart(l.id);
    return part && artFor(part, base);
  }),
});

export function randomRecipe(random: () => number = Math.random): Recipe {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
  const base: Base = random() < 0.5 ? "Ser" : "Mem";
  let recipe: Recipe = { ...setBase(DEFAULT_RECIPE, base), name: "" };
  recipe = setColor(recipe, "base-base", 1, pick(Object.values(SKIN_TONES)));
  recipe = setBackground(recipe, pick(BACKGROUNDS).id);
  const maybe = (category: Category, chance: number) => {
    if (random() < chance) recipe = wear(recipe, pick(partsFor(category, base)).id);
  };
  maybe("Eye", 1);
  maybe("Mouth", 1);
  // One thing on the head at a time reads better than all three.
  const top = random();
  if (top < 0.5) maybe("Hair", 1);
  else if (top < 0.85) maybe("Hat", 1);
  else maybe("Hoodie", 1);
  maybe("Eye Accessory", 0.4);
  maybe("Facial Hair", 0.2);
  maybe("Outfit", 0.35);
  maybe("Accessory", 0.45);
  maybe("Tattoo", 0.1);
  return recipe;
}

const parseLayer = (
  value: unknown,
  slots: (id: string) => number | undefined,
): Layer | undefined => {
  if (typeof value !== "object" || value === null) return;
  const { id, colors } = value as Record<string, unknown>;
  if (typeof id !== "string" || !Array.isArray(colors)) return;
  if (colors.length !== slots(id) || !colors.every(isHex)) return;
  return { id, colors: [...colors] };
};

/** Checks untrusted input (a shared link, an API request). Returns undefined if it is not valid. */
export function parseRecipe(input: unknown): Recipe | undefined {
  if (typeof input !== "object" || input === null) return;
  const r = input as Record<string, unknown>;
  if (r.base !== "Ser" && r.base !== "Mem") return;
  const base = r.base;
  if (typeof r.name !== "string" || r.name.length > MAX_NAME) return;
  const background = parseLayer(r.background, (id) => getBackground(id)?.colors.length);
  if (!background || !Array.isArray(r.parts) || r.parts.length > 20) return;
  const parts: Layer[] = [];
  const seen = new Map<string, number>();
  for (const value of r.parts) {
    const l = parseLayer(value, (id) => getPart(id)?.colors.length);
    const part = l && getPart(l.id);
    if (!l || !part || !artFor(part, base) || parts.some((p) => p.id === l.id)) return;
    const count = (seen.get(part.category) ?? 0) + 1;
    if (count > (part.category === "Accessory" ? MAX_ACCESSORIES : 1)) return;
    seen.set(part.category, count);
    parts.push(l);
  }
  if (!seen.has("Base")) return;
  // oxlint-disable-next-line no-control-regex
  return { name: r.name.replace(/[\u0000-\u001f\u007f]/g, "").trim(), base, background, parts };
}

export function encodeRecipe(recipe: Recipe): string {
  const bytes = new TextEncoder().encode(JSON.stringify(recipe));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function decodeRecipe(text: string): Recipe | undefined {
  try {
    const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
    return parseRecipe(
      JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))),
    );
  } catch {
    return undefined;
  }
}
