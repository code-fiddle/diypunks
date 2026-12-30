/** Head shape. The names are the ones already minted in the collection's metadata. */
export type Base = "Ser" | "Mem";

export const SIZE = 24;

/** Trait types, in the order they appear in the metadata. */
export const CATEGORIES = [
  "Background",
  "Base",
  "Eye",
  "Nose",
  "Mouth",
  "Eye Accessory",
  "Hair",
  "Hat",
  "Hoodie",
  "Facial Hair",
  "Outfit",
  "Accessory",
  "Tattoo",
] as const;
export type Category = (typeof CATEGORIES)[number];

/** A drawing: one character per pixel, "." is empty, a digit is an index into the colours. */
export interface Art {
  x: number;
  y: number;
  rows: string[];
}

export interface Part {
  id: string;
  category: Category;
  name: string;
  /** Higher layers are drawn later. */
  layer: number;
  /** Default colour per slot. */
  colors: string[];
  /** One drawing for both heads, or one per head. A head without a drawing cannot wear the part. */
  art: { both: Art } | { Ser?: Art; Mem?: Art };
  /** Not in the 2022 generator. */
  isNew?: true;
}

/** Backgrounds are formulas, so the app can continue them past the 24 by 24 frame. */
export interface Background {
  id: string;
  name: string;
  colors: string[];
  isNew?: true;
  at: (x: number, y: number) => number;
}

export interface Layer {
  id: string;
  colors: string[];
}

/** Everything needed to draw one punk. */
export interface Recipe {
  name: string;
  base: Base;
  background: Layer;
  /** The base head first, then any other parts. At most one per category, except accessories. */
  parts: Layer[];
}
