import { buildMetadata, parseRecipe, renderPng } from "@diypunks/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { jsonLogger, onErrorHandler } from "./hull/logging";
import { withOptionalSentry } from "./hull/sentry";
import { pinFile } from "./pinata";

type Bindings = {
  LOG_LEVEL?: string;
  SENTRY_DSN?: string;
  /** Secret: `wrangler secret put PINATA_JWT`. */
  PINATA_JWT?: string;
  /** Origins that may call this from another host, comma separated. Empty in production. */
  ALLOWED_ORIGINS?: string;
  PIN_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
};

const app = new Hono<{ Bindings: Bindings }>();

app.use(requestId());
app.use(jsonLogger());
app.use(secureHeaders());
app.use(
  cors({
    origin: (origin, c) =>
      ((c.env as Bindings | undefined)?.ALLOWED_ORIGINS ?? "").split(",").includes(origin)
        ? origin
        : null,
  }),
);
app.onError(onErrorHandler);

app.get("/", (c) => c.json({ ok: true }));

/**
 * Takes a recipe, not an image: the worker draws the punk itself, so nobody can use the account
 * to pin their own files. Answers the metadata CID, which is what `safeMint` stores as its `uri`.
 */
app.post(
  "/api/pin",
  bodyLimit({ maxSize: 8 * 1024, onError: (c) => c.json({ error: "too_large" }, 413) }),
  async (c) => {
    const recipe = parseRecipe(await c.req.json().catch(() => undefined));
    if (!recipe) return c.json({ error: "invalid_recipe" }, 400);
    const jwt = c.env?.PINATA_JWT;
    if (!jwt) return c.json({ error: "not_configured" }, 503);
    const key = c.req.header("cf-connecting-ip") ?? "unknown";
    if (c.env.PIN_LIMIT && !(await c.env.PIN_LIMIT.limit({ key })).success)
      return c.json({ error: "rate_limited" }, 429);

    const image = await pinFile(jwt, "punk.png", "image/png", await renderPng(recipe));
    const metadata = buildMetadata(recipe, image, new Date());
    const cid = await pinFile(jwt, "metadata.json", "application/json", JSON.stringify(metadata));
    return c.json({ cid, image: metadata.image });
  },
);

export default withOptionalSentry(app);
export { app };
