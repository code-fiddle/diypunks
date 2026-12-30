import { BACKGROUNDS, partsFor } from "./catalog";
import { COLOR_NAMES, type ColorName, SKIN_TONES, type SkinTone, toRgba } from "./colors";
import { DEFAULT_RECIPE, setBackground, setBase, setColor, wear } from "./recipe";
import type { Base, Category, Part, Recipe } from "./types";

/** What a model answers: names from fixed lists, never pixels. */
export interface Suggestion {
  head: Base;
  skin: SkinTone;
  background: ColorName;
  pattern: string;
  eyes: string;
  mouth: string;
  /** Hair, a hat or a hoodie, as "Hat: Crown". */
  top: string;
  topColor: ColorName;
  glasses: string;
  facialHair: string;
  outfit: string;
  accessory: string;
  reason: string;
}

const NONE = "None";
const names = (category: Category): string[] => [
  ...new Set((["Ser", "Mem"] as const).flatMap((b) => partsFor(category, b)).map((p) => p.name)),
];
const TOPS = (["Hair", "Hat", "Hoodie"] as const).flatMap((c) => names(c).map((n) => `${c}: ${n}`));
const choice = (values: string[]) => ({ type: "string", enum: values });

const CHOICES = {
  head: ["Ser", "Mem"],
  skin: Object.keys(SKIN_TONES),
  background: Object.keys(COLOR_NAMES),
  pattern: BACKGROUNDS.map((b) => b.name),
  eyes: names("Eye"),
  mouth: names("Mouth"),
  top: [NONE, ...TOPS],
  topColor: Object.keys(COLOR_NAMES),
  glasses: [NONE, ...names("Eye Accessory")],
  facialHair: [NONE, ...names("Facial Hair")],
  outfit: [NONE, ...names("Outfit")],
  accessory: [NONE, ...names("Accessory")],
} satisfies Record<Exclude<keyof Suggestion, "reason">, string[]>;

/** JSON Schema for the model's answer. `reason` comes first, so the model thinks before it picks. */
export const SUGGESTION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reason", ...Object.keys(CHOICES)],
  properties: {
    reason: { type: "string" },
    ...Object.fromEntries(Object.entries(CHOICES).map(([k, v]) => [k, choice(v)])),
  },
};

export const SUGGESTION_PROMPT = `You dress pixel-art punk avatars. The user describes a person. Pick the parts that show who they are.
Rules:
- "reason" is one short sentence to the user about the most telling pick. Write it in the user's language.
- Prefer a few telling parts. Use "None" for the rest. Most punks need no glasses, facial hair, outfit or accessory.
- "Ser" is the wider head, "Mem" the narrower one with a chin line. Either suits anyone.
- "topColor" colours the hair, hat or hoodie. "background" should contrast with it.
- Choose a skin only if the user hints at one; otherwise vary it. Zombie, Ape, Alien and Robot are for people who ask for them.`;

/** Turns an answer into a punk. Unknown values are skipped, because a model can still be wrong. */
export function recipeFromSuggestion(
  answer: unknown,
  name = "",
): { recipe: Recipe; reason: string } | undefined {
  if (typeof answer !== "object" || answer === null) return;
  const a = answer as Record<string, unknown>;
  const text = (key: keyof Suggestion) => (typeof a[key] === "string" ? (a[key] as string) : "");
  const base: Base = a.head === "Mem" ? "Mem" : "Ser";
  let recipe: Recipe = { ...setBase(DEFAULT_RECIPE, base), name };

  const skin = SKIN_TONES[text("skin") as SkinTone];
  if (skin) recipe = setColor(recipe, "base-base", 1, skin);

  const pattern = BACKGROUNDS.find((b) => b.name === text("pattern"));
  const colour = COLOR_NAMES[text("background") as ColorName];
  if (pattern && pattern.id !== "background-single-color")
    recipe = setBackground(recipe, pattern.id);
  else if (colour) recipe = setBackground(recipe, "background-single-color", [colour]);

  const find = (category: Category, value: string): Part | undefined =>
    partsFor(category, base).find((p) => p.name === value);
  const add = (category: Category, value: string) => {
    const part = find(category, value);
    if (part) recipe = wear(recipe, part.id);
    return part;
  };
  add("Eye", text("eyes"));
  add("Mouth", text("mouth"));
  add("Eye Accessory", text("glasses"));
  add("Facial Hair", text("facialHair"));
  add("Outfit", text("outfit"));
  add("Accessory", text("accessory"));

  const [topCategory, topName] = text("top").split(": ");
  if (topCategory === "Hair" || topCategory === "Hat" || topCategory === "Hoodie") {
    const part = add(topCategory, topName ?? "");
    const topColor = COLOR_NAMES[text("topColor") as ColorName];
    if (part && topColor) recipe = setColor(recipe, part.id, mainSlot(part), topColor);
  }
  return { recipe, reason: text("reason").slice(0, 240) };
}

/** The slot that covers most of a part, leaving out the dark outline of hats and hoodies. */
export function mainSlot(part: Part): number {
  const art = "both" in part.art ? part.art.both : (part.art.Ser ?? part.art.Mem);
  const count = part.colors.map(() => 0);
  for (const ch of art?.rows.join("") ?? "")
    if (ch !== ".") count[Number(ch)] = (count[Number(ch)] ?? 0) + 1;
  const [r, g, b] = toRgba(part.colors[0] ?? "#000000");
  const outlined = part.category === "Hat" || part.category === "Hoodie";
  if (outlined && part.colors.length > 1 && 0.3 * r + 0.6 * g + 0.1 * b < 80) count[0] = 0;
  return count.indexOf(Math.max(...count));
}

