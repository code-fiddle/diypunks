import { inflateSync } from "node:zlib";
import { expect, test } from "vite-plus/test";
import {
  artFor,
  BACKGROUNDS,
  buildMetadata,
  decodeRecipe,
  DEFAULT_RECIPE,
  encodeRecipe,
  layersIn,
  matchWords,
  MAX_ACCESSORIES,
  nearestColorName,
  parseRecipe,
  PARTS,
  randomRecipe,
  recipeFromSuggestion,
  type Recipe,
  renderPixels,
  renderPng,
  setBase,
  setColor,
  SIZE,
  SUGGESTION_SCHEMA,
  wear,
} from "./index";

const pixel = (recipe: Recipe, x: number, y: number) =>
  Array.from(renderPixels(recipe).subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4));

test("every drawing stays inside the frame and uses only its own colours", () => {
  for (const part of PARTS)
    for (const base of ["Ser", "Mem"] as const) {
      const art = artFor(part, base);
      if (!art) continue;
      expect(art.y + art.rows.length, part.id).toBeLessThanOrEqual(SIZE);
      for (const row of art.rows) {
        expect(art.x + row.length, part.id).toBeLessThanOrEqual(SIZE);
        expect(row, part.id).toMatch(/^[.0-9]*$/);
        for (const ch of row)
          if (ch !== ".") expect(Number(ch), part.id).toBeLessThan(part.colors.length);
      }
    }
});

test("part ids are unique and all original parts are there", () => {
  expect(new Set(PARTS.map((p) => p.id)).size).toBe(PARTS.length);
  // 46 drawings in the generator, nine of them a Ser and Mem pair of the same trait
  expect(PARTS.filter((p) => !p.isNew)).toHaveLength(37);
});

test("draws the head over the background and the mouth over the head", () => {
  expect(pixel(DEFAULT_RECIPE, 0, 0)).toEqual([0x63, 0x85, 0x96, 255]);
  expect(pixel(DEFAULT_RECIPE, 12, 8)).toEqual([0xae, 0x8b, 0x61, 255]);
  expect(pixel(DEFAULT_RECIPE, 12, 18)).toEqual([0, 0, 0, 255]);
});

test("a translucent colour lets the layer below through", () => {
  const nerd = wear(DEFAULT_RECIPE, "eye-accessory-nerd-glasses");
  const [r = 0] = pixel(nerd, 11, 11);
  expect(r).toBeGreaterThan(0xae);
  expect(r).toBeLessThan(255);
});

test("the PNG is 600 by 600 and decodes to the same pixels", async () => {
  const png = await renderPng(DEFAULT_RECIPE);
  const view = new DataView(png.buffer);
  expect([view.getUint32(16), view.getUint32(20)]).toEqual([600, 600]);
  const length = view.getUint32(33);
  const raw = inflateSync(png.slice(41, 41 + length));
  const at = (x: number, y: number) => [
    ...raw.subarray(y * 2401 + 1 + x * 4, y * 2401 + 5 + x * 4),
  ];
  expect(raw).toHaveLength(2401 * 600);
  expect(at(12 * 25 + 24, 8 * 25)).toEqual(pixel(DEFAULT_RECIPE, 12, 8));
  expect(at(599, 599)).toEqual(pixel(DEFAULT_RECIPE, 23, 23));
});

test("a part replaces its own category and accessories stack up to the limit", () => {
  let r = wear(DEFAULT_RECIPE, "hat-cap");
  r = wear(r, "hat-crown");
  expect(layersIn(r, "Hat").map((l) => l.id)).toEqual(["hat-crown"]);
  for (const p of PARTS.filter((x) => x.category === "Accessory")) r = wear(r, p.id);
  expect(layersIn(r, "Accessory").length).toBe(MAX_ACCESSORIES);
});

test("changing the head takes off what it cannot wear", () => {
  const bearded = wear(DEFAULT_RECIPE, "facial-hair-beard");
  expect(layersIn(setBase(bearded, "Mem"), "Facial Hair")).toEqual([]);
  expect(wear(setBase(DEFAULT_RECIPE, "Mem"), "facial-hair-beard").parts).toHaveLength(4);
});

