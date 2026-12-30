import { getPart, matchWords } from "@diypunks/shared";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { modelAvailability, suggest } from "./ai";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubModel(answer: string, availability = "available") {
  const session = { prompt: vi.fn(async () => answer), destroy: vi.fn() };
  const model = {
    availability: vi.fn(async () => availability),
    create: vi.fn(async () => session),
  };
  vi.stubGlobal("LanguageModel", model);
  return { session, model };
}

test("matches words when the browser has no model", async () => {
  expect(await modelAvailability()).toBe("unavailable");
  const idea = await suggest("a pirate", "Ann");
  expect(idea.source).toBe("words");
  expect(idea.recipe.name).toBe("Ann");
  expect(idea.recipe.parts.map((p) => p.id)).toContain("accessory-parrot");
});

test("asks the model with the schema and closes the session", async () => {
  const answer = { ...matchWords("king"), reason: "Heavy is the head." };
  const { session, model } = stubModel(JSON.stringify(answer));
  const idea = await suggest("I run things", "");
  expect(idea).toMatchObject({ source: "model", reason: "Heavy is the head." });
  expect(idea.recipe.parts.map((p) => getPart(p.id)?.name)).toContain("Crown");
  expect(model.create).toHaveBeenCalledOnce();
  expect(session.prompt).toHaveBeenCalledWith(
    "I run things",
    expect.objectContaining({ responseConstraint: expect.objectContaining({ type: "object" }) }),
  );
  expect(session.destroy).toHaveBeenCalledOnce();
});

test("a broken answer is an error, not a made-up punk", async () => {
  const { session } = stubModel("{ not json");
  await expect(suggest("x", "")).rejects.toThrow();
  expect(session.destroy).toHaveBeenCalledOnce();
});

test("falls back to words, and says so, when the model does not run", async () => {
  const { model } = stubModel("");
  model.create.mockRejectedValueOnce(new Error("not enough space"));
  const fallback = { source: "words", modelFailed: true };
  expect(await suggest("a king", "")).toMatchObject(fallback);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { session } = stubModel("");
  session.prompt.mockRejectedValueOnce(new Error("model crashed"));
  expect(await suggest("a king", "")).toMatchObject(fallback);
  expect(session.destroy).toHaveBeenCalledOnce();
});

test("a stop by the visitor is not answered with a punk", async () => {
  const { session } = stubModel("");
  const stop = new AbortController();
  session.prompt.mockImplementationOnce(async () => {
    stop.abort();
    throw stop.signal.reason;
  });
  await expect(suggest("x", "", { signal: stop.signal })).rejects.toMatchObject({
    name: "AbortError",
  });
});
