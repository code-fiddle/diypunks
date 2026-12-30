import {
  matchWords,
  recipeFromSuggestion,
  type Recipe,
  SUGGESTION_PROMPT,
  SUGGESTION_SCHEMA,
} from "@diypunks/shared";

// The part of Chrome's Prompt API that is used here.
// https://developer.chrome.com/docs/ai/prompt-api
type Availability = "unavailable" | "downloadable" | "downloading" | "available";
interface Session {
  prompt(
    text: string,
    options: { responseConstraint: object; signal?: AbortSignal },
  ): Promise<string>;
  destroy(): void;
}
interface Expected {
  type: "text";
  languages: string[];
}
interface Options {
  expectedInputs: Expected[];
  expectedOutputs: Expected[];
}
interface LanguageModelApi {
  availability(options: Options): Promise<Availability>;
  create(
    options: Options & {
      initialPrompts: { role: "system"; content: string }[];
      monitor(m: EventTarget): void;
    },
  ): Promise<Session>;
}

const LANGUAGES = ["en", "de", "es", "fr", "ja"];

function options(): Options {
  const own = navigator.language.slice(0, 2);
  const languages = LANGUAGES.includes(own) && own !== "en" ? ["en", own] : ["en"];
  return {
    expectedInputs: [{ type: "text", languages }],
    expectedOutputs: [{ type: "text", languages }],
  };
}

const api = (): LanguageModelApi | undefined =>
  (globalThis as { LanguageModel?: LanguageModelApi }).LanguageModel;

export async function modelAvailability(): Promise<Availability> {
  try {
    return (await api()?.availability(options())) ?? "unavailable";
  } catch {
    return "unavailable";
  }
}

export interface Idea {
  recipe: Recipe;
  reason: string;
  source: "model" | "words";
  /** The browser has the API, but the model did not run (disk space, hardware, policy). */
  modelFailed?: true;
}

function fromWords(description: string, name: string): Idea {
  const idea = recipeFromSuggestion(matchWords(description), name);
  if (!idea) throw new Error("word matching gave no punk");
  return { ...idea, source: "words" };
}

/**
 * Asks the browser's own model for a punk. Call it from a click: the first call may download the
 * model, and Chrome only allows that after a user gesture. Browsers without a model match words.
 */
export async function suggest(
  description: string,
  name: string,
  { onDownload, signal }: { onDownload?: (part: number) => void; signal?: AbortSignal } = {},
): Promise<Idea> {
  const model = api();
  if (!model || (await modelAvailability()) === "unavailable") return fromWords(description, name);
  const session = await model
    .create({
      ...options(),
      initialPrompts: [{ role: "system", content: SUGGESTION_PROMPT }],
      monitor(m) {
        m.addEventListener("downloadprogress", (e) => onDownload?.((e as ProgressEvent).loaded));
      },
    })
    .catch(() => undefined);
  if (!session) return { ...fromWords(description, name), modelFailed: true };
  try {
    signal?.throwIfAborted();
    const answer = await session
      .prompt(description, {
        responseConstraint: SUGGESTION_SCHEMA,
        ...(signal ? { signal } : {}),
      })
      .catch((error: unknown) => {
        // A stop by the visitor is passed on. Anything else means the model does not run here.
        signal?.throwIfAborted();
        console.warn("The built-in model failed:", error);
      });
    if (answer === undefined) return { ...fromWords(description, name), modelFailed: true };
    const idea = recipeFromSuggestion(JSON.parse(answer), name);
    if (!idea) throw new Error("the model's answer was not a punk");
    return { ...idea, source: "model" };
  } finally {
    session.destroy();
  }
}