test("random punks are valid and survive a link", () => {
  for (let i = 0; i < 200; i++) {
    const r = randomRecipe();
    expect(parseRecipe(r)).toEqual(r);
    expect(decodeRecipe(encodeRecipe(r))).toEqual(r);
  }
});

test("rejects recipes that did not come from the creator", () => {
  const ok = DEFAULT_RECIPE;
  for (const bad of [
    null,
    "x",
    { ...ok, base: "Other" },
    { ...ok, name: "x".repeat(33) },
    { ...ok, parts: [] },
    { ...ok, parts: [...ok.parts, { id: "nope", colors: [] }] },
    { ...ok, parts: [...ok.parts, ok.parts[0]] },
    { ...ok, parts: [...ok.parts, { id: "mouth-grin", colors: ["#000000", "#ffffff"] }] },
    { ...ok, background: { id: "background-single-color", colors: ["red"] } },
  ])
    expect(parseRecipe(bad)).toBeUndefined();
  expect(decodeRecipe("%%%")).toBeUndefined();
});

test("metadata keeps the shape of the tokens minted in 2022", () => {
  let r = wear({ ...DEFAULT_RECIPE, name: "#1" }, "eye-accessory-3d-glasses");
  r = setColor(r, "background-single-color", 0, "#7b3fc4");
  const m = buildMetadata(r, "QmImage", new Date("2022-03-30T12:00:00Z"));
  expect(Object.keys(m)).toEqual(["attributes", "name", "description", "image"]);
  expect(m.attributes.map((a) => [a.trait_type, a.value])).toEqual([
    ["Background", "Purple"],
    ["Base", "Ser"],
    ["Eye", "Regular"],
    ["Nose", "Regular"],
    ["Mouth", "Regular"],
    ["Eye Accessory", "3d Glasses"],
    ["name", "#1"],
    ["pixeltype", "square"],
    ["Mint Date", "2022-03"],
  ]);
  expect(m.image).toBe("https://gateway.pinata.cloud/ipfs/QmImage");
});

test("a model answer becomes a valid punk, and wrong values are skipped", () => {
  const out = recipeFromSuggestion({
    reason: "A crown for the boss.",
    head: "Mem",
    skin: "Light",
    background: "Purple",
    pattern: "Single Color",
    eyes: "Happy",
    mouth: "Nonsense",
    top: "Hat: Crown",
    topColor: "Silver",
    glasses: "None",
    facialHair: "Beard", // not drawn for this head
    outfit: "Suit",
    accessory: "Rose",
  });
  const r = out?.recipe as Recipe;
  expect(parseRecipe(r)).toEqual(r);
  expect(r.parts.map((p) => p.id)).toEqual([
    "base-base",
    "nose-regular",
    "mouth-regular",
    "eye-happy",
    "outfit-suit",
    "accessory-rose",
    "hat-crown",
  ]);
  expect(r.parts.at(-1)?.colors[1]).toBe("#d3d6db");
  expect(recipeFromSuggestion("nope")).toBeUndefined();
});

test("word matching only answers with values the schema allows", () => {
  const allowed = SUGGESTION_SCHEMA.properties as Record<string, { enum?: string[] }>;
  for (const text of [
    "",
    "a wizard who codes",
    "king",
    "ski",
    "space pirate cowboy",
    "artist",
    "party",
    "lawyer",
    "punk",
    "cyber",
    "angel",
    "love",
    "bearded dj",
    "alien zombie ape robot",
  ]) {
    const s = matchWords(text);
    for (const [key, value] of Object.entries(s))
      if (key !== "reason") expect(allowed[key]?.enum, `${text}: ${key}`).toContain(value);
    const recipe = recipeFromSuggestion(s)?.recipe;
    expect(parseRecipe(recipe)).toEqual(recipe);
  }
  expect(matchWords("I am a pirate").reason).toContain("pirate");
});

test("names colours and offers backgrounds", () => {
  expect(nearestColorName("#010101")).toBe("Black");
  expect(nearestColorName("#1c2550")).toBe("Midnight");
  expect(BACKGROUNDS[0]?.id).toBe("background-single-color");
});
