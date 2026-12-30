import {
  BACKGROUNDS,
  type Base,
  type Category,
  COLOR_NAMES,
  getBackground,
  getPart,
  type Layer,
  layersIn,
  partsFor,
  type Recipe,
  setBackground,
  setBase,
  setColor,
  SKIN_TONES,
  takeOff,
  wear,
} from "@diypunks/shared";
import {
  ColorPicker,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useSignalState,
} from "@cascivo/react";
import { useSignals } from "@preact/signals-react/runtime";
import { Sprite } from "./pixels";
import { change, recipe } from "./store";

const TABS: [Category, string][] = [
  ["Base", "Head"],
  ["Eye", "Eyes"],
  ["Mouth", "Mouth"],
  ["Hair", "Hair"],
  ["Hat", "Hats"],
  ["Hoodie", "Hoodie"],
  ["Eye Accessory", "Glasses"],
  ["Facial Hair", "Beard"],
  ["Outfit", "Outfit"],
  ["Accessory", "Extras"],
  ["Tattoo", "Tattoo"],
  ["Background", "Background"],
];

/** Eyes and a mouth can be swapped, not removed. */
const KEEP: Category[] = ["Base", "Eye", "Mouth", "Background"];

interface Choice {
  id: string;
  name: string;
  on: boolean;
  preview: Recipe;
  next: Recipe;
}

function choices(r: Recipe, category: Category): Choice[] {
  if (category === "Base")
    return (["Ser", "Mem"] as Base[]).map((base) => {
      const next = setBase(r, base);
      return { id: base, name: base, on: r.base === base, preview: next, next };
    });
  if (category === "Background")
    return BACKGROUNDS.map((b) => {
      const on = r.background.id === b.id;
      const next = on ? r : setBackground(r, b.id);
      return { id: b.id, name: b.name, on, preview: next, next };
    });
  const worn = new Set(layersIn(r, category).map((l) => l.id));
  const list = partsFor(category, r.base).map((p): Choice => {
    const on = worn.has(p.id);
    const preview = on ? r : wear(r, p.id);
    // A second press takes the part off.
    const next = on && !KEEP.includes(category) ? takeOff(r, p.id) : preview;
    return { id: p.id, name: p.name, on, preview, next };
  });
  if (KEEP.includes(category)) return list;
  const none = [...worn].reduce(takeOff, r);
  return [{ id: "none", name: "None", on: worn.size === 0, preview: none, next: none }, ...list];
}

function Colors({ layer, category }: { layer: Layer; category: Category }) {
  const [open, setOpen] = useSignalState<number | undefined>(undefined);
  const name =
    category === "Base" ? "Head" : ((getPart(layer.id) ?? getBackground(layer.id))?.name ?? "");
  const slotName = (i: number) =>
    category === "Base" ? (i ? "Skin" : "Outline") : `Color ${i + 1}`;
  const slot = open.value;
  const current = slot === undefined ? undefined : layer.colors[slot];
  return (
    <div class="colors">
      <h2>{name}</h2>
      <div class="swatches">
        {layer.colors.map((c, i) => (
          <button
            key={slotName(i)}
            type="button"
            class="swatch"
            style={{ "--swatch": c }}
            aria-expanded={slot === i}
            aria-label={`${name}, ${slotName(i)}: ${c}`}
            onClick={() => setOpen(slot === i ? undefined : i)}
          />
        ))}
      </div>
      {slot !== undefined && current !== undefined && (
        <ColorPicker
          label={slotName(slot)}
          value={current.slice(0, 7)}
          alpha={false}
          presets={Object.values(category === "Base" && slot === 1 ? SKIN_TONES : COLOR_NAMES)}
          onValueChange={(hex) => {
            if (/^#[0-9a-f]{6}$/i.test(hex))
              change(setColor(recipe.value, layer.id, slot, hex), `${layer.id} ${slot}`);
          }}
        />
      )}
    </div>
  );
}

function Panel({ category }: { category: Category }) {
  useSignals();
  const r = recipe.value;
  const layers = category === "Background" ? [r.background] : layersIn(r, category);
  return (
    <>
      {layers.map((layer) => (
        <Colors key={layer.id} layer={layer} category={category} />
      ))}
      <ul class="tiles">
        {choices(r, category).map((c) => (
          <li key={c.id}>
            <button type="button" class="tile" aria-pressed={c.on} onClick={() => change(c.next)}>
              <Sprite recipe={c.preview} />
              <span>{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Parts() {
  const [tab, setTab] = useSignalState<string>("Eye");
  return (
    <Tabs value={tab.value} onValueChange={setTab} className="parts">
      <TabsList aria-label="Parts">
        {TABS.map(([category, label]) => (
          <TabsTrigger key={category} value={category}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {TABS.map(([category]) => (
        <TabsContent key={category} value={category}>
          {tab.value === category && <Panel category={category} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
