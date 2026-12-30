# diypunks

Make your own pixel punk, then download it or mint it: [diypunks.xyz](https://diypunks.xyz).

| Folder            | What it is                                                                   |
| ----------------- | ---------------------------------------------------------------------------- |
| `apps/web`        | The creator: Preact and [cascivo](https://cascivo.com)                       |
| `apps/api`        | A Cloudflare Worker that draws the punk and pins it to IPFS                  |
| `packages/shared` | Parts, colors, drawing, PNG, metadata, and the schema for the built-in model |
| `subgraph`        | The 2022 subgraph for the contract's transfers                               |

The repository comes from [Keelstack](https://keelstack.dev) hull 0.34.0.

## Develop

Needs Node 24 and pnpm 12.

```bash
pnpm install
pnpm turbo run build --filter @diypunks/shared
pnpm --filter @diypunks/web dev       # http://localhost:5173
pnpm run ci                           # what CI runs
```

To try the pinning too, put these two lines into `apps/api/.dev.vars`, which git ignores:

```bash
PINATA_JWT=<your Pinata JWT>
ALLOWED_ORIGINS=http://localhost:5173
```

Then run `pnpm --filter @diypunks/api dev`, and start the web app with
`VITE_API_ORIGIN=http://localhost:8787`.

## Suggestions from the built-in model

Desktop Chrome 148 and later can run Gemini Nano on the visitor's computer
([Prompt API](https://developer.chrome.com/docs/ai/prompt-api)). The model answers with part names
from fixed lists, and the app draws them. The text never leaves the browser. Where there is no
model, or it does not run, the app matches words in the text to parts and says so.

## Minting

1. The app sends the recipe of the punk to `POST /api/pin`.
2. The worker draws the 600 by 600 PNG, pins it, then pins the metadata, and answers its CID.
3. The visitor's wallet calls `safeMint(address, cid)` with the contract's own `PRICE()`.

The contract is [0x1Cab270555A15320fAc9326ce7ff05F5D8ddD4cA](https://etherscan.io/address/0x1Cab270555A15320fAc9326ce7ff05F5D8ddD4cA)
on Ethereum, unchanged since 2022. It puts its `BASE_URI`, `https://gateway.diypunks.xyz/ipfs/`, in
front of the CID, so that gateway must stay online for every punk.

## Add a part

Draw it in `packages/shared/src/parts/new.ts`, one character per pixel: `.` is empty and a digit is a
color slot. It then shows up in the creator, in the random button and in the model's choices.

## Deploy

```bash
pnpm --filter @diypunks/api exec wrangler secret put PINATA_JWT
pnpm turbo run deploy
```

`apps/api/wrangler.jsonc` routes `diypunks.xyz/api/*` to the worker. The domain of the web app is set
in the Cloudflare dashboard.

## Measure CI time

Budget for job `ci`: 45 s on a typical PR, 15 s docs-only. Measure the last 20 runs:

```bash
gh run list -w ci.yml -L 20 --json databaseId
gh run view <id> --json jobs   # completedAt - startedAt of job "ci"
```

Ignore cancelled and skipped runs. The job summary of each run also shows its duration.

## PR previews

`preview.yml` builds apps on every PR with no secrets; `preview-deploy.yml` (environment `preview`) uploads
the result as version `pr-<n>` of `<app>-preview`. Store `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`
only as secrets of the `preview` environment (and of the prod deploy environment), with Deployment branches
set to Selected, `main`; never as repository secrets, which every PR workflow could read.

## Update bot

`splice.yml` runs the weekly `splice update` in every CI mode. Create the environment `splice-bot` first
(Deployment branches = Selected, `main`) and keep its credentials only there, never as repository secrets. It also refreshes `pnpm-lock.yaml`; after resolving a conflict PR run
`pnpm install --lockfile-only` and push.

A PR opened with `github.token` gets no CI and cannot change workflows. Pick a token, in order:

1. GitHub App with Contents, Pull requests and Workflows write: variable `SPLICE_APP_CLIENT_ID`,
   secret `SPLICE_APP_KEY` (in `splice-bot`).
2. PAT (same permissions): environment secret `SPLICE_BOT_TOKEN`.
3. Session mode: repository variable `SPLICE_BOT=off` skips the job; an agent runs
   `splice update --all` on a branch and opens the PR (workflow files need the workflow scope).
