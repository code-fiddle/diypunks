import {
  decodeRecipe,
  encodeRecipe,
  parseRecipe,
  randomRecipe,
  type Recipe,
} from "@diypunks/shared";
import { signal } from "@preact/signals-react";

const KEY = "diypunks.recipe";
const HISTORY = 100;

/** A shared link wins, then the last punk made here. A first visit starts with a random one. */
function initial(): Recipe {
  const shared = decodeRecipe(new URLSearchParams(location.hash.slice(1)).get("punk") ?? "");
  if (shared) return shared;
  try {
    return parseRecipe(JSON.parse(localStorage.getItem(KEY) ?? "null")) ?? randomRecipe();
  } catch {
    return randomRecipe();
  }
}

export const recipe = signal<Recipe>(initial());
export const past = signal<Recipe[]>([]);

function save(next: Recipe) {
  recipe.value = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private windows can refuse storage. The punk then lives as long as the tab.
  }
}

let lastTag = "";
let lastTime = 0;

/** `tag` joins quick successive changes of one control, such as a colour drag, into one undo step. */
export function change(next: Recipe, tag = "") {
  if (next === recipe.value) return;
  const now = Date.now();
  if (!tag || tag !== lastTag || now - lastTime > 1000)
    past.value = [...past.value.slice(-HISTORY + 1), recipe.value];
  [lastTag, lastTime] = [tag, now];
  save(next);
}

export function undo() {
  const last = past.value.at(-1);
  if (!last) return;
  past.value = past.value.slice(0, -1);
  lastTag = "";
  save(last);
}

export const shareUrl = (r: Recipe): string => `${location.origin}/#punk=${encodeRecipe(r)}`;
