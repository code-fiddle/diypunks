import { Button, Progress, Textarea, useSignalState } from "@cascivo/react";
import { useEffect, useRef } from "preact/hooks";
import { type Idea, modelAvailability, suggest } from "./ai";
import { change, recipe } from "./store";

type Model = "checking" | "none" | "failed" | "download" | "ready";

export function Describe() {
  const [text, setText] = useSignalState("");
  const [model, setModel] = useSignalState<Model>("checking");
  const [busy, setBusy] = useSignalState(false);
  const [download, setDownload] = useSignalState<number | undefined>(undefined);
  const [message, setMessage] = useSignalState("");
  const [idea, setIdea] = useSignalState<Idea | undefined>(undefined);
  const abort = useRef<AbortController>(undefined);

  useEffect(() => {
    void modelAvailability().then((a) =>
      setModel(a === "unavailable" ? "none" : a === "available" ? "ready" : "download"),
    );
    return () => abort.current?.abort();
  }, []);

  const submit = async (event: Event) => {
    event.preventDefault();
    if (busy.value || !text.value.trim()) return;
    abort.current = new AbortController();
    setBusy(true);
    setMessage("");
    setIdea(undefined);
    try {
      const next = await suggest(text.value.trim().slice(0, 600), recipe.value.name, {
        signal: abort.current.signal,
        onDownload: (part) => setDownload(part < 1 ? part * 100 : undefined),
      });
      change(next.recipe);
      setIdea(next);
      if (next.source === "model") setModel("ready");
      if (next.modelFailed) setModel("failed");
    } catch (error) {
      if ((error as Error).name !== "AbortError")
        setMessage("The model gave no usable answer. Try again, or say it in other words.");
    } finally {
      setBusy(false);
      setDownload(undefined);
    }
  };

  const note = {
    checking: "",
    none: "This browser has no built-in model, so this matches words to parts. Desktop Chrome 148 or later can run Gemini Nano here.",
    failed:
      "This browser could not run Gemini Nano, so this matched words to parts. It needs about 22 GB of free disk space and a recent graphics card or 16 GB of memory.",
    download:
      "Gemini Nano runs inside Chrome. The first use downloads it, which can take a few minutes. Your text stays on this computer.",
    ready: "Gemini Nano picks the parts inside Chrome. Your text stays on this computer.",
  }[model.value];

  return (
    <form class="describe" onSubmit={(e) => void submit(e)}>
      <Textarea
        label="Describe yourself, get a punk"
        placeholder="I write compilers, ski badly and never sleep before two"
        hint={note}
        rows={2}
        maxLength={600}
        value={text.value}
        onChange={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div class="describe-row">
        <Button type="submit" loading={busy.value} disabled={!text.value.trim()}>
          {idea.value ? "Make another" : "Make my punk"}
        </Button>
        {busy.value && (
          <Button type="button" variant="ghost" onClick={() => abort.current?.abort()}>
            Stop
          </Button>
        )}
        <p class="describe-said" aria-live="polite">
          {busy.value
            ? download.value === undefined
              ? "Picking parts"
              : `Downloading the model, ${Math.round(download.value)}%`
            : message.value || idea.value?.reason}
        </p>
      </div>
      {download.value !== undefined && (
        <Progress value={download.value} ariaLabel="Model download" size="sm" />
      )}
    </form>
  );
}
