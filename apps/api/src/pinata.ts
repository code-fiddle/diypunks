import { HTTPException } from "hono/http-exception";

const ENDPOINT = "https://api.pinata.cloud/pinning/pinFileToIPFS";

/** Pins one file and answers its CID. Version 0 CIDs, like the tokens that already exist. */
export async function pinFile(
  jwt: string,
  name: string,
  type: string,
  body: string | Uint8Array<ArrayBuffer>,
): Promise<string> {
  const form = new FormData();
  form.set("file", new File([body], name, { type }));
  form.set("pinataMetadata", JSON.stringify({ name: `diypunks/${name}` }));
  form.set("pinataOptions", JSON.stringify({ cidVersion: 0 }));
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { authorization: `Bearer ${jwt}` },
    body: form,
    signal: AbortSignal.timeout(20_000),
  }).catch(() => undefined);
  const answer = res?.ok ? ((await res.json()) as { IpfsHash?: unknown }) : undefined;
  if (typeof answer?.IpfsHash !== "string")
    throw new HTTPException(502, { res: Response.json({ error: "pin_failed" }, { status: 502 }) });
  return answer.IpfsHash;
}
