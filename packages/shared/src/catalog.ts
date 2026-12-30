import { BACKGROUNDS } from "./parts/backgrounds";
import { NEW_PARTS } from "./parts/new";
import { ORIGINAL_PARTS } from "./parts/originals";
import type { Art, Background, Base, Category, Part } from "./types";

export const PARTS: readonly Part[] = [...ORIGINAL_PARTS, ...NEW_PARTS];
export { BACKGROUNDS };

const partById = new Map(PARTS.map((p) => [p.id, p]));
const backgroundById = new Map(BACKGROUNDS.map((b) => [b.id, b]));

export const getPart = (id: string): Part | undefined => partById.get(id);
export const getBackground = (id: string): Background | undefined => backgroundById.get(id);

export function artFor(part: Part, base: Base): Art | undefined {
  return "both" in part.art ? part.art.both : part.art[base];
}

/** The parts of one category that the given head can wear. */
export const partsFor = (category: Category, base: Base): Part[] =>
  PARTS.filter((p) => p.category === category && artFor(p, base));
