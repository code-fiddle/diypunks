import { BACKGROUNDS, getBackground, getPart, PARTS } from "./catalog";
import { nearestColorName } from "./colors";
import { CATEGORIES, type Recipe } from "./types";

export interface Attribute {
  trait_type: string;
  value: string;
}
export interface Metadata {
  attributes: Attribute[];
  name: string;
  description: string;
  image: string;
}

/** Same keys, trait types and order as the tokens minted in 2022. */
export function buildMetadata(recipe: Recipe, imageCid: string, now: Date): Metadata {
  const attributes: Attribute[] = [];
  const bg = getBackground(recipe.background.id);
  attributes.push({
    trait_type: "Background",
    value:
      bg?.id === "background-single-color"
        ? nearestColorName(recipe.background.colors[0] ?? "#000000")
        : (bg?.name ?? ""),
  });
  attributes.push({ trait_type: "Base", value: recipe.base });
  for (const category of CATEGORIES) {
    if (category === "Background" || category === "Base") continue;
    for (const layer of recipe.parts) {
      const part = getPart(layer.id);
      if (part?.category === category) attributes.push({ trait_type: category, value: part.name });
    }
  }
  const name = recipe.name || "diypunk";
  attributes.push({ trait_type: "name", value: name });
  attributes.push({ trait_type: "pixeltype", value: "square" });
  attributes.push({ trait_type: "Mint Date", value: now.toISOString().slice(0, 7) });
  return {
    attributes,
    name,
    description: `This is diypunk ${name}. Everyone should have a tailor-made punk: pick from ${PARTS.length + BACKGROUNDS.length} elements, in any color. Make yours at https://diypunks.xyz`,
    image: `https://gateway.pinata.cloud/ipfs/${imageCid}`,
  };
}