const WORDS: [RegExp, Partial<Suggestion>][] = [
  [
    /\b(king|queen|royal|boss|ceo|founder)\b/i,
    { top: "Hat: Crown", topColor: "Gold", background: "Purple" },
  ],
  [
    /\b(wizard|magic|fantasy|dungeons?)\b/i,
    { top: "Hat: Wizard", topColor: "Purple", facialHair: "Wizard Beard", pattern: "Night Sky" },
  ],
  [
    /\b(develop\w*|engineer|programmer|coder|coding|hacker|nerd|software)\b/i,
    { glasses: "Nerd Glasses", top: "Hoodie: Regular", topColor: "Midnight", background: "Lime" },
  ],
  [/\b(music|musician|dj|producer|podcast)\b/i, { accessory: "Headphones", background: "Magenta" }],
  [
    /\b(ski|skiing|snowboard\w*|winter|snow)\b/i,
    {
      glasses: "Ski Goggles",
      top: "Hat: Beanie",
      topColor: "Red",
      outfit: "Puffer",
      background: "Sky",
    },
  ],
  [/\b(space|astronaut|mars|rocket)\b/i, { outfit: "Space Suit", pattern: "Night Sky" }],
  [
    /\b(pirate|sailor|sea|captain)\b/i,
    { glasses: "Eyepatch", accessory: "Parrot", outfit: "Bandana", background: "Teal" },
  ],
  [
    /\b(cowboy|cowgirl|western|horse|ranch)\b/i,
    { top: "Hat: Cowboy", topColor: "Brown", outfit: "Bandana", background: "Sand" },
  ],
  [
    /\b(artist|painter|designer|illustrator)\b/i,
    { top: "Hat: Artist", topColor: "Red", background: "Sand" },
  ],
  [
    /\b(party|birthday|celebrat\w*)\b/i,
    { top: "Hat: Party", topColor: "Pink", mouth: "Grin", background: "Yellow" },
  ],
  [
    /\b(lawyer|banker|business|manager|suit)\b/i,
    { outfit: "Suit", top: "Hair: Sidepart", topColor: "Brown" },
  ],
  [/\b(punk|rebel|rock)\b/i, { top: "Hair: Mohawk", topColor: "Magenta", accessory: "Nose Ring" }],
  [/\b(cyber\w*|futur\w*|neon)\b/i, { glasses: "Visor", background: "Midnight" }],
  [/\b(angel|saint|kind|calm)\b/i, { top: "Hat: Halo", topColor: "Gold", eyes: "Happy" }],
  [
    /\b(love|romantic|romance)\b/i,
    { glasses: "Heart Glasses", accessory: "Rose", background: "Pink" },
  ],
  [/\b(happy|cheerful|funny|smil\w*)\b/i, { eyes: "Happy", mouth: "Grin" }],
  [/\b(tired|sleepy|night owl|lazy)\b/i, { eyes: "Sleepy" }],
  [/\b(angry|grumpy|serious)\b/i, { eyes: "Angry", mouth: "Frown" }],
  [/\b(beard|bearded)\b/i, { facialHair: "Beard" }],
  [/\b(laser|bitcoin|degen|crypto)\b/i, { eyes: "Laser" }],
  [/\b(alien|ufo)\b/i, { skin: "Alien" }],
  [/\b(zombie|undead)\b/i, { skin: "Zombie" }],
  [/\b(ape|monkey)\b/i, { skin: "Ape" }],
  [/\b(robot|android|bot)\b/i, { skin: "Robot" }],
];

/** Plain word matching for browsers without a model. It says so in its reason. */
export function matchWords(description: string, random: () => number = Math.random): Suggestion {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
  const out: Suggestion = {
    head: pick(["Ser", "Mem"] as const),
    skin: pick(["Dark", "Brown", "Light", "Pale"] as const),
    background: pick(["Steel", "Teal", "Sky", "Sand", "Gold", "Pink"] as const),
    pattern: "Single Color",
    eyes: "Regular",
    mouth: pick(["Regular", "Smile"]),
    top: pick(["Hair: Short", "Hair: Full", "Hair: Curls", "Hair: Bob", "Hair: Messy Hair"]),
    topColor: pick(["Brown", "Black", "Orange", "Gold"] as const),
    glasses: NONE,
    facialHair: NONE,
    outfit: NONE,
    accessory: NONE,
    reason: "",
  };
  const hits: string[] = [];
  const set = new Set<string>();
  for (const [pattern, parts] of WORDS) {
    const word = description.match(pattern)?.[0];
    if (!word) continue;
    hits.push(word.toLowerCase());
    // The first word to claim a slot keeps it.
    for (const [key, value] of Object.entries(parts))
      if (!set.has(key)) {
        set.add(key);
        Object.assign(out, { [key]: value });
      }
  }
  for (const name of Object.keys(COLOR_NAMES) as ColorName[])
    if (!set.has("background") && new RegExp(`\\b${name}\\b`, "i").test(description)) {
      set.add("background");
      hits.push(name.toLowerCase());
      out.background = name;
    }
  if (out.facialHair === "Beard") out.head = "Ser"; // only drawn for that head
  if (out.top === "Hair: Sidepart") out.head = "Ser";
  out.reason = hits.length
    ? `Matched on: ${hits.join(", ")}.`
    : "No word in there matched a part, so this one is a guess.";
  return out;
}
