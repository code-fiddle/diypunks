import { DEFAULT_RECIPE } from "@diypunks/shared";
import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { app } from "./index";

const env = { PINATA_JWT: "test-jwt" };
const pin = (body: unknown, bindings: object = env) =>
  app.request(
    "/api/pin",
    { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } },
    bindings,
  );

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

test("GET / answers ok", async () => {
  const res = await app.request("/");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
});

test("responses carry secure headers", async () => {
  const res = await app.request("/");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
});

test("pins the drawn image first, then metadata that points at it", async () => {
  const sent: { auth: string | null; file: File; options: string }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    expect(String(url)).toBe("https://api.pinata.cloud/pinning/pinFileToIPFS");
    const form = init?.body as FormData;
    sent.push({
      auth: new Headers(init?.headers).get("authorization"),
      file: form.get("file") as unknown as File,
      options: String(form.get("pinataOptions")),
    });
    return Response.json({ IpfsHash: sent.length === 1 ? "QmImage" : "QmMeta" });
  });
  const res = await pin({ ...DEFAULT_RECIPE, name: "Ada" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({
    cid: "QmMeta",
    image: "https://gateway.pinata.cloud/ipfs/QmImage",
  });
  expect(sent.map((s) => s.auth)).toEqual(["Bearer test-jwt", "Bearer test-jwt"]);
  expect(sent.map((s) => JSON.parse(s.options))).toEqual([{ cidVersion: 0 }, { cidVersion: 0 }]);
  const png = new Uint8Array(await sent[0]!.file.arrayBuffer());
  expect(Array.from(png.subarray(1, 4))).toEqual([80, 78, 71]);
  const metadata = JSON.parse(await sent[1]!.file.text());
  expect(metadata).toMatchObject({
    name: "Ada",
    image: "https://gateway.pinata.cloud/ipfs/QmImage",
  });
});

test("refuses what the creator cannot make, without calling Pinata", async () => {
  const spy = vi.spyOn(globalThis, "fetch");
  expect((await pin({ image: "data:..." })).status).toBe(400);
  expect((await pin("x".repeat(9000))).status).toBe(413);
  expect((await pin(DEFAULT_RECIPE, {})).status).toBe(503);
  const limited = { ...env, PIN_LIMIT: { limit: async () => ({ success: false }) } };
  expect((await pin(DEFAULT_RECIPE, limited)).status).toBe(429);
  expect(spy).not.toHaveBeenCalled();
});

test("a Pinata failure is a 502 that does not leak its answer", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("secret detail", { status: 401 }));
  const res = await pin(DEFAULT_RECIPE);
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: "pin_failed" });
});

const from = (origin: string) =>
  app.request("/", { headers: { origin } }, { ALLOWED_ORIGINS: "http://localhost:5173" });

test("only listed origins may call from another host", async () => {
  const header = "access-control-allow-origin";
  expect((await from("http://localhost:5173")).headers.get(header)).toBe("http://localhost:5173");
  expect((await from("https://evil.example")).headers.get(header)).toBeNull();
});
