import { Button, ToastProvider, useSignalState, useToast } from "@cascivo/react";
import { getBackground, getPart, randomRecipe, type Recipe, renderPng } from "@diypunks/shared";
import { useSignals } from "@preact/signals-react/runtime";
import { Describe } from "./describe";
import { Mint } from "./mint";
import { Parts } from "./parts";
import { Stage, Wordmark } from "./pixels";
import { change, past, recipe, shareUrl, undo } from "./store";

const worn = (r: Recipe): string =>
  [
    ...r.parts
      .map((l) => getPart(l.id))
      .filter((p) => p && p.category !== "Base")
      .map((p) => `${p?.category} ${p?.name}`),
    `Background ${getBackground(r.background.id)?.name}`,
  ].join(", ");

async function download(r: Recipe) {
  const url = URL.createObjectURL(new Blob([await renderPng(r)], { type: "image/png" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${r.name.replace(/[^\p{L}\p{N}]+/gu, "-") || "diypunk"}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Studio() {
  useSignals();
  const { toast } = useToast();
  const [minting, setMinting] = useSignalState(false);
  const r = recipe.value;

  const copy = async () => {
    const url = shareUrl(recipe.value);
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copied" });
    } catch {
      location.hash = new URL(url).hash;
      toast({ title: "The link is in the address bar" });
    }
  };

  return (
    <div class="studio">
      <header class="stage-side">
        <Stage recipe={r} label={`Your punk: ${worn(r)}`} />
        <h1>
          <Wordmark />
          <span class="sr-only">DIY Punks</span>
        </h1>
      </header>
      <main class="bench">
        <Describe />
        <Parts />
        <div class="actions">
          <Button variant="secondary" onClick={() => change({ ...randomRecipe(), name: r.name })}>
            Random
          </Button>
          <Button variant="ghost" disabled={past.value.length === 0} onClick={undo}>
            Undo
          </Button>
          <Button variant="ghost" onClick={() => void copy()}>
            Copy link
          </Button>
          <Button variant="ghost" onClick={() => void download(recipe.value)}>
            Download
          </Button>
          <Button className="mint-button" onClick={() => setMinting(true)}>
            Mint
          </Button>
        </div>
      </main>
      <Mint open={minting.value} onClose={() => setMinting(false)} />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <Studio />
    </ToastProvider>
  );
}
